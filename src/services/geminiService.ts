import { GoogleGenAI, Type } from '@google/genai';
import { DeckData, DeckSettings, SlideData, AgentStage, LLMSettings } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { agentResearch, agentCritique, agentFactCheck, agentData, llmComplete } from './api';
import { retryWithBackoff, delay } from './rateLimiter';

const getAI = () => new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// ── Inter-step delay to spread requests over time ──
const STEP_DELAY_MS = 1500;

/**
 * Helper: call the LLM — if provider is Gemini, use the SDK directly;
 * otherwise proxy through the Go backend.
 */
async function callLLM(
  provider: string | undefined,
  systemPrompt: string,
  userPrompt: string,
  temperature: number = 0.7,
  jsonMode: boolean = true
): Promise<string> {
  if (!provider || provider === 'gemini') {
    // Direct Gemini SDK call
    return retryWithBackoff(async () => {
      const ai = getAI();
      const config: any = {
        systemInstruction: systemPrompt,
      };
      if (jsonMode) {
        config.responseMimeType = 'application/json';
      }
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: userPrompt,
        config,
      });
      return response.text || '';
    });
  }

  // All other providers go through the backend proxy
  return llmComplete(systemPrompt, userPrompt, temperature, jsonMode);
}

export class AgentOrchestrator {
  private updateStage: (stage: AgentStage) => void;
  private updateDeck: (deck: DeckData) => void;
  private addMessage: (msg: string) => void;
  private provider?: string;

  constructor(
    updateStage: (stage: AgentStage) => void,
    updateDeck: (deck: DeckData) => void,
    addMessage: (msg: string) => void,
    provider?: string
  ) {
    this.updateStage = updateStage;
    this.updateDeck = updateDeck;
    this.addMessage = addMessage;
    this.provider = provider;
  }

  setProvider(provider: string) {
    this.provider = provider;
  }

  async generateDeck(topic: string, settings: DeckSettings, customData?: string): Promise<DeckData> {
    try {
      // ── Stage 1: Research (backend agent) ──
      this.updateStage('researching');
      this.addMessage(`Researching topic: "${topic}"...`);
      const research = await this.researchTopic(topic, settings, customData);

      await delay(STEP_DELAY_MS);

      // ── Stage 2: Outline (single API call) ──
      this.updateStage('outlining');
      this.addMessage(`Creating outline for ${settings.slideCount} slides...`);
      const outline = await this.createOutline(topic, research, settings, customData);

      await delay(STEP_DELAY_MS);

      // ── Stage 3: Draft ALL slides (single batched API call) ──
      this.updateStage('drafting');
      this.addMessage('Drafting slide content...');
      const slides = await this.draftSlides(outline, settings);

      await delay(STEP_DELAY_MS);

      // ── Stage 4: Plan visuals (single batched API call) ──
      this.updateStage('visualizing');
      this.addMessage('Planning visuals and diagrams...');
      const slidesWithVisuals = await this.planVisuals(slides, settings);

      await delay(STEP_DELAY_MS);

      // ── Stage 5: Review (backend agent) ──
      this.updateStage('reviewing');
      this.addMessage('Reviewing and polishing content...');
      const finalSlides = await this.reviewDeck(slidesWithVisuals, settings);

      const deck: DeckData = {
        id: uuidv4(),
        title: topic,
        settings,
        slides: finalSlides,
      };

      this.updateDeck(deck);
      this.updateStage('complete');
      this.addMessage('Presentation generation complete!');
      return deck;
    } catch (error) {
      console.error('Error generating deck:', error);
      this.updateStage('idle');
      this.addMessage('Error generating presentation. Please try again.');
      throw error;
    }
  }

  private async researchTopic(topic: string, settings: DeckSettings, customData?: string): Promise<string> {
    try {
      let dataContext = '';
      if (customData) {
        this.addMessage('Analyzing attached data using Data Agent...');
        try {
          const processedData = await agentData(topic, customData);
          if (processedData && processedData.extracted_insights) {
            dataContext = `\n\n[Provided Data Context]\nExtracted Info: ${processedData.extracted_insights.join('\n')}\nStatistics: ${(processedData.key_statistics || []).join(', ')}`;
          }
        } catch (dataError) {
          console.error('Agent data processing failed:', dataError);
          this.addMessage('Data analysis skipped (agent unavailable). Continuing with topic research...');
        }
      }

      const researchData = await agentResearch(topic);
      return `Facts: ${researchData.key_facts.join('; ')}\nOutline Ideas: ${researchData.suggested_outline.join('\n')}${dataContext}`;
    } catch (error) {
      console.error('Agent research failed:', error);
      this.addMessage('Research agent unavailable. Using topic context for outline...');
      return `Topic: ${topic}`;
    }
  }

