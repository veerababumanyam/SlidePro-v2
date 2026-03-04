package agent

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"time"

	"slidepro/internal/models"

	"github.com/firebase/genkit/go/ai"
	"github.com/firebase/genkit/go/core"
	"github.com/firebase/genkit/go/genkit"
	"github.com/firebase/genkit/go/plugins/googlegenai"
	"google.golang.org/genai"
)

// ── Retry configuration ──
const (
	maxRetries = 3
	baseDelay  = 2 * time.Second
)

// retryGenerate wraps a genkit.Generate call with exponential backoff retry
// for 429 / RESOURCE_EXHAUSTED errors.
func retryGenerate(ctx context.Context, g *genkit.Genkit, opts ...ai.GenerateOption) (*ai.ModelResponse, error) {
	var lastErr error

	for attempt := 0; attempt <= maxRetries; attempt++ {
		resp, err := genkit.Generate(ctx, g, opts...)
		if err == nil {
			return resp, nil
		}

		lastErr = err
		errMsg := err.Error()

		// Check if error is retryable (rate limit or server error)
		isRetryable := strings.Contains(errMsg, "429") ||
			strings.Contains(errMsg, "RESOURCE_EXHAUSTED") ||
			strings.Contains(errMsg, "quota") ||
			strings.Contains(errMsg, "Too Many Requests") ||
			strings.Contains(errMsg, "503")

		if !isRetryable || attempt == maxRetries {
			return nil, fmt.Errorf("after %d attempts: %w", attempt+1, err)
		}

		// Exponential backoff: 2s, 4s, 8s
		backoff := time.Duration(float64(baseDelay) * math.Pow(2, float64(attempt)))
		fmt.Printf("[RetryGenerate] Attempt %d/%d failed (rate limited). Retrying in %v...\n",
			attempt+1, maxRetries+1, backoff)

		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(backoff):
		}
	}

	return nil, lastErr
}

// Define explicit structs for Multi-Agent AI inputs/outputs

type ResearchInput struct {
	Topic string `json:"topic"`
}
type ResearchOutput struct {
	KeyFacts         []string `json:"key_facts"`
	SuggestedOutline []string `json:"suggested_outline"`
}

type CritiqueInput struct {
	DeckJSON string `json:"deck_json"`
}
type CritiqueOutput struct {
	Feedback []string `json:"feedback"`
	Score    int      `json:"score"`
}

type FactCheckInput struct {
	SlideContent string `json:"slide_content"`
}
type FactCheckOutput struct {
	IsAccurate  bool     `json:"is_accurate"`
	Corrections []string `json:"corrections"`
}

// Exported flows for handlers to use
var (
	GenerateDeckFlow *core.Flow[struct {
		Topic    string `json:"topic"`
		Settings string `json:"settings"`
	}, []models.Slide, struct{}]
	ResearchTopicFlow  *core.Flow[ResearchInput, *ResearchOutput, struct{}]
	CritiqueDeckFlow   *core.Flow[CritiqueInput, *CritiqueOutput, struct{}]
	FactCheckSlideFlow *core.Flow[FactCheckInput, *FactCheckOutput, struct{}]
)

