export type LayoutType = 'title' | 'title-content' | 'two-column' | 'comparison' | 'section-divider' | 'image-focus';

export interface SlideData {
  id: string;
  layout: LayoutType;
  title: string;
  content: string; // Markdown or plain text
  speakerNotes?: string;
  visual?: {
    type: 'image' | 'diagram' | 'chart' | 'icon';
    description: string;
    url?: string;
    videoUrl?: string;
  };
  isLocked?: boolean;
}

export interface DeckSettings {
  title: string;
  audience: string;
  useCase: string;
  style: 'minimal' | 'corporate' | 'playful' | 'bold' | 'data-heavy';
  tone: 'formal' | 'informal' | 'storytelling' | 'reporting';
  density: 'light' | 'medium' | 'dense';
  slideCount: number;
  includeNotes: boolean;
  visualDensity: 'low' | 'medium' | 'high';
  imageSize: '1K' | '2K' | '4K';
  aspectRatio: '16:9' | '1:1' | '4:3' | '3:4' | '9:16';
  useSearch: boolean;
  useMaps: boolean;
}

export interface PresentationTemplate {
  id: string;
  name: string;
  description: string;
  settings: Partial<DeckSettings>;
  prompt: string;
  icon: string;
}

export interface DeckData {
  id: string;
  title: string;
  settings: DeckSettings;
  slides: SlideData[];
}

export type AgentStage =
  | 'idle'
  | 'clarifying'
  | 'researching'
  | 'outlining'
  | 'drafting'
  | 'visualizing'
  | 'reviewing'
  | 'formatting'
  | 'complete';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
}

// ── LLM Provider Types ──

export type LLMProvider = 'gemini' | 'zai' | 'openrouter' | 'anthropic' | 'chatgpt' | 'ollama' | 'llmstudio';

export interface LLMSettings {
  id?: string;
  provider: LLMProvider;
  model_id: string;
  api_key?: string;
  base_url?: string;
  updated_at?: string;
}

export interface LLMModel {
  id: string;
  name: string;
  context?: string;
}

export interface LLMProviderInfo {
  id: LLMProvider;
  name: string;
  models: LLMModel[];
  requires_key: boolean;
  default_base_url?: string;
}
