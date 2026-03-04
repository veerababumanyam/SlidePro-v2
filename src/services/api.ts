import { DeckData, DeckSettings, SlideData, LLMSettings, LLMProviderInfo } from '../types';
import { retryWithBackoff } from './rateLimiter';

const API_BASE_URL = '/api/v1';

export const fetchDecks = async (): Promise<DeckData[]> => {
    const response = await fetch(`${API_BASE_URL}/decks`);
    if (!response.ok) {
        throw new Error('Failed to fetch decks');
    }
    const data = await response.json();
    // Decks map settings string to object if necessary
    return data.map((d: any) => ({
        ...d,
        settings: typeof d.settings === 'string' ? JSON.parse(d.settings) : d.settings
    }));
};

export const fetchDeck = async (id: string): Promise<DeckData> => {
    const response = await fetch(`${API_BASE_URL}/decks/${id}`);
    if (!response.ok) {
        throw new Error('Failed to fetch deck');
    }
    const data = await response.json();
    if (typeof data.settings === 'string') {
        data.settings = JSON.parse(data.settings);
    }
    return data;
};

export const createDeck = async (title: string, settings: DeckSettings, slides: SlideData[]): Promise<DeckData> => {
    const response = await fetch(`${API_BASE_URL}/decks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, settings, slides }),
    });
    if (!response.ok) {
        throw new Error('Failed to create deck');
    }
    const data = await response.json();
    if (typeof data.settings === 'string') {
        data.settings = JSON.parse(data.settings);
    }
    return data;
};

export const updateDeck = async (id: string, title: string, settings: DeckSettings, slides: SlideData[]): Promise<DeckData> => {
    const response = await fetch(`${API_BASE_URL}/decks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, settings, slides }),
    });
    if (!response.ok) {
        throw new Error('Failed to update deck');
    }
    const data = await response.json();
    if (typeof data.settings === 'string') {
        data.settings = JSON.parse(data.settings);
    }
    return data;
};

// --- Agent API Calls (all wrapped with retry + backoff) ---

export const agentResearch = async (topic: string): Promise<{ key_facts: string[], suggested_outline: string[] }> => {
    return retryWithBackoff(async () => {
        const response = await fetch(`${API_BASE_URL}/agents/research`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topic }),
        });
        if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(`Research agent failed (${response.status}): ${text.substring(0, 200)}`);
        }
        return response.json();
    });
};

export const agentCritique = async (deckJson: string): Promise<{ feedback: string[], score: number }> => {
    return retryWithBackoff(async () => {
        const response = await fetch(`${API_BASE_URL}/agents/critique`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deck_json: deckJson }),
        });
        if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(`Critique agent failed (${response.status}): ${text.substring(0, 200)}`);
        }
        return response.json();
    });
};

export const agentFactCheck = async (slideContent: string): Promise<{ is_accurate: boolean, corrections: string[] }> => {
    return retryWithBackoff(async () => {
        const response = await fetch(`${API_BASE_URL}/agents/factcheck`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slide_content: slideContent }),
        });
        if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(`Fact-check agent failed (${response.status}): ${text.substring(0, 200)}`);
        }
        return response.json();
    });
};

export const agentData = async (topic: string, csvData: string): Promise<{ extracted_insights: string[], key_statistics: string[] }> => {
    return retryWithBackoff(async () => {
        const response = await fetch(`${API_BASE_URL}/agents/data`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topic, csv_data: csvData }),
        });
        if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(`Data agent failed (${response.status}): ${text.substring(0, 200)}`);
        }
        return response.json();
    });
};

// --- LLM Settings API ---

export const fetchLLMSettings = async (): Promise<LLMSettings> => {
    const response = await fetch(`${API_BASE_URL}/settings/llm`);
    if (!response.ok) {
        throw new Error('Failed to fetch LLM settings');
    }
    return response.json();
};

export const updateLLMSettings = async (settings: Partial<LLMSettings>): Promise<LLMSettings> => {
    const response = await fetch(`${API_BASE_URL}/settings/llm`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
    });
    if (!response.ok) {
        throw new Error('Failed to update LLM settings');
    }
    return response.json();
};

export const fetchLLMProviders = async (): Promise<LLMProviderInfo[]> => {
    const response = await fetch(`${API_BASE_URL}/settings/llm/providers`);
    if (!response.ok) {
        throw new Error('Failed to fetch LLM providers');
    }
    return response.json();
};

// --- LLM Proxy (for frontend-to-backend GenAI calls) ---

export const llmComplete = async (systemPrompt: string, userPrompt: string, temperature: number = 0.7, jsonMode: boolean = true): Promise<string> => {
    return retryWithBackoff(async () => {
        const response = await fetch(`${API_BASE_URL}/agents/complete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ system_prompt: systemPrompt, user_prompt: userPrompt, temperature, json_mode: jsonMode }),
        });
        if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(`LLM proxy failed (${response.status}): ${text.substring(0, 200)}`);
        }
        const data = await response.json();
        return data.content;
    });
};