// InitAgent configures the Genkit GenAI plugins and defines flows
func InitAgent(ctx context.Context) (*genkit.Genkit, error) {
	// Initialize genkit with the Google AI plugin
	g := genkit.Init(ctx, genkit.WithPlugins(&googlegenai.GoogleAI{}))

	// Define the main generation flow
	GenerateDeckFlow = genkit.DefineFlow(g, "generateDeck",
		func(ctx context.Context, input struct {
			Topic    string `json:"topic"`
			Settings string `json:"settings"` // simple description of audience/style
		}) ([]models.Slide, error) {

			prompt := `You are an expert presentation designer.
			Create a presentation deck structure about: ` + input.Topic + `
			Audience and constraints: ` + input.Settings + `
			
			Output must be strictly JSON mapped to this array of objects (no markdown blocks or other text), where each object has these fields:
			- layout (string: "title", "title-content", "two-column", "comparison", "section-divider", "image-focus")
			- title (string)
			- content (string: use short bullet lists if layout is title-content or two-column)
			- speaker_notes (string)
			- visual (object: { "type": "image"|"chart", "description": "short prompt for what this visual should be" })
			
			Example array format: 
			[
			  {
			    "layout": "title", "title": "Welcome", "content": "", "speaker_notes": "...", "visual": {"type": "image", "description": "a professional intro"}
			  }
			]
			`

			response, err := retryGenerate(ctx, g,
				ai.WithModelName("googleai/gemini-2.5-flash"),
				ai.WithPrompt(prompt),
				ai.WithConfig(&genai.GenerateContentConfig{
					Temperature:      genai.Ptr[float32](0.7),
					ResponseMIMEType: "application/json",
				}),
			)
			if err != nil {
				return nil, err
			}

			// We need to unmarshal the response into []models.Slide
			var slides []models.Slide
			if err := json.Unmarshal([]byte(response.Text()), &slides); err != nil {
				return nil, err
			}

			return slides, nil
		},
	)

	// 1. Research Agent
	ResearchTopicFlow = genkit.DefineFlow(g, "researchTopic",
		func(ctx context.Context, input ResearchInput) (*ResearchOutput, error) {
			prompt := `You are an expert researcher. Research the following topic: ` + input.Topic + `
			Output must be strictly JSON mapped to an object with "key_facts" (array of strings) and "suggested_outline" (array of strings).`

			response, err := retryGenerate(ctx, g,
				ai.WithModelName("googleai/gemini-2.5-flash"),
				ai.WithPrompt(prompt),
				ai.WithConfig(&genai.GenerateContentConfig{
					Temperature:      genai.Ptr[float32](0.3),
					ResponseMIMEType: "application/json",
				}),
			)
			if err != nil {
				return nil, err
			}

			var out ResearchOutput
			if err := json.Unmarshal([]byte(response.Text()), &out); err != nil {
				return nil, err
			}
			return &out, nil
		},
	)

	// 2. Critique Agent
	CritiqueDeckFlow = genkit.DefineFlow(g, "critiqueDeck",
		func(ctx context.Context, input CritiqueInput) (*CritiqueOutput, error) {
			prompt := `You are an expert presentation critic. Review this deck JSON: ` + input.DeckJSON + `
			Provide feedback on flow, storytelling, and clarity.
			Output must be strictly JSON mapped to an object with "feedback" (array of strings) and "score" (integer 1-10).`

			response, err := retryGenerate(ctx, g,
				ai.WithModelName("googleai/gemini-2.5-flash"),
				ai.WithPrompt(prompt),
				ai.WithConfig(&genai.GenerateContentConfig{
					Temperature:      genai.Ptr[float32](0.5),
					ResponseMIMEType: "application/json",
				}),
			)
			if err != nil {
				return nil, err
			}

			var out CritiqueOutput
			if err := json.Unmarshal([]byte(response.Text()), &out); err != nil {
				return nil, err
			}
			return &out, nil
		},
	)

	// 3. Fact-Check Agent
	FactCheckSlideFlow = genkit.DefineFlow(g, "factCheckSlide",
		func(ctx context.Context, input FactCheckInput) (*FactCheckOutput, error) {
			prompt := `You are a strict fact-checker. Verify the following slide content for accuracy: ` + input.SlideContent + `
			Output must be strictly JSON mapped to an object with "is_accurate" (boolean) and "corrections" (array of strings, empty if accurate).`

			response, err := retryGenerate(ctx, g,
				ai.WithModelName("googleai/gemini-2.5-flash"),
				ai.WithPrompt(prompt),
				ai.WithConfig(&genai.GenerateContentConfig{
					Temperature:      genai.Ptr[float32](0.1),
					ResponseMIMEType: "application/json",
				}),
			)
			if err != nil {
				return nil, err
			}

			var out FactCheckOutput
			if err := json.Unmarshal([]byte(response.Text()), &out); err != nil {
				return nil, err
			}
			return &out, nil
		},
	)

	// 4. Data Agent
	initDataAgent(g)

	return g, nil
}
