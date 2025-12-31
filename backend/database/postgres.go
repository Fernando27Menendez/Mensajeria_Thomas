package database

import (
	"database/sql"
	"log"

	_ "github.com/lib/pq"
)

var DB *sql.DB

func InitDB() {
	// ---------------------------------------------------------
	// 1. TU CONEXIÓN (admin / password123)
	// ---------------------------------------------------------
	connStr := "postgres://admin:password123@127.0.0.1:5432/chat_db?sslmode=disable"

	var err error
	DB, err = sql.Open("postgres", connStr)
	if err != nil {
		log.Fatal("❌ Error de sintaxis en la conexión: ", err)
	}

	// Verificamos que conecte de verdad
	if err = DB.Ping(); err != nil {
		log.Fatal("❌ Error al conectar: Revisa si el servidor PostgreSQL está prendido. Detalle: ", err)
	}

	log.Println("✅ CONECTADO EXITOSAMENTE con usuario 'admin'")

	// 2. Crear las tablas (Solo si no existen)
	createTables()
}

func createTables() {
	// HE ELIMINADO EL BLOQUE "CLEANUP / DROP TABLE".
	// Ahora tus datos estarán seguros al reiniciar.

	// ---------------------------------------------------------
	// 🏗️ CREACIÓN DE TABLAS (COINCIDE CON TU REACT REGISTER)
	// ---------------------------------------------------------
	query := `
	-- 1. USUARIOS (Soporta username, password, email, phone del Frontend)
	CREATE TABLE IF NOT EXISTS users (
		id SERIAL PRIMARY KEY,
		username VARCHAR(50) UNIQUE NOT NULL,
		password_hash VARCHAR(255) NOT NULL,
		email VARCHAR(100) UNIQUE NOT NULL,
		phone VARCHAR(20) UNIQUE NOT NULL,
		profile_picture_url TEXT,
		status_text TEXT DEFAULT 'Available',
		last_seen TIMESTAMP,
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);

	-- 2. CONTACTOS
	CREATE TABLE IF NOT EXISTS contacts (
		owner_id INT REFERENCES users(id) ON DELETE CASCADE,
		contact_user_id INT REFERENCES users(id) ON DELETE CASCADE,
		alias_name VARCHAR(100), 
		is_blocked BOOLEAN DEFAULT FALSE,
		saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		PRIMARY KEY (owner_id, contact_user_id)
	);

	-- 3. CONVERSACIONES
	CREATE TABLE IF NOT EXISTS conversations (
		id SERIAL PRIMARY KEY,
		type VARCHAR(20) DEFAULT 'private',
		group_name VARCHAR(100),
		group_image_url TEXT,
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);

	-- 4. PARTICIPANTES
	CREATE TABLE IF NOT EXISTS conversation_participants (
		conversation_id INT REFERENCES conversations(id) ON DELETE CASCADE,
		user_id INT REFERENCES users(id) ON DELETE CASCADE,
		is_admin BOOLEAN DEFAULT FALSE,
		joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		PRIMARY KEY (conversation_id, user_id)
	);

	-- 5. MENSAJES
	CREATE TABLE IF NOT EXISTS messages (
		id SERIAL PRIMARY KEY,
		conversation_id INT REFERENCES conversations(id) ON DELETE CASCADE,
		sender_id INT REFERENCES users(id) ON DELETE SET NULL,
		message_type VARCHAR(20) DEFAULT 'text', 
		content TEXT,
		media_url TEXT,
		metadata JSONB,
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		read_at TIMESTAMP
	);

	-- 6. HISTORIAS
	CREATE TABLE IF NOT EXISTS stories (
		id SERIAL PRIMARY KEY,
		user_id INT REFERENCES users(id) ON DELETE CASCADE,
		media_url TEXT NOT NULL,
		media_type VARCHAR(20) DEFAULT 'image',
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		expires_at TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL '24 hours')
	);

	-- 7. LLAMADAS
	CREATE TABLE IF NOT EXISTS call_logs (
		id SERIAL PRIMARY KEY,
		caller_id INT REFERENCES users(id) ON DELETE SET NULL,
		receiver_id INT REFERENCES users(id) ON DELETE SET NULL,
		call_type VARCHAR(20),
		status VARCHAR(20),
		duration_seconds INT DEFAULT 0,
		happened_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);
	`

	_, err := DB.Exec(query)
	if err != nil {
		log.Fatal("❌ Error asegurando la estructura de la base de datos: ", err)
	}

	log.Println("✅ Base de datos lista (Datos persistentes).")
}
