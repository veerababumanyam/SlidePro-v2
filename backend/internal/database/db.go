package database

import (
	"log"

	"github.com/jmoiron/sqlx"
	_ "modernc.org/sqlite"
)

// InitDB initializes the SQLite database connection using sqlx
func InitDB(dataSourceName string) (*sqlx.DB, error) {
	db, err := sqlx.Open("sqlite", dataSourceName)
	if err != nil {
		return nil, err
	}

	// Verify connection
	if err := db.Ping(); err != nil {
		return nil, err
	}

	// Create tables if they don't exist
	schema := `
	CREATE TABLE IF NOT EXISTS users (
		id TEXT PRIMARY KEY,
		email TEXT UNIQUE NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS audit_log (
		id TEXT PRIMARY KEY,
		user_id TEXT NOT NULL,
		action TEXT NOT NULL,
		details TEXT,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (user_id) REFERENCES users(id)
	);

	CREATE TABLE IF NOT EXISTS decks (
		id TEXT PRIMARY KEY,
		title TEXT NOT NULL,
		settings TEXT,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS slides (
		id TEXT PRIMARY KEY,
		deck_id TEXT NOT NULL,
		order_index INTEGER NOT NULL,
		layout TEXT NOT NULL,
		title TEXT NOT NULL,
		content TEXT,
		speaker_notes TEXT,
		visual TEXT,
		is_locked BOOLEAN DEFAULT 0,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (deck_id) REFERENCES decks(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS llm_settings (
		id TEXT PRIMARY KEY DEFAULT 'default',
		provider TEXT NOT NULL DEFAULT 'gemini',
		model_id TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
		api_key TEXT NOT NULL DEFAULT '',
		base_url TEXT NOT NULL DEFAULT '',
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);
	`

	// Ensure default LLM settings row exists
	_, err = db.Exec(schema)
	if err != nil {
		log.Printf("Failed to create tables: %v", err)
		return nil, err
	}

	_, err = db.Exec(`INSERT OR IGNORE INTO llm_settings (id, provider, model_id, api_key, base_url) VALUES ('default', 'gemini', 'gemini-2.5-flash', '', '')`)
	if err != nil {
		log.Printf("Failed to seed default LLM settings: %v", err)
	}

	// Fix any existing NULL values from older schema
	_, _ = db.Exec(`UPDATE llm_settings SET api_key = '' WHERE api_key IS NULL`)
	_, _ = db.Exec(`UPDATE llm_settings SET base_url = '' WHERE base_url IS NULL`)

	log.Println("Database initialized successfully.")
	return db, nil
}
