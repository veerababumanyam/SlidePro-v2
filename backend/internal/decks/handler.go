package decks

import (
	"encoding/json"
	"net/http"

	"slidepro/internal/models"

	"github.com/go-chi/chi/v5"
)

type Handler struct {
	service Service
}

func NewHandler(s Service) *Handler {
	return &Handler{service: s}
}

func (h *Handler) Routes() chi.Router {
	r := chi.NewRouter()

	r.Get("/", h.GetDecks)
	r.Post("/", h.CreateDeck)
	r.Get("/{id}", h.GetDeck)
	r.Put("/{id}", h.UpdateDeck)

	return r
}

type CreateDeckRequest struct {
	Title    string         `json:"title"`
	Settings interface{}    `json:"settings"`
	Slides   []models.Slide `json:"slides"`
}

func (h *Handler) CreateDeck(w http.ResponseWriter, r *http.Request) {
	var req CreateDeckRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	deck, err := h.service.CreateDeck(req.Title, req.Settings, req.Slides)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(deck)
}

func (h *Handler) GetDeck(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	deck, err := h.service.GetDeck(id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}

	json.NewEncoder(w).Encode(deck)
}

func (h *Handler) UpdateDeck(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var req CreateDeckRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	deck, err := h.service.UpdateDeck(id, req.Title, req.Settings, req.Slides)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(deck)
}

func (h *Handler) GetDecks(w http.ResponseWriter, r *http.Request) {
	decks, err := h.service.GetDecks()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(decks)
}
