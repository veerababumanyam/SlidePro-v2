package llm

import (
	"encoding/json"
	"net/http"

	"slidepro/internal/models"

	"github.com/go-chi/chi/v5"
	"github.com/jmoiron/sqlx"
)

// SettingsHandler handles LLM settings CRUD
type SettingsHandler struct {
	db *sqlx.DB
}

func NewSettingsHandler(db *sqlx.DB) *SettingsHandler {
	return &SettingsHandler{db: db}
}

func (h *SettingsHandler) Routes() chi.Router {
	r := chi.NewRouter()
	r.Get("/", h.GetSettings)
	r.Put("/", h.UpdateSettings)
	r.Get("/providers", h.ListProviders)
	return r
}

// GetSettings returns current LLM settings
func (h *SettingsHandler) GetSettings(w http.ResponseWriter, r *http.Request) {
	var settings models.LLMSettings
	err := h.db.Get(&settings, `SELECT id, provider, model_id, COALESCE(api_key, '') as api_key, COALESCE(base_url, '') as base_url, updated_at FROM llm_settings WHERE id = 'default'`)
	if err != nil {
		http.Error(w, "Failed to fetch LLM settings: "+err.Error(), http.StatusInternalServerError)
		return
	}

	// Mask the API key for security (only show last 4 chars)
	if len(settings.APIKey) > 4 {
		settings.APIKey = "•••" + settings.APIKey[len(settings.APIKey)-4:]
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(settings)
}

// UpdateSettings updates LLM provider settings
func (h *SettingsHandler) UpdateSettings(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Provider string `json:"provider"`
		ModelID  string `json:"model_id"`
		APIKey   string `json:"api_key,omitempty"`
		BaseURL  string `json:"base_url,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	// Validate provider
	provider := GetProviderInfo(req.Provider)
	if provider == nil {
		http.Error(w, "Unknown provider: "+req.Provider, http.StatusBadRequest)
		return
	}

	// If API key is masked or empty, keep the existing value
	if req.APIKey == "" || (len(req.APIKey) > 3 && req.APIKey[:3] == "•••") {
		_, err := h.db.Exec(
			`UPDATE llm_settings SET provider = ?, model_id = ?, base_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'default'`,
			req.Provider, req.ModelID, req.BaseURL,
		)
		if err != nil {
			http.Error(w, "Failed to update settings: "+err.Error(), http.StatusInternalServerError)
			return
		}
	} else {
		_, err := h.db.Exec(
			`UPDATE llm_settings SET provider = ?, model_id = ?, api_key = ?, base_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'default'`,
			req.Provider, req.ModelID, req.APIKey, req.BaseURL,
		)
		if err != nil {
			http.Error(w, "Failed to update settings: "+err.Error(), http.StatusInternalServerError)
			return
		}
	}

	// Return updated (masked) settings
	h.GetSettings(w, r)
}

// ListProviders returns all available providers with their models
func (h *SettingsHandler) ListProviders(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(Providers)
}

// LoadSettings reads the raw LLM settings from DB (with full API key for internal use)
func LoadSettings(db *sqlx.DB) (*models.LLMSettings, error) {
	var settings models.LLMSettings
	err := db.Get(&settings, `SELECT id, provider, model_id, COALESCE(api_key, '') as api_key, COALESCE(base_url, '') as base_url, updated_at FROM llm_settings WHERE id = 'default'`)
	if err != nil {
		return nil, err
	}
	return &settings, nil
}
