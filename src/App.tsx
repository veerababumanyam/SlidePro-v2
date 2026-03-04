import React, { useState, useEffect, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { Chat } from './components/Chat';
import { SlidePreview } from './components/SlidePreview';
import { DeckData, DeckSettings, ChatMessage, AgentStage, SlideData, PresentationTemplate, LLMSettings } from './types';
import { AgentOrchestrator, editSlideVisual, animateVisual, regenerateVisual } from './services/geminiService';
import { updateDeck, fetchDeck, createDeck, fetchLLMSettings } from './services/api';
import { v4 as uuidv4 } from 'uuid';
import { Presentation, Key } from 'lucide-react';
import { useHistory, useAutoSave } from './hooks';

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export default function App() {
  const [hasKey, setHasKey] = useState<boolean>(true);
  const [llmSettings, setLlmSettings] = useState<LLMSettings | null>(null);

  useEffect(() => {
    if (window.aistudio) {
      window.aistudio.hasSelectedApiKey().then(setHasKey);
    }
    // Load LLM settings from backend
    fetchLLMSettings()
      .then(settings => {
        setLlmSettings(settings);
        setHasKey(true); // If backend responds, we have a configured provider
      })
      .catch(err => console.error('Failed to load LLM settings:', err));
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      setHasKey(true); // Assume success to mitigate race conditions
    }
  };

  const [settings, setSettings] = useState<DeckSettings>({
    title: '',
    audience: 'executive',
    useCase: 'pitch',
    style: 'minimal',
    tone: 'formal',
    density: 'medium',
    slideCount: 10,
    includeNotes: true,
    visualDensity: 'medium',
    imageSize: '1K',
    aspectRatio: '16:9',
    useSearch: true,
    useMaps: false,
  });

  // ── History (undo/redo) via composable hook ──
  const {
    current: deck,
    push: pushHistory,
    undo: handleUndo,
    redo: handleRedo,
    reset: resetHistory,
    setCurrent: setDeckDirect,
    canUndo,
    canRedo,
  } = useHistory<DeckData>();

  const updateDeckWithHistory = (newDeck: DeckData) => pushHistory(newDeck);

  // ── Auto-save via composable hook ──
  const { isSaving, lastSaved } = useAutoSave({
    saveFn: async () => {
      if (deck && deck.id) {
        await updateDeck(deck.id, deck.title, settings, deck.slides);
      }
      localStorage.setItem('autosave_settings', JSON.stringify(settings));
    },
    intervalMs: 60_000,
    enabled: true,
  });

  // Restore settings from localStorage on mount
  useEffect(() => {
    const savedSettings = localStorage.getItem('autosave_settings');
    if (savedSettings) {
      try {
        setSettings(JSON.parse(savedSettings));
      } catch (e) { }
    }
  }, []);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'assistant',
      content: 'Hello! I am your AI Presentation Agent. Describe the presentation you want to build, or paste an outline to get started.',
      timestamp: Date.now(),
    }
  ]);
  const [agentStage, setAgentStage] = useState<AgentStage>('idle');

  const orchestratorRef = useRef<AgentOrchestrator | null>(null);

  useEffect(() => {
    orchestratorRef.current = new AgentOrchestrator(
      setAgentStage,
      updateDeckWithHistory,
      (msg) => setMessages(prev => [...prev, { id: uuidv4(), role: 'system', content: msg, timestamp: Date.now() }]),
      llmSettings?.provider
    );
  }, [llmSettings?.provider]);
  const handleSendMessage = async (content: string, currentSettings: DeckSettings = settings, customData?: string) => {
    const newUserMsg: ChatMessage = { id: uuidv4(), role: 'user', content, timestamp: Date.now() };
    setMessages(prev => [...prev, newUserMsg]);

    if (!hasKey) {
      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'assistant',
        content: '⚠️ **API Key Required**: Please connect your Gemini API Key in the sidebar settings to generate presentations and use advanced features.',
        timestamp: Date.now(),
      }]);
      return;
    }

    if (!orchestratorRef.current) return;

    try {
      if (!deck) {
        // Generate new deck
        const newDeck = await orchestratorRef.current.generateDeck(content, currentSettings, customData);
        try {
          // Immediately save the new deck to the backend to get a real DB-backed record
          // The initial newDeck has a UUID but the backend might issue its own (or accept ours)
          // We'll pass our title and settings
          const savedDeck = await createDeck(newDeck.title, currentSettings, newDeck.slides);
          // Update local state with the saved deck which includes any backend-specific IDs/formatting
          resetHistory(savedDeck);
        } catch (dbError) {
          console.error("Failed to save new deck to backend:", dbError);
          // Fallback to local memory if backend fails
          resetHistory(newDeck);
        }
      } else {
        // Refine existing deck (simplified for now - just acknowledges)
        setMessages(prev => [...prev, {
          id: uuidv4(),
          role: 'assistant',
          content: "I've noted your feedback. In a full implementation, I would now apply these changes across the deck.",
          timestamp: Date.now()
        }]);
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'assistant',
        content: "Sorry, I encountered an error while processing your request.",
        timestamp: Date.now()
      }]);
    }
  };

  const handleSelectTemplate = (template: PresentationTemplate) => {
    const newSettings = { ...settings, ...template.settings };
    setSettings(newSettings);
    handleSendMessage(template.prompt, newSettings);
  };

  const handleRefineSlide = async (slide: SlideData, instruction: string) => {
    if (!orchestratorRef.current || !deck) return;

    setAgentStage('reviewing');
    setMessages(prev => [...prev, {
      id: uuidv4(),
      role: 'system',
      content: `Refining slide "${slide.title}"...`,
      timestamp: Date.now()
    }]);

    try {
      const refinedSlide = await orchestratorRef.current.refineSlide(slide, instruction);

      const newDeck = {
        ...deck,
        slides: deck.slides.map(s => s.id === slide.id ? refinedSlide : s)
      };
      updateDeckWithHistory(newDeck);

      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'system',
        content: `Slide "${slide.title}" updated successfully.`,
        timestamp: Date.now()
      }]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'system',
        content: "Failed to refine slide.",
        timestamp: Date.now()
      }]);
    } finally {
      setAgentStage('complete');
    }
  };

  const handleEditVisual = async (slideId: string) => {
    if (!hasKey) {
      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'assistant',
        content: '⚠️ **API Key Required**: Please connect your Gemini API Key in the sidebar settings to use advanced image editing.',
        timestamp: Date.now(),
      }]);
      return;
    }
    if (!deck) return;
    const slide = deck.slides.find(s => s.id === slideId);
    if (!slide || !slide.visual?.url) return;

    const instruction = prompt("How would you like to edit this image?");
    if (!instruction) return;

    setAgentStage('visualizing');
    setMessages(prev => [...prev, {
      id: uuidv4(),
      role: 'system',
      content: `Editing visual for slide "${slide.title}"...`,
      timestamp: Date.now()
    }]);

    try {
      const newUrl = await editSlideVisual(slide.visual.url, instruction);
      const newDeck = {
        ...deck,
        slides: deck.slides.map(s => s.id === slideId ? { ...s, visual: { ...s.visual!, url: newUrl } } : s)
      };
      updateDeckWithHistory(newDeck);
      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'system',
        content: `Visual updated successfully.`,
        timestamp: Date.now()
      }]);
    } catch (error) {
      console.error(error);
      alert("Failed to edit visual");
    } finally {
      setAgentStage('complete');
    }
  };

  const handleRegenerateVisual = async (slideId: string) => {
    if (!hasKey) {
      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'assistant',
        content: '⚠️ **API Key Required**: Please connect your Gemini API Key in the sidebar settings to use advanced image generation.',
        timestamp: Date.now(),
      }]);
      return;
    }
    if (!deck) return;
    const slide = deck.slides.find(s => s.id === slideId);
    if (!slide || !slide.visual) return;

    const instruction = prompt("Enter a new prompt to regenerate this visual:");
    if (!instruction) return;

    setAgentStage('visualizing');
    setMessages(prev => [...prev, {
      id: uuidv4(),
      role: 'system',
      content: `Regenerating visual for slide "${slide.title}"...`,
      timestamp: Date.now()
    }]);

    try {
      const newUrl = await regenerateVisual(instruction, settings.aspectRatio, settings.imageSize);
      const newDeck = {
        ...deck,
        slides: deck.slides.map(s => s.id === slideId ? { ...s, visual: { ...s.visual!, url: newUrl, videoUrl: undefined } } : s)
      };
      updateDeckWithHistory(newDeck);
      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'system',
        content: `Visual regenerated successfully.`,
        timestamp: Date.now()
      }]);
    } catch (error) {
      console.error(error);
      alert("Failed to regenerate visual");
    } finally {
      setAgentStage('complete');
    }
  };

  const handleAnimateVisual = async (slideId: string) => {
    if (!hasKey) {
      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'assistant',
        content: '⚠️ **API Key Required**: Please connect your Gemini API Key in the sidebar settings to use Veo Video Generation.',
        timestamp: Date.now(),
      }]);
      return;
    }
    if (!deck) return;
    const slide = deck.slides.find(s => s.id === slideId);
    if (!slide || !slide.visual?.url) return;

    setAgentStage('visualizing');
    setMessages(prev => [...prev, {
      id: uuidv4(),
      role: 'system',
      content: `Animating visual for slide "${slide.title}"...`,
      timestamp: Date.now()
    }]);

    try {
      const videoUrl = await animateVisual(slide.visual.url);
      const newDeck = {
        ...deck,
        slides: deck.slides.map(s => s.id === slideId ? { ...s, visual: { ...s.visual!, videoUrl } } : s)
      };
      updateDeckWithHistory(newDeck);
      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'system',
        content: `Visual animated successfully.`,
        timestamp: Date.now()
      }]);
    } catch (error) {
      console.error(error);
      alert("Failed to animate visual");
    } finally {
      setAgentStage('complete');
    }
  };

  const handleNewPresentation = () => {
    resetHistory();
    localStorage.removeItem('autosave_deck');
    localStorage.removeItem('autosave_settings');
    setMessages([{
      id: uuidv4(),
      role: 'assistant',
      content: 'Started a new presentation. Describe what you want to build, or select a template.',
      timestamp: Date.now(),
    }]);
  };

  const handleUpdateSlide = (slideId: string, updates: Partial<SlideData>) => {
    if (!deck) return;
    const newDeck: DeckData = {
      ...deck,
      slides: deck.slides.map(s => s.id === slideId ? { ...s, ...updates } : s)
    };
    updateDeckWithHistory(newDeck);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden font-sans text-zinc-900 bg-transparent">
      {/* Left Sidebar - Settings */}
      <Sidebar
        settings={settings}
        onChange={setSettings}
        onNew={handleNewPresentation}
        hasKey={hasKey}
        onSelectKey={handleSelectKey}
        onLLMSettingsChange={(newSettings) => {
          setLlmSettings(newSettings);
          setHasKey(true);
        }}
        onLoadDeck={async (id) => {
          try {
            const loadedDeck = await fetchDeck(id);
            resetHistory(loadedDeck);
            if (loadedDeck.settings) {
              setSettings(loadedDeck.settings);
            }
            setMessages([
              {
                id: uuidv4(),
                role: 'system',
                content: `Loaded presentation "${loadedDeck.title}"`,
                timestamp: Date.now()
              }
            ]);
          } catch (error) {
            console.error("Failed to load deck:", error);
            alert("Unable to load the presentation. Please try again.");
          }
        }}
      />

      {/* Center - Slide Preview */}
      <SlidePreview
        deck={deck}
        onRefineSlide={handleRefineSlide}
        onSelectTemplate={handleSelectTemplate}
        onEditVisual={handleEditVisual}
        onRegenerateVisual={handleRegenerateVisual}
        onAnimateVisual={handleAnimateVisual}
        onUpdateSlide={handleUpdateSlide}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={canUndo}
        canRedo={canRedo}
        isSaving={isSaving}
        lastSaved={lastSaved}
      />

      {/* Right - Chat Interface */}
      <Chat messages={messages} onSendMessage={(msg) => handleSendMessage(msg)} agentStage={agentStage} />
    </div>
  );
}
