package llm

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"

	"slidepro/internal/models"
)

// ── Provider registry with default models ──

var Providers = []models.LLMProviderInfo{
	{
		ID:   "gemini",
		Name: "Google Gemini",
		Models: []models.LLMModel{
			{ID: "gemini-2.5-flash", Name: "Gemini 2.5 Flash", Context: "1M"},
			{ID: "gemini-2.5-pro", Name: "Gemini 2.5 Pro", Context: "1M"},
			{ID: "gemini-2.0-flash", Name: "Gemini 2.0 Flash", Context: "1M"},
		},
		RequiresKey: true,
	},
	{
		ID:   "zai",
		Name: "Z.ai (ZhipuAI)",
		Models: []models.LLMModel{
			{ID: "glm-5", Name: "GLM-5", Context: "128K"},
			{ID: "glm-4-plus", Name: "GLM-4 Plus", Context: "128K"},
			{ID: "glm-4-flash", Name: "GLM-4 Flash", Context: "128K"},
			{ID: "glm-4-air", Name: "GLM-4 Air", Context: "128K"},
		},
		RequiresKey:    true,
		DefaultBaseURL: "https://api.z.ai/api/paas/v4",
	},
	{
		ID:   "openrouter",
		Name: "OpenRouter",
		Models: []models.LLMModel{
			{ID: "openai/gpt-4o", Name: "GPT-4o (via OpenRouter)", Context: "128K"},
			{ID: "anthropic/claude-3.5-sonnet", Name: "Claude 3.5 Sonnet", Context: "200K"},
			{ID: "google/gemini-2.5-flash", Name: "Gemini 2.5 Flash", Context: "1M"},
			{ID: "meta-llama/llama-3.1-70b-instruct", Name: "Llama 3.1 70B", Context: "128K"},
			{ID: "mistralai/mistral-large-latest", Name: "Mistral Large", Context: "128K"},
		},
		RequiresKey:    true,
		DefaultBaseURL: "https://openrouter.ai/api/v1",
	},
	{
		ID:   "anthropic",
		Name: "Anthropic Claude",
		Models: []models.LLMModel{
			{ID: "claude-sonnet-4-20250514", Name: "Claude Sonnet 4", Context: "200K"},
			{ID: "claude-3-5-sonnet-20241022", Name: "Claude 3.5 Sonnet", Context: "200K"},
			{ID: "claude-3-5-haiku-20241022", Name: "Claude 3.5 Haiku", Context: "200K"},
		},
		RequiresKey:    true,
		DefaultBaseURL: "https://api.anthropic.com/v1",
	},
	{
		ID:   "chatgpt",
		Name: "OpenAI ChatGPT",
		Models: []models.LLMModel{
			{ID: "gpt-4o", Name: "GPT-4o", Context: "128K"},
			{ID: "gpt-4o-mini", Name: "GPT-4o Mini", Context: "128K"},
			{ID: "gpt-4-turbo", Name: "GPT-4 Turbo", Context: "128K"},
			{ID: "o3-mini", Name: "o3-mini", Context: "200K"},
		},
		RequiresKey:    true,
		DefaultBaseURL: "https://api.openai.com/v1",
	},
	{
		ID:   "ollama",
		Name: "Ollama (Local)",
		Models: []models.LLMModel{
			{ID: "llama3.1", Name: "Llama 3.1", Context: "128K"},
			{ID: "llama3.2", Name: "Llama 3.2", Context: "128K"},
			{ID: "mistral", Name: "Mistral 7B", Context: "32K"},
			{ID: "codellama", Name: "Code Llama", Context: "16K"},
			{ID: "gemma2", Name: "Gemma 2", Context: "8K"},
			{ID: "phi3", Name: "Phi-3", Context: "128K"},
			{ID: "qwen2.5", Name: "Qwen 2.5", Context: "128K"},
		},
		RequiresKey:    false,
		DefaultBaseURL: "http://localhost:11434",
	},
	{
		ID:   "llmstudio",
		Name: "LM Studio (Local)",
		Models: []models.LLMModel{
			{ID: "local-model", Name: "Loaded Model", Context: "varies"},
		},
		RequiresKey:    false,
		DefaultBaseURL: "http://localhost:1234/v1",
	},
}

// GetProviderInfo returns provider info by ID
func GetProviderInfo(providerID string) *models.LLMProviderInfo {
	for _, p := range Providers {
		if p.ID == providerID {
			return &p
		}
	}
	return nil
}

// ── OpenAI-compatible Chat Completion Client ──

type chatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type chatRequest struct {
	Model          string        `json:"model"`
	Messages       []chatMessage `json:"messages"`
	Temperature    float32       `json:"temperature,omitempty"`
	ResponseFormat *respFormat   `json:"response_format,omitempty"`
}

type respFormat struct {
	Type string `json:"type"`
}

type chatResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error,omitempty"`
}

// resolveAPIKey returns the API key from settings or falls back to env vars.
func resolveAPIKey(settings *models.LLMSettings) string {
	if settings.APIKey != "" {
		return settings.APIKey
	}
	switch settings.Provider {
	case "gemini":
		return os.Getenv("GEMINI_API_KEY")
	case "zai":
		return os.Getenv("Z_API_KEY")
	case "openrouter":
		return os.Getenv("OPENROUTER_API_KEY")
	case "anthropic":
		return os.Getenv("ANTHROPIC_API_KEY")
	case "chatgpt":
		return os.Getenv("OPENAI_API_KEY")
	default:
		return ""
	}
}