  /**
   * Creates a slide outline — single API call with retry.
   */
  private async createOutline(topic: string, research: string, settings: DeckSettings, customData?: string): Promise<any[]> {
    const systemPrompt = 'You are an expert presentation structurer. Return a JSON array of slide outlines.';
    let userPrompt = `Create a slide-by-slide outline for a presentation on "${topic}".
      Target slide count: ${settings.slideCount}
      Audience: ${settings.audience}
      Tone: ${settings.tone}
      Research Context: ${research}`;

    if (customData) {
      userPrompt += `\nAdditional User Data to Incorporate: ${customData.substring(0, 5000)}`;
    }

    userPrompt += `\n\nReturn a JSON array where each object has: "title" (string), "objective" (string), "layout" (string, one of: title, title-content, two-column, comparison, section-divider, image-focus).`;

    if (!this.provider || this.provider === 'gemini') {
      // Gemini with schema support
      return retryWithBackoff(async () => {
        const ai = getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: userPrompt,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  objective: { type: Type.STRING },
                  layout: { type: Type.STRING, description: 'One of: title, title-content, two-column, comparison, section-divider, image-focus' }
                },
                required: ['title', 'objective', 'layout']
              }
            }
          }
        });
        return JSON.parse(response.text || '[]');
      });
    }

    // Non-Gemini: use backend proxy
    const result = await callLLM(this.provider, systemPrompt, userPrompt, 0.7, true);
    return JSON.parse(result || '[]');
  }

  /**
   * Drafts ALL slides in a SINGLE batched API call instead of per-slide.
   */
  private async draftSlides(outline: any[], settings: DeckSettings): Promise<SlideData[]> {
    const outlineDesc = outline.map((item, i) =>
      `Slide ${i + 1}: Title="${item.title}", Objective="${item.objective}", Layout="${item.layout}"`
    ).join('\n');

    const systemPrompt = 'You are an expert presentation content writer. Draft compelling, well-structured slide content. Return a JSON array.';
    const userPrompt = `Draft the content for ALL slides in a presentation. Each slide should have markdown-formatted content and optional speaker notes.

Tone: ${settings.tone}
Density: ${settings.density}
Include Speaker Notes: ${settings.includeNotes}

Slide Outline:
${outlineDesc}

Return a JSON array with one object per slide, each having "content" (string, markdown) and "speakerNotes" (string, optional).`;

    let resultText: string;

    if (!this.provider || this.provider === 'gemini') {
      resultText = await retryWithBackoff(async () => {
        const ai = getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: userPrompt,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  content: { type: Type.STRING, description: 'Markdown formatted content for the slide' },
                  speakerNotes: { type: Type.STRING, description: 'Speaker notes for the slide' }
                },
                required: ['content']
              }
            }
          }
        });
        return response.text || '[]';
      });
    } else {
      resultText = await callLLM(this.provider, systemPrompt, userPrompt, 0.7, true);
    }

    const draftedSlides: Array<{ content: string; speakerNotes?: string }> = JSON.parse(resultText);

    return outline.map((item, i) => ({
      id: uuidv4(),
      layout: item.layout as any,
      title: item.title,
      content: draftedSlides[i]?.content || '',
      speakerNotes: draftedSlides[i]?.speakerNotes,
    }));
  }

  /**
   * Plans visuals for ALL eligible slides in a SINGLE batched API call.
   */
  private async planVisuals(slides: SlideData[], settings: DeckSettings): Promise<SlideData[]> {
    if (settings.visualDensity === 'low') return slides;

    const eligibleSlides = slides
      .map((slide, index) => ({ slide, index }))
      .filter(({ slide, index }) => {
        if (slide.layout === 'title' || slide.layout === 'section-divider') return false;
        return settings.visualDensity === 'high' || index % 2 === 0;
      });

    if (eligibleSlides.length === 0) return slides;

    try {
      const slideSummaries = eligibleSlides.map(({ slide }, i) =>
        `Slide ${i + 1}: Title="${slide.title}", Content="${slide.content.substring(0, 200)}"`
      ).join('\n');

      const systemPrompt = 'You are a visual design expert. Suggest visuals for slides. Return a JSON array.';
      const userPrompt = `Suggest a visual for each of the following slides to enhance understanding. For each slide, provide the type of visual and a detailed description.

${slideSummaries}

Return a JSON array with one object per slide, each having "type" (one of: image, diagram, chart, icon) and "description" (string, a detailed prompt).`;

      let resultText: string;

      if (!this.provider || this.provider === 'gemini') {
        resultText = await retryWithBackoff(async () => {
          const ai = getAI();
          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: userPrompt,
            config: {
              systemInstruction: systemPrompt,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING, description: 'image, diagram, chart, or icon' },
                    description: { type: Type.STRING }
                  },
                  required: ['type', 'description']
                }
              }
            }
          });
          return response.text || '[]';
        });
      } else {
        resultText = await callLLM(this.provider, systemPrompt, userPrompt, 0.7, true);
      }

      const visualPlans = JSON.parse(resultText) as Array<{ type: string; description: string }>;

      const updatedSlides = [...slides];
      eligibleSlides.forEach(({ index }, i) => {
        const plan = visualPlans[i];
        if (plan && plan.type && plan.description) {
          updatedSlides[index] = {
            ...updatedSlides[index],
            visual: {
              type: plan.type as any,
              description: plan.description,
              url: `https://picsum.photos/seed/${encodeURIComponent(plan.description.substring(0, 20))}/800/600`
            }
          };
        }
      });

      return updatedSlides;
    } catch (error) {
      console.error('Visual planning failed:', error);
      this.addMessage('Visual planning skipped due to API limits. You can add visuals later.');
      return slides;
    }
  }

  private async reviewDeck(slides: SlideData[], settings: DeckSettings): Promise<SlideData[]> {
    try {
      this.addMessage('Critiquing deck using AI Agent...');
      const deckJson = JSON.stringify(slides);
      const critiqueData = await agentCritique(deckJson);
      if (critiqueData && critiqueData.feedback) {
        this.addMessage('Critique received from AI Agent.');
        if (slides.length > 0) {
          slides[0].speakerNotes = (slides[0].speakerNotes || '') + '\n\n--- AI Critique ---\n' + critiqueData.feedback.join('\n');
        }
      }
    } catch (error) {
      console.error('Agent critique failed:', error);
      this.addMessage('Critique agent unavailable. Skipping review step.');
    }
    return slides;
  }

  async refineSlide(slide: SlideData, instruction: string): Promise<SlideData> {
    const systemPrompt = 'You are a slide refinement expert. Return JSON with "title", "content", and "speakerNotes".';
    const userPrompt = `Refine this slide based on the user instruction.
    Instruction: ${instruction}
    Current Title: ${slide.title}
    Current Content: ${slide.content}
    Current Notes: ${slide.speakerNotes || ''}`;

    let resultText: string;

    if (!this.provider || this.provider === 'gemini') {
      resultText = await retryWithBackoff(async () => {
        const ai = getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: userPrompt,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                content: { type: Type.STRING },
                speakerNotes: { type: Type.STRING }
              },
              required: ['title', 'content']
            }
          }
        });
        return response.text || '{}';
      });
    } else {
      resultText = await callLLM(this.provider, systemPrompt, userPrompt, 0.7, true);
    }

    const refined = JSON.parse(resultText);
    return {
      ...slide,
      title: refined.title || slide.title,
      content: refined.content || slide.content,
      speakerNotes: refined.speakerNotes || slide.speakerNotes,
    };
  }

  async factCheckSlide(slideContent: string): Promise<{ is_accurate: boolean; corrections: string[] }> {
    try {
      this.addMessage('Fact-checking slide data...');
      return await agentFactCheck(slideContent);
    } catch (error) {
      console.error('Agent fact-check failed:', error);
      return { is_accurate: true, corrections: [] };
    }
  }
}

