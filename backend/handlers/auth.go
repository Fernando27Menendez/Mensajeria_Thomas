package handlers

import (
	"chat-backend/database"
	"database/sql"
	"net/http"
	"time"
	"unicode"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

// Definimos qué esperamos recibir del Frontend (JSON)
type RegisterInput struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
	Email    string `json:"email" binding:"required,email"` // Validación de formato email
	Phone    string `json:"phone" binding:"required"`       // Obligatorio
}

// --- 🛡️ FUNCIÓN DE VALIDACIÓN DE CONTRASEÑA ---
func validatePassword(pass string) (bool, string) {
	if len(pass) < 8 {
		return false, "La contraseña debe tener al menos 8 caracteres."
	}

	hasLetter := false
	hasNumber := false

	for _, char := range pass {
		if unicode.IsLetter(char) {
			hasLetter = true
		}
		if unicode.IsNumber(char) {
			hasNumber = true
		}
	}

	if !hasLetter || !hasNumber {
		return false, "La contraseña debe contener al menos una letra y un número."
	}

	return true, ""
}

// --- REGISTER (CON PROTECCIÓN ANTI-MULTICUENTAS) ---
func Register(c *gin.Context) {
	var input RegisterInput

	// 1. Validar formato del JSON y campos obligatorios
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Datos inválidos o incompletos: " + err.Error()})
		return
	}

	// 2. 🛡️ Validar complejidad de contraseña
	isValid, msg := validatePassword(input.Password)
	if !isValid {
		c.JSON(http.StatusBadRequest, gin.H{"error": msg})
		return
	}

	// 3. 🕵️ VERIFICACIÓN PREVIA (Anti-Multicuentas)
	var existingField string
	checkQuery := `
        SELECT 
            CASE 
                WHEN username = $1 THEN 'nombre de usuario'
                WHEN email = $2 THEN 'correo electrónico'
                WHEN phone = $3 THEN 'número de teléfono'
            END as conflict
        FROM users 
        WHERE username = $1 OR email = $2 OR phone = $3
        LIMIT 1
    `
	err := database.DB.QueryRow(checkQuery, input.Username, input.Email, input.Phone).Scan(&existingField)

	if err != nil && err != sql.ErrNoRows {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Error interno verificando datos"})
		return
	}

	if existingField != "" {
		c.JSON(http.StatusConflict, gin.H{
			"error": "El " + existingField + " ya está registrado en el sistema.",
		})
		return
	}

	// 4. Encriptar la contraseña
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Error procesando la contraseña"})
		return
	}

	// 5. Insertar en la Base de Datos
	sqlStatement := `
        INSERT INTO users (username, password_hash, email, phone)
        VALUES ($1, $2, $3, $4)
        RETURNING id`

	var newUserID int
	err = database.DB.QueryRow(sqlStatement, input.Username, string(hashedPassword), input.Email, input.Phone).Scan(&newUserID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "No se pudo registrar el usuario. Intente nuevamente."})
		return
	}

	// 6. Responder con éxito
	c.JSON(http.StatusCreated, gin.H{
		"mensaje": "¡Usuario creado exitosamente!",
		"user_id": newUserID,
	})
}

// --- LOGIN Y JWT ---

var jwtSecret = []byte("mi_clave_super_secreta_123") // En producción usa variables de entorno

type LoginInput struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

func Login(c *gin.Context) {
	var input LoginInput

	// 1. Validar entrada
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Faltan datos"})
		return
	}

	// 2. Buscar usuario en la BD
	var id int
	var passwordHash string
	var email string

	query := "SELECT id, password_hash, email FROM users WHERE username = $1"
	err := database.DB.QueryRow(query, input.Username).Scan(&id, &passwordHash, &email)

	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Usuario o contraseña incorrectos"})
		return
	}

	// 3. Comparar contraseña
	err = bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(input.Password))
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Usuario o contraseña incorrectos"})
		return
	}

	// 4. Generar el Token JWT
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"user_id":  id,
		"username": input.Username,
		"email":    email,
		"exp":      time.Now().Add(time.Hour * 24).Unix(),
	})

	tokenString, err := token.SignedString(jwtSecret)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "No se pudo generar el token"})
		return
	}

	// 5. Responder con el Token (CORREGIDO "id" -> "user_id")
	c.JSON(http.StatusOK, gin.H{
		"mensaje":  "Login exitoso",
		"token":    tokenString,
		"username": input.Username,
		"user_id":  id, // <--- ¡AHORA SÍ FUNCIONARÁ CON REACT!
	})
}
