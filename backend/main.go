package main

import (
	"chat-backend/database"
	"chat-backend/handlers"
	"fmt"
	"log"

	"github.com/gin-gonic/gin"
)

func main() {
	// 1. Inicializar la Base de Datos
	database.InitDB()

	// 2. Iniciar rutina de mensajes (Goroutine)
	// Nota: Asegúrate de que HandleMessages en tus handlers soporte la nueva DB
	go handlers.HandleMessages()

	r := gin.Default()

	// 3. Configuración CORS (Vital para que React se comunique)
	r.Use(func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173") // O "*" si prefieres
		c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS, PUT, DELETE")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	})

	// --- RUTA DE PRUEBA ---
	r.GET("/ping", func(c *gin.Context) {
		c.JSON(200, gin.H{"mensaje": "Pong! El servidor está conectado a la BD."})
	})

	// --- RUTAS DE AUTENTICACIÓN ---
	// Estas recibirán { username, password, email, phone } desde React
	auth := r.Group("/auth")
	{
		auth.POST("/register", handlers.Register)
		auth.POST("/login", handlers.Login)
	}
	// NUEVA RUTA: Búsqueda de usuarios
	// (En el futuro esto debería ir protegido con token, pero probemos así primero)
	r.GET("/users/search", handlers.SearchUsers)
	// --- RUTAS DE CHAT (WEBSOCKETS) ---
	r.GET("/ws", handlers.HandleConnections)
	r.GET("/history", handlers.GetChatHistory)
	// En main.go
	r.GET("/conversations", handlers.GetUserConversations)

	// 4. Arrancar el servidor
	port := ":8080"
	fmt.Println("🚀 Servidor corriendo en http://localhost" + port)
	if err := r.Run(port); err != nil {
		log.Fatal("Error iniciando el servidor: ", err)
	}
}
