package models

import (
	"time"
)

// Deck represents a presentation deck
type Deck struct {
	ID        string    `json:"id" db:"id"`
	Title     string    `json:"title" db:"title"`
	Settings  string    `json:"settings" db:"settings"` // JSON string of DeckSettings
	CreatedAt time.Time `json:"created_at" db:"created_at"`
	UpdatedAt time.Time `json:"updated_at" db:"updated_at"`
}

// Slide represents an individual slide within a deck
type Slide struct {
	ID           string    `json:"id" db:"id"`
	DeckID       string    `json:"deck_id" db:"deck_id"`
	OrderIndex   int       `json:"order_index" db:"order_index"`
	Layout       string    `json:"layout" db:"layout"`
	Title        string    `json:"title" db:"title"`
	Content      string    `json:"content" db:"content"`
	SpeakerNotes string    `json:"speaker_notes" db:"speaker_notes"`
	Visual       string    `json:"visual" db:"visual"` // JSON string
	IsLocked     bool      `json:"is_locked" db:"is_locked"`
	CreatedAt    time.Time `json:"created_at" db:"created_at"`
	UpdatedAt    time.Time `json:"updated_at" db:"updated_at"`
}

// User represents a user who creates decks
type User struct {
	ID        string    `json:"id" db:"id"`
	Email     string    `json:"email" db:"email"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
}

// AuditLog represents an AI event or critical action
type AuditLog struct {
	ID        string    `json:"id" db:"id"`
	UserID    string    `json:"user_id" db:"user_id"`
	Action    string    `json:"action" db:"action"`
	Details   string    `json:"details" db:"details"` // JSON string
	CreatedAt time.Time `json:"created_at" db:"created_at"`
}

// DeckWithSlides is a combined representation
type DeckWithSlides struct {
	Deck
	Slides []Slide `json:"slides"`
}

// LLMSettings stores the user's selected LLM provider configuration
type LLMSettings struct {
	ID        string `json:"id" db:"id"`
	Provider  string `json:"provider" db:"provider"`
	ModelID   string `json:"model_id" db:"model_id"`
	APIKey    string `json:"api_key,omitempty" db:"api_key"`
	BaseURL   string `json:"base_url,omitempty" db:"base_url"`
	UpdatedAt string `json:"updated_at" db:"updated_at"`
}

// LLMProviderInfo describes an available LLM provider and its models
type LLMProviderInfo struct {
	ID             string     `json:"id"`
	Name           string     `json:"name"`
	Models         []LLMModel `json:"models"`
	RequiresKey    bool       `json:"requires_key"`
	DefaultBaseURL string     `json:"default_base_url,omitempty"`
}

// LLMModel describes a single model within a provider
type LLMModel struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Context string `json:"context,omitempty"`
}