// resolveBaseURL returns the base URL from settings, provider defaults, or env vars.
func resolveBaseURL(settings *models.LLMSettings) string {
	if settings.BaseURL != "" {
		return settings.BaseURL
	}
	switch settings.Provider {
	case "zai":
		if u := os.Getenv("Z_BASE_URL"); u != "" {
			return u
		}
		return "https://api.z.ai/api/paas/v4"
	case "openrouter":
		return "https://openrouter.ai/api/v1"
	case "anthropic":
		return "https://api.anthropic.com/v1"
	case "chatgpt":
		return "https://api.openai.com/v1"
	case "ollama":
		if u := os.Getenv("OLLAMA_BASE_URL"); u != "" {
			return u
		}
		return "http://localhost:11434"
	case "llmstudio":
		if u := os.Getenv("LLMSTUDIO_BASE_URL"); u != "" {
			return u
		}
		return "http://localhost:1234/v1"
	default:
		return ""
	}
}

// ChatCompletion calls an OpenAI-compatible chat completions endpoint.
// Works for: Z.ai, OpenRouter, Anthropic (messages API), ChatGPT, Ollama, LMStudio
func ChatCompletion(ctx context.Context, settings *models.LLMSettings, systemPrompt, userPrompt string, temperature float32, jsonMode bool) (string, error) {
	if settings.Provider == "gemini" {
		return "", fmt.Errorf("use Genkit for Gemini provider, not ChatCompletion")
	}

	apiKey := resolveAPIKey(settings)
	baseURL := resolveBaseURL(settings)

	// Build endpoint URL
	var endpoint string
	if settings.Provider == "anthropic" {
		endpoint = baseURL + "/messages"
	} else if settings.Provider == "ollama" {
		endpoint = baseURL + "/v1/chat/completions"
	} else if settings.Provider == "zai" {
		endpoint = baseURL + "/chat/completions"
	} else {
		endpoint = baseURL + "/chat/completions"
	}

	// Build request body
	msgs := []chatMessage{
		{Role: "system", Content: systemPrompt},
		{Role: "user", Content: userPrompt},
	}

	// Anthropic uses a different API format
	if settings.Provider == "anthropic" {
		return anthropicCompletion(ctx, endpoint, apiKey, settings.ModelID, msgs, temperature, jsonMode)
	}

	reqBody := chatRequest{
		Model:       settings.ModelID,
		Messages:    msgs,
		Temperature: temperature,
	}
	if jsonMode {
		reqBody.ResponseFormat = &respFormat{Type: "json_object"}
	}

	bodyBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("marshal request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, "POST", endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return "", fmt.Errorf("create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	if apiKey != "" {
		req.Header.Set("Authorization", "Bearer "+apiKey)
	}
	if settings.Provider == "openrouter" {
		req.Header.Set("HTTP-Referer", "https://slidepro.app")
		req.Header.Set("X-Title", "SlidePro")
	}

	client := &http.Client{Timeout: 120 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("request failed: %w", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", fmt.Errorf("read response: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("API error %d: %s", resp.StatusCode, string(respBytes[:min(len(respBytes), 500)]))
	}

	var chatResp chatResponse
	if err := json.Unmarshal(respBytes, &chatResp); err != nil {
		return "", fmt.Errorf("unmarshal response: %w", err)
	}

	if chatResp.Error != nil {
		return "", fmt.Errorf("API error: %s", chatResp.Error.Message)
	}

	if len(chatResp.Choices) == 0 {
		return "", fmt.Errorf("no response choices returned")
	}

	return chatResp.Choices[0].Message.Content, nil
}

// ── Anthropic Messages API (different format) ──

type anthropicRequest struct {
	Model       string        `json:"model"`
	MaxTokens   int           `json:"max_tokens"`
	System      string        `json:"system,omitempty"`
	Messages    []chatMessage `json:"messages"`
	Temperature float32       `json:"temperature,omitempty"`
}

type anthropicResponse struct {
	Content []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	} `json:"content"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error,omitempty"`
}

func anthropicCompletion(ctx context.Context, endpoint, apiKey, model string, msgs []chatMessage, temperature float32, jsonMode bool) (string, error) {
	// Extract system message
	var system string
	var userMsgs []chatMessage
	for _, m := range msgs {
		if m.Role == "system" {
			system = m.Content
		} else {
			userMsgs = append(userMsgs, m)
		}
	}

	if jsonMode {
		system += "\n\nYou must respond with valid JSON only. No markdown, no explanation."
	}

	reqBody := anthropicRequest{
		Model:       model,
		MaxTokens:   8192,
		System:      system,
		Messages:    userMsgs,
		Temperature: temperature,
	}

	bodyBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("marshal anthropic request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, "POST", endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return "", fmt.Errorf("create anthropic request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", apiKey)
	req.Header.Set("anthropic-version", "2023-06-01")

	client := &http.Client{Timeout: 120 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("anthropic request failed: %w", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", fmt.Errorf("read anthropic response: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("Anthropic API error %d: %s", resp.StatusCode, string(respBytes[:min(len(respBytes), 500)]))
	}

	var antResp anthropicResponse
	if err := json.Unmarshal(respBytes, &antResp); err != nil {
		return "", fmt.Errorf("unmarshal anthropic response: %w", err)
	}

	if antResp.Error != nil {
		return "", fmt.Errorf("Anthropic error: %s", antResp.Error.Message)
	}

	if len(antResp.Content) == 0 {
		return "", fmt.Errorf("no content in anthropic response")
	}

	return antResp.Content[0].Text, nil
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}