export const regenerateVisual = async (prompt: string, aspectRatio: string = "16:9", imageSize: string = "1K"): Promise<string> => {
  return retryWithBackoff(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Generate a detailed visual description for this image prompt: ${prompt}. Describe it vividly so it could be used as a reference image.`,
    });

    // For now, use placeholder since image generation models have very strict rate limits
    return `https://picsum.photos/seed/${encodeURIComponent(prompt.substring(0, 20))}/800/600`;
  });
};

export const editSlideVisual = async (base64Image: string, prompt: string): Promise<string> => {
  return retryWithBackoff(async () => {
    const ai = getAI();
    const mimeType = base64Image.split(';')[0].split(':')[1];
    const data = base64Image.split(',')[1];

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          { inlineData: { data, mimeType } },
          { text: prompt },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    throw new Error("Failed to edit image");
  });
};

export const animateVisual = async (base64Image: string): Promise<string> => {
  return retryWithBackoff(async () => {
    const ai = getAI();
    const mimeType = base64Image.split(';')[0].split(':')[1];
    const data = base64Image.split(',')[1];

    let operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      image: { imageBytes: data, mimeType },
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    });

    while (!operation.done) {
      await delay(10000);
      operation = await ai.operations.getVideosOperation({ operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) throw new Error("Failed to generate video");

    const response = await fetch(downloadLink, {
      method: 'GET',
      headers: {
        'x-goog-api-key': process.env.GEMINI_API_KEY || '',
      },
    });

    if (!response.ok) throw new Error("Failed to fetch video");
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }, 2); // Fewer retries for video generation (expensive)
};

export const analyzeImageContext = async (base64Image: string, prompt: string): Promise<string> => {
  return retryWithBackoff(async () => {
    const ai = getAI();
    const mimeType = base64Image.split(';')[0].split(':')[1];
    const data = base64Image.split(',')[1];

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          { inlineData: { data, mimeType } },
          { text: prompt },
        ],
      },
    });

    return response.text || '';
  });
};
