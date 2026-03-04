package main

import (
	"context"
	"log"
	"net/http"
	"os"

	"slidepro/internal/agent"
	"slidepro/internal/database"
	"slidepro/internal/decks"
	"slidepro/internal/llm"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/joho/godotenv"
)

func main() {
	// Load .env if it exists
	_ = godotenv.Load()

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	// Initialize database
	dbPath := os.Getenv("DATABASE_URL")
	if dbPath == "" {
		dbPath = "./slidepro.db"
	}
	db, err := database.InitDB(dbPath)
	if err != nil {
		log.Fatalf("Could not connect to database: %v", err)
	}
	defer db.Close()

	// Initialize repositories, services, and handlers
	repo := decks.NewRepository(db)
	service := decks.NewService(repo)
	handler := decks.NewHandler(service)

	// Initialize Genkit Agents
	g, err := agent.InitAgent(context.Background())
	if err != nil {
		log.Printf("Failed to initialize Genkit agents: %v", err)
	}
	agentHandler := agent.NewHandler(g, db) // Pass db for LLM settings access

	// Initialize LLM settings handler
	llmSettingsHandler := llm.NewSettingsHandler(db)

	// Set up chi router
	r := chi.NewRouter()

	// Built-in middleware
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	// Basic CORS
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"http://localhost:3000", "http://127.0.0.1:3000", "*"}, // * is for development only
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	// Routes
	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("OK"))
	})

	r.Route("/api/v1/decks", func(r chi.Router) {
		r.Mount("/", handler.Routes())
	})

	r.Route("/api/v1/agents", func(r chi.Router) {
		r.Mount("/", agentHandler.Routes())
	})

	r.Route("/api/v1/settings/llm", func(r chi.Router) {
		r.Mount("/", llmSettingsHandler.Routes())
	})

	log.Printf("Starting server on port %s...", port)
	if err := http.ListenAndServe(":"+port, r); err != nil {
		log.Fatal(err)
	}
}
