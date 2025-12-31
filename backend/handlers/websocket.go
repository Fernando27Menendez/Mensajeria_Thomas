package handlers

import (
	"chat-backend/database"
	"log"
	"net/http"
	"strconv"
	"sync"
	"time" // <--- 1. Agregamos time para manejar fechas correctamente

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

// --- ESTRUCTURAS ---

// IncomingMessage: Lo que el cliente (Frontend) nos envía
type IncomingMessage struct {
	RecipientID int    `json:"recipient_id"` // A quién va dirigido (ID del usuario destino)
	Content     string `json:"content"`      // El texto del mensaje
}

// OutgoingMessage: Lo que enviamos de vuelta a los clientes
type OutgoingMessage struct {
	ID             int    `json:"id"`
	ConversationID int    `json:"conversation_id"`
	SenderID       int    `json:"sender_id"`
	SenderUsername string `json:"sender_username"` // <--- 2. NUEVO CAMPO: Para que React sepa el nombre
	Content        string `json:"content"`
	Type           string `json:"type"`
	CreatedAt      string `json:"created_at"`
}

// --- GESTIÓN DE CONEXIONES ---

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true // ⚠️ En producción, restringe esto a tu dominio
	},
}

// clients: Mapa para saber qué conexión pertenece a qué UserID
var clients = make(map[int]*websocket.Conn)
var mutex = &sync.Mutex{}

// channel: Cola de mensajes pendientes de procesar
var broadcast = make(chan OutgoingMessage)

// --- HANDLERS ---

// HandleConnections: Maneja el inicio del WebSocket
func HandleConnections(c *gin.Context) {
	// 1. Obtener el ID del usuario que se conecta
	userIDStr := c.Query("user_id")
	if userIDStr == "" {
		c.JSON(400, gin.H{"error": "user_id es requerido"})
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	// 2. Actualizar la conexión a WebSocket
	ws, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Println("❌ Error en Upgrade WS:", err)
		return
	}
	defer ws.Close()

	// 3. Registrar al cliente en nuestro mapa
	mutex.Lock()
	clients[userID] = ws
	mutex.Unlock()
	log.Printf("🟢 Usuario %d conectado", userID)

	// 4. Bucle para recibir mensajes
	for {
		var msgIn IncomingMessage
		err := ws.ReadJSON(&msgIn)
		if err != nil {
			log.Printf("🔴 Usuario %d desconectado", userID)
			mutex.Lock()
			delete(clients, userID)
			mutex.Unlock()
			break
		}

		// 5. PROCESAR EL MENSAJE
		savedMsg, recipientID := processAndSaveMessage(userID, msgIn)

		// 6. Enviar mensaje
		if recipientID > 0 {
			sendMessageToUser(recipientID, savedMsg)
			sendMessageToUser(userID, savedMsg) // Feedback para mí mismo
		}
	}
}

// HandleMessages: Mantenido por compatibilidad con main.go
func HandleMessages() {
	for {
		msg := <-broadcast
		log.Printf("📨 Mensaje procesado: ID %d", msg.ID)
	}
}

// --- LÓGICA DE NEGOCIO Y BASE DE DATOS ---

func processAndSaveMessage(senderID int, msg IncomingMessage) (OutgoingMessage, int) {
	// A. ¿Existe ya una conversación privada?
	conversationID := getOrCreatePrivateConversation(senderID, msg.RecipientID)
	if conversationID == 0 {
		return OutgoingMessage{}, 0
	}

	// B. Guardar el mensaje en la BD
	query := `
		INSERT INTO messages (conversation_id, sender_id, content, message_type, created_at)
		VALUES ($1, $2, $3, 'text', NOW())
		RETURNING id, created_at
	`
	var msgID int
	var createdAt time.Time // Usamos time.Time para capturar bien la fecha
	err := database.DB.QueryRow(query, conversationID, senderID, msg.Content).Scan(&msgID, &createdAt)
	if err != nil {
		log.Println("❌ Error guardando mensaje en BD:", err)
		return OutgoingMessage{}, 0
	}

	// C. Obtener el nombre del usuario (SenderUsername) para enviarlo al frontend
	var senderUsername string
	err = database.DB.QueryRow("SELECT username FROM users WHERE id = $1", senderID).Scan(&senderUsername)
	if err != nil {
		senderUsername = "Desconocido" // Fallback por si acaso
	}

	// D. Construir el objeto de respuesta
	out := OutgoingMessage{
		ID:             msgID,
		ConversationID: conversationID,
		SenderID:       senderID,
		SenderUsername: senderUsername, // <--- Aquí llenamos el nombre
		Content:        msg.Content,
		Type:           "text",
		CreatedAt:      createdAt.Format(time.RFC3339), // Formato estándar ISO para JS
	}

	return out, msg.RecipientID
}

