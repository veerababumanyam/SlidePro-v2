package decks

import (
	"log"

	"slidepro/internal/models"

	"github.com/jmoiron/sqlx"
)

type Repository interface {
	CreateDeck(deck *models.Deck) error
	GetDeck(id string) (*models.Deck, error)
	GetDecks() ([]models.Deck, error)
	UpdateDeck(deck *models.Deck) error
	CreateSlide(slide *models.Slide) error
	GetSlidesByDeck(deckID string) ([]models.Slide, error)
	UpdateSlide(slide *models.Slide) error
	DeleteSlidesByDeck(deckID string) error
	LogAction(log *models.AuditLog) error
}

type repository struct {
	db *sqlx.DB
}

func NewRepository(db *sqlx.DB) Repository {
	return &repository{db: db}
}

func (r *repository) CreateDeck(deck *models.Deck) error {
	query := `INSERT INTO decks (id, title, settings, created_at, updated_at) 
			  VALUES (:id, :title, :settings, :created_at, :updated_at)`
	_, err := r.db.NamedExec(query, deck)
	return err
}

func (r *repository) GetDeck(id string) (*models.Deck, error) {
	var deck models.Deck
	err := r.db.Get(&deck, "SELECT * FROM decks WHERE id = ?", id)
	return &deck, err
}

func (r *repository) GetDecks() ([]models.Deck, error) {
	var decks []models.Deck
	err := r.db.Select(&decks, "SELECT * FROM decks ORDER BY updated_at DESC")
	return decks, err
}

func (r *repository) CreateSlide(slide *models.Slide) error {
	query := `INSERT INTO slides (id, deck_id, order_index, layout, title, content, speaker_notes, visual, is_locked, created_at, updated_at) 
			  VALUES (:id, :deck_id, :order_index, :layout, :title, :content, :speaker_notes, :visual, :is_locked, :created_at, :updated_at)`
	_, err := r.db.NamedExec(query, slide)
	return err
}

func (r *repository) GetSlidesByDeck(deckID string) ([]models.Slide, error) {
	var slides []models.Slide
	err := r.db.Select(&slides, "SELECT * FROM slides WHERE deck_id = ? ORDER BY order_index ASC", deckID)
	return slides, err
}

func (r *repository) UpdateDeck(deck *models.Deck) error {
	query := `UPDATE decks SET title = :title, settings = :settings, updated_at = :updated_at WHERE id = :id`
	_, err := r.db.NamedExec(query, deck)
	return err
}

func (r *repository) UpdateSlide(slide *models.Slide) error {
	query := `UPDATE slides SET order_index = :order_index, layout = :layout, title = :title, content = :content, speaker_notes = :speaker_notes, visual = :visual, is_locked = :is_locked, updated_at = :updated_at WHERE id = :id`
	_, err := r.db.NamedExec(query, slide)
	return err
}

func (r *repository) DeleteSlidesByDeck(deckID string) error {
	_, err := r.db.Exec("DELETE FROM slides WHERE deck_id = ?", deckID)
	return err
}

func (r *repository) LogAction(auditLog *models.AuditLog) error {
	query := `INSERT INTO audit_log (id, user_id, action, details, created_at) 
			  VALUES (:id, :user_id, :action, :details, :created_at)`
	_, err := r.db.NamedExec(query, auditLog)
	if err != nil {
		log.Printf("Failed to record audit log: %v", err)
	}
	return err
}
