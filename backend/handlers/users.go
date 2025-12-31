package handlers

import (
	"chat-backend/database"
	"github.com/gin-gonic/gin"
	"net/http"
)

// Estructura para devolver solo los datos públicos del usuario (sin contraseña)
type UserResponse struct {
	ID       int    `json:"id"`
	Username string `json:"username"`
	Picture  string `json:"profile_picture_url"` // Opcional, si tienes fotos
}

func SearchUsers(c *gin.Context) {
	// 1. Obtenemos lo que el usuario escribió en la barra de búsqueda
	queryParam := c.Query("q") // Ejemplo: ?q=juan

	if queryParam == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Debes escribir un nombre para buscar"})
		return
	}

	// 2. Buscamos en la base de datos (ILIKE hace que no importen mayúsculas/minúsculas)
	// Usamos '%' para buscar coincidencias parciales (ej: "ua" encuentra "juan")
	sqlQuery := `
		SELECT id, username, COALESCE(profile_picture_url, '') 
		FROM users 
		WHERE username ILIKE '%' || $1 || '%' 
		LIMIT 10
	`

	rows, err := database.DB.Query(sqlQuery, queryParam)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Error al buscar usuarios"})
		return
	}
	defer rows.Close()

	// 3. Convertimos los resultados a una lista JSON
	var users []UserResponse
	for rows.Next() {
		var user UserResponse
		if err := rows.Scan(&user.ID, &user.Username, &user.Picture); err != nil {
			continue
		}
		users = append(users, user)
	}

	// Si no encontramos a nadie, devolvemos lista vacía en vez de null
	if users == nil {
		users = []UserResponse{}
	}

	c.JSON(http.StatusOK, users)
}
