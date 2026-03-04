package decks

import (
	"encoding/json"
	"time"

	"slidepro/internal/models"

	"github.com/google/uuid"
)

type Service interface {
	CreateDeck(title string, settings interface{}, slides []models.Slide) (*models.DeckWithSlides, error)
	GetDeck(id string) (*models.DeckWithSlides, error)
	GetDecks() ([]models.Deck, error)
	UpdateDeck(id string, title string, settings interface{}, slides []models.Slide) (*models.DeckWithSlides, error)
}

type service struct {
	repo Repository
}

func NewService(r Repository) Service {
	return &service{repo: r}
}

func (s *service) CreateDeck(title string, settings interface{}, slides []models.Slide) (*models.DeckWithSlides, error) {
	deckID := uuid.New().String()
	now := time.Now()

	settingsJSON, _ := json.Marshal(settings)

	deck := &models.Deck{
		ID:        deckID,
		Title:     title,
		Settings:  string(settingsJSON),
		CreatedAt: now,
		UpdatedAt: now,
	}

	if err := s.repo.CreateDeck(deck); err != nil {
		return nil, err
	}

	for i, slide := range slides {
		slide.ID = uuid.New().String()
		slide.DeckID = deckID
		slide.OrderIndex = i
		slide.CreatedAt = now
		slide.UpdatedAt = now
		if err := s.repo.CreateSlide(&slide); err != nil {
			return nil, err
		}
	}

	// For demonstration, logging action with a hardcoded user ID. In production, extract from JWT.
	logAction := &models.AuditLog{
		ID:        uuid.New().String(),
		UserID:    "system-user-abc",
		Action:    "CREATE_DECK",
		Details:   string(settingsJSON),
		CreatedAt: now,
	}
	_ = s.repo.LogAction(logAction)

	return &models.DeckWithSlides{
		Deck:   *deck,
		Slides: slides,
	}, nil
}

func (s *service) UpdateDeck(id string, title string, settings interface{}, slides []models.Slide) (*models.DeckWithSlides, error) {
	deck, err := s.repo.GetDeck(id)
	if err != nil {
		return nil, err
	}

	settingsJSON, _ := json.Marshal(settings)
	deck.Title = title
	deck.Settings = string(settingsJSON)
	deck.UpdatedAt = time.Now()

	if err := s.repo.UpdateDeck(deck); err != nil {
		return nil, err
	}

	if err := s.repo.DeleteSlidesByDeck(id); err != nil {
		return nil, err
	}

	now := time.Now()
	for i, slide := range slides {
		if slide.ID == "" {
			slide.ID = uuid.New().String()
		}
		if slide.CreatedAt.IsZero() {
			slide.CreatedAt = now
		}
		slide.DeckID = id
		slide.OrderIndex = i
		slide.UpdatedAt = now
		if err := s.repo.CreateSlide(&slide); err != nil {
			return nil, err
		}
	}

	logAction := &models.AuditLog{
		ID:        uuid.New().String(),
		UserID:    "system-user-abc",
		Action:    "UPDATE_DECK",
		Details:   string(settingsJSON),
		CreatedAt: now,
	}
	_ = s.repo.LogAction(logAction)

	return &models.DeckWithSlides{
		Deck:   *deck,
		Slides: slides,
	}, nil
}

func (s *service) GetDeck(id string) (*models.DeckWithSlides, error) {
	deck, err := s.repo.GetDeck(id)
	if err != nil {
		return nil, err
	}

	slides, err := s.repo.GetSlidesByDeck(id)
	if err != nil {
		return nil, err
	}

	return &models.DeckWithSlides{
		Deck:   *deck,
		Slides: slides,
	}, nil
}

func (s *service) GetDecks() ([]models.Deck, error) {
	return s.repo.GetDecks()
}
