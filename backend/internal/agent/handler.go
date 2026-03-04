package agent

import (
	"encoding/json"
	"net/http"

	"slidepro/internal/llm"
	"slidepro/internal/models"

	"github.com/firebase/genkit/go/ai"
	"github.com/firebase/genkit/go/genkit"
	"github.com/go-chi/chi/v5"
	"github.com/jmoiron/sqlx"
	"google.golang.org/genai"
)

type Handler struct {
	genkit *genkit.Genkit
	db     *sqlx.DB
}

func NewHandler(g *genkit.Genkit, db *sqlx.DB) *Handler {
	return &Handler{genkit: g, db: db}
}

func (h *Handler) Routes() chi.Router {
	r := chi.NewRouter()
	r.Post("/research", h.handleResearch)
	r.Post("/critique", h.handleCritique)
	r.Post("/factcheck", h.handleFactCheck)
	r.Post("/data", h.handleData)
	r.Post("/complete", h.handleLLMProxy) // New: generic LLM proxy for frontend
	return r
}

// loadSettings loads current LLM settings from the database
func (h *Handler) loadSettings() *models.LLMSettings {
	settings, err := llm.LoadSettings(h.db)
	if err != nil {
		// Fallback to Gemini
		return &models.LLMSettings{Provider: "gemini", ModelID: "gemini-2.5-flash"}
	}
	return settings
}

func (h *Handler) handleData(w http.ResponseWriter, r *http.Request) {
	var input DataInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	settings := h.loadSettings()

	if settings.Provider != "gemini" {
		// Use generic LLM provider
		systemPrompt := `You are a data analyst. Analyze the provided CSV data in the context of the given topic. Extract key insights and statistics. Output must be strictly JSON mapped to an object with "extracted_insights" (array of strings) and "key_statistics" (array of strings).`
		userPrompt := "Topic: " + input.Topic + "\n\nCSV Data:\n" + input.CSVData

		result, err := llm.ChatCompletion(r.Context(), settings, systemPrompt, userPrompt, 0.3, true)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		var out DataOutput
		if err := json.Unmarshal([]byte(result), &out); err != nil {
			http.Error(w, "Failed to parse LLM response: "+err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(out)
		return
	}

	// Gemini path (Genkit)
	res, err := DataProcessingFlow.Run(r.Context(), input)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(res)
}

func (h *Handler) handleResearch(w http.ResponseWriter, r *http.Request) {
	var input ResearchInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	settings := h.loadSettings()

	if settings.Provider != "gemini" {
		systemPrompt := `You are an expert researcher. Output must be strictly JSON mapped to an object with "key_facts" (array of strings) and "suggested_outline" (array of strings).`
		userPrompt := `Research the following topic: ` + input.Topic

		result, err := llm.ChatCompletion(r.Context(), settings, systemPrompt, userPrompt, 0.3, true)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		var out ResearchOutput
		if err := json.Unmarshal([]byte(result), &out); err != nil {
			http.Error(w, "Failed to parse LLM response: "+err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(out)
		return
	}

	res, err := ResearchTopicFlow.Run(r.Context(), input)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(res)
}

func (h *Handler) handleCritique(w http.ResponseWriter, r *http.Request) {
	var input CritiqueInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	settings := h.loadSettings()

	if settings.Provider != "gemini" {
		systemPrompt := `You are an expert presentation critic. Provide feedback on flow, storytelling, and clarity. Output must be strictly JSON mapped to an object with "feedback" (array of strings) and "score" (integer 1-10).`
		userPrompt := `Review this deck JSON: ` + input.DeckJSON

		result, err := llm.ChatCompletion(r.Context(), settings, systemPrompt, userPrompt, 0.5, true)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		var out CritiqueOutput
		if err := json.Unmarshal([]byte(result), &out); err != nil {
			http.Error(w, "Failed to parse LLM response: "+err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(out)
		return
	}

	res, err := CritiqueDeckFlow.Run(r.Context(), input)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(res)
}

func (h *Handler) handleFactCheck(w http.ResponseWriter, r *http.Request) {
	var input FactCheckInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	settings := h.loadSettings()

	if settings.Provider != "gemini" {
		systemPrompt := `You are a strict fact-checker. Output must be strictly JSON mapped to an object with "is_accurate" (boolean) and "corrections" (array of strings, empty if accurate).`
		userPrompt := `Verify the following slide content for accuracy: ` + input.SlideContent

		result, err := llm.ChatCompletion(r.Context(), settings, systemPrompt, userPrompt, 0.1, true)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		var out FactCheckOutput
		if err := json.Unmarshal([]byte(result), &out); err != nil {
			http.Error(w, "Failed to parse LLM response: "+err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(out)
		return
	}

	res, err := FactCheckSlideFlow.Run(r.Context(), input)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(res)
}

// handleLLMProxy is a generic proxy endpoint for frontend LLM calls
// POST /api/v1/agents/complete
type LLMProxyRequest struct {
	SystemPrompt string  `json:"system_prompt"`
	UserPrompt   string  `json:"user_prompt"`
	Temperature  float32 `json:"temperature"`
	JSONMode     bool    `json:"json_mode"`
}

func (h *Handler) handleLLMProxy(w http.ResponseWriter, r *http.Request) {
	var req LLMProxyRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	settings := h.loadSettings()

	if settings.Provider == "gemini" {
		// For Gemini, use Genkit inline
		resp, err := retryGenerate(r.Context(), h.genkit,
			ai.WithModelName("googleai/"+settings.ModelID),
			ai.WithPrompt(req.UserPrompt),
			ai.WithConfig(&genai.GenerateContentConfig{
				Temperature: genai.Ptr[float32](req.Temperature),
			}),
		)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"content": resp.Text()})
		return
	}

	result, err := llm.ChatCompletion(r.Context(), settings, req.SystemPrompt, req.UserPrompt, req.Temperature, req.JSONMode)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"content": result})
}