func getOrCreatePrivateConversation(userA, userB int) int {
	var conversationID int

	// 1. Buscar conversación existente
	query := `
		SELECT c.id
		FROM conversations c
		JOIN conversation_participants p1 ON c.id = p1.conversation_id
		JOIN conversation_participants p2 ON c.id = p2.conversation_id
		WHERE c.type = 'private' 
		  AND p1.user_id = $1 
		  AND p2.user_id = $2
		LIMIT 1
	`
	err := database.DB.QueryRow(query, userA, userB).Scan(&conversationID)
	if err == nil {
		return conversationID
	}

	// 2. Si no existe, CREARLA
	err = database.DB.QueryRow("INSERT INTO conversations (type) VALUES ('private') RETURNING id").Scan(&conversationID)
	if err != nil {
		log.Println("Error creando conversación:", err)
		return 0
	}

	// Añadir participantes
	database.DB.Exec("INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2)", conversationID, userA)
	database.DB.Exec("INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2)", conversationID, userB)

	return conversationID
}

func sendMessageToUser(targetUserID int, msg OutgoingMessage) {
	mutex.Lock()
	client, ok := clients[targetUserID]
	mutex.Unlock()

	if ok {
		client.WriteJSON(msg)
	}
}

// --- HISTORIAL (CORREGIDO CON JOIN) ---

func GetChatHistory(c *gin.Context) {
	userIDStr := c.Query("user_id")
	contactIDStr := c.Query("contact_id")

	if userIDStr == "" || contactIDStr == "" {
		c.JSON(400, gin.H{"error": "user_id y contact_id requeridos"})
		return
	}

	// 3. CONSULTA CORREGIDA: JOIN con users para obtener username
	query := `
		SELECT 
			m.id, 
			m.conversation_id, 
			m.sender_id, 
			u.username,       -- Obtenemos  el nombre
			m.content, 
			m.created_at
		FROM messages m
		JOIN users u ON m.sender_id = u.id  -- Unimos tabla usuarios
		JOIN conversations c ON m.conversation_id = c.id
		JOIN conversation_participants p1 ON c.id = p1.conversation_id
		JOIN conversation_participants p2 ON c.id = p2.conversation_id
		WHERE c.type = 'private'
		  AND p1.user_id = $1
		  AND p2.user_id = $2
		ORDER BY m.created_at ASC
	`

	rows, err := database.DB.Query(query, userIDStr, contactIDStr)
	if err != nil {
		log.Println("Error query history:", err)
		c.JSON(500, gin.H{"error": "Error leyendo historial"})
		return
	}
	defer rows.Close()

	var history []OutgoingMessage
	for rows.Next() {
		var msg OutgoingMessage
		var createdAtTime time.Time // Variable temporal para fecha
		msg.Type = "text"

		// Escaneamos el nombre en msg.SenderUsername y la fecha en time.Time
		if err := rows.Scan(&msg.ID, &msg.ConversationID, &msg.SenderID, &msg.SenderUsername, &msg.Content, &createdAtTime); err != nil {
			log.Println("Error escaneando fila:", err)
			continue
		}

		// Convertimos fecha a string
		msg.CreatedAt = createdAtTime.Format(time.RFC3339)

		history = append(history, msg)
	}

	if history == nil {
		history = []OutgoingMessage{}
	}

	c.JSON(200, history)
}

// --- NUEVA FUNCIÓN PARA LA BARRA LATERAL ---

// GetUserConversations: Devuelve la lista de usuarios con los que he hablado
func GetUserConversations(c *gin.Context) {
	userIDStr := c.Query("user_id")
	if userIDStr == "" {
		c.JSON(400, gin.H{"error": "user_id requerido"})
		return
	}

	// Esta consulta busca todos los usuarios que comparten una conversación privada contigo
	// Básicamente: "Dame los nombres de la gente con la que tengo un chat privado"
	query := `
        SELECT DISTINCT u.username
        FROM conversation_participants cp1
        JOIN conversation_participants cp2 ON cp1.conversation_id = cp2.conversation_id
        JOIN users u ON cp2.user_id = u.id
        JOIN conversations c ON cp1.conversation_id = c.id
        WHERE cp1.user_id = $1 
          AND cp2.user_id != $1
          AND c.type = 'private'
    `

	rows, err := database.DB.Query(query, userIDStr)
	if err != nil {
		log.Println("Error obteniendo conversaciones:", err)
		c.JSON(500, []string{})
		return
	}
	defer rows.Close()

	var users []string
	for rows.Next() {
		var username string
		if err := rows.Scan(&username); err == nil {
			users = append(users, username)
		}
	}

	// Si está vacío, devolvemos array vacío para evitar null en JSON
	if users == nil {
		users = []string{}
	}

	c.JSON(200, users)
}
