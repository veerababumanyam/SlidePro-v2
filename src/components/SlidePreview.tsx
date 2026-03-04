import React, { useState, useEffect, useCallback } from 'react';
import { DeckData, SlideData, PresentationTemplate } from '../types';
import { Slide } from './Slide';
import { Download, FileText, LayoutGrid, Maximize2, Edit3, Lock, Unlock, Undo, Redo, Save, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { exportToPPTX, exportToPDF } from '../services/exportService';
import { TemplateSelector } from './TemplateSelector';
import { useKeyboardNavigation, useScrollIntoView } from '../hooks';
import { fadeIn, scaleIn } from '../animations';

interface SlidePreviewProps {
  deck: DeckData | null;
  onRefineSlide: (slide: SlideData, instruction: string) => void;
  onSelectTemplate: (template: PresentationTemplate) => void;
  onEditVisual?: (slideId: string) => void;
  onRegenerateVisual?: (slideId: string) => void;
  onAnimateVisual?: (slideId: string) => void;
  onUpdateSlide?: (slideId: string, updates: Partial<SlideData>) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  isSaving?: boolean;
  lastSaved?: Date | null;
}

export const SlidePreview: React.FC<SlidePreviewProps> = ({
  deck, onRefineSlide, onSelectTemplate, onEditVisual, onRegenerateVisual, onAnimateVisual, onUpdateSlide,
  onUndo, onRedo, canUndo, canRedo, isSaving, lastSaved
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'focus'>('focus');
  const [refineInput, setRefineInput] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const filmstripRef = React.useRef<HTMLDivElement>(null);

  // ── Composable keyboard navigation hook ──
  const getSlideKey = useCallback((s: SlideData) => s.id, []);
  const {
    activeIndex: activeSlideIndex,
    setActiveIndex: setActiveSlideIndex,
    setActiveId: setActiveSlideId,
    activeId: activeSlideId,
  } = useKeyboardNavigation({
    items: deck?.slides ?? [],
    getKey: getSlideKey,
    enabled: viewMode === 'focus' && !!deck,
  });

  // ── Composable scroll-into-view hook ──
  useScrollIntoView({
    containerRef: filmstripRef,
    activeSelector: activeSlideId ? `[data-slide-id="${activeSlideId}"]` : '',
    enabled: viewMode === 'focus' && !!activeSlideId,
  });

  if (!deck) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-transparent text-zinc-600 p-8 text-center overflow-y-auto relative">
        <div className="max-w-md flex flex-col items-center glass-panel p-8 rounded-2xl">
          <LayoutGrid className="w-16 h-16 mb-4 text-indigo-700/50" />
          <h2 className="text-xl font-semibold text-zinc-900 mb-2">No Presentation Yet</h2>
          <p className="text-zinc-700">Use the chat on the right to describe the presentation you want to build. The AI agents will research, outline, and draft it for you.</p>
        </div>
        <TemplateSelector onSelect={onSelectTemplate} />
      </div>
    );
  }

  const activeSlide = deck.slides[activeSlideIndex] || deck.slides[0];

  const handleExportPPTX = async () => {
    setIsExporting(true);
    try {
      await exportToPPTX(deck);
    } catch (error) {
      console.error('Export failed', error);
      alert('Failed to export PPTX');
    }
    setIsExporting(false);
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      await exportToPDF(deck, deck.settings.title || 'presentation');
    } catch (error) {
      console.error('Export failed', error);
      alert('Failed to export PDF');
    }
    setIsExporting(false);
  };

  const handleRefine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refineInput.trim() || !activeSlide) return;
    onRefineSlide(activeSlide, refineInput);
    setRefineInput('');
  };

  return (
    <div className="flex-1 flex flex-col bg-transparent overflow-hidden relative">
      {/* Hidden container for PDF export */}
      <div id="pdf-export-container" className="fixed top-0 left-0 w-[1920px] h-[1080px] -z-50 opacity-0 pointer-events-none overflow-y-auto">
        {deck.slides.map((slide, idx) => (
          <div key={slide.id} id={`pdf-slide-${idx}`} className="w-[1920px] h-[1080px] shrink-0">
            <Slide slide={slide} settings={deck.settings} index={idx} totalSlides={deck.slides.length} />
          </div>
        ))}
      </div>

      {/* Top Bar */}
      <div className="h-14 glass-panel border-b border-white/50 flex items-center justify-between px-4 shrink-0 z-20">
        <div className="flex items-center gap-4">
          <h1 className="font-semibold text-zinc-900 truncate max-w-[300px]">{deck.settings.title || 'Untitled Presentation'}</h1>

          {/* Save Status */}
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
            {isSaving ? (
              <>
                <Save className="w-3.5 h-3.5 animate-pulse text-indigo-500" />
                <span>Saving...</span>
              </>
            ) : lastSaved ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Saved {lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </>
            ) : null}
          </div>

          <div className="flex items-center gap-1 bg-white/30 p-1 rounded-lg border border-white/40 ml-2">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              className="p-1.5 rounded-md transition-colors text-zinc-600 hover:text-zinc-900 disabled:opacity-30 disabled:hover:text-zinc-600"
              title="Undo"
            >
              <Undo className="w-4 h-4" />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              className="p-1.5 rounded-md transition-colors text-zinc-600 hover:text-zinc-900 disabled:opacity-30 disabled:hover:text-zinc-600"
              title="Redo"
            >
              <Redo className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 bg-white/30 p-1 rounded-lg border border-white/40">
            <button
              onClick={() => setViewMode('focus')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'focus' ? 'bg-white shadow-sm text-indigo-700' : 'text-zinc-600 hover:text-zinc-900'}`}
              title="Focus View"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-white shadow-sm text-indigo-700' : 'text-zinc-600 hover:text-zinc-900'}`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportPPTX}
            disabled={isExporting}
            className="flex items-center gap-2 px-3 py-1.5 glass-button text-zinc-800 text-sm font-medium rounded-lg disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            PPTX
          </button>
          <button
            onClick={handleExportPDF}
            disabled={isExporting}
            className="flex items-center gap-2 px-3 py-1.5 glass-button text-zinc-800 text-sm font-medium rounded-lg disabled:opacity-50"
          >
            <FileText className="w-4 h-4" />
            PDF
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-8 flex justify-center">
        {viewMode === 'focus' ? (
          <div className="w-full max-w-5xl flex flex-col gap-6">
            {/* Main Active Slide */}
            <div className="w-full aspect-video bg-white rounded-xl shadow-2xl overflow-hidden border border-white/20 relative group">
              <AnimatePresence>
                <motion.div
                  key={activeSlide.id}
                  initial={fadeIn.initial}
                  animate={fadeIn.animate}
                  exit={fadeIn.exit}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                  className="absolute inset-0"
                >
                  <Slide
                    slide={activeSlide}
                    settings={deck.settings}
                    isActive={true}
                    onEditVisual={onEditVisual}
                    onRegenerateVisual={onRegenerateVisual}
                    onAnimateVisual={onAnimateVisual}
                    index={activeSlideIndex}
                    totalSlides={deck.slides.length}
                  />
                </motion.div>
              </AnimatePresence>

              {/* Slide Controls Overlay */}
              <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2 z-20">
                <button className="p-2 bg-white/90 backdrop-blur shadow-sm rounded-lg text-zinc-600 hover:text-indigo-600 transition-colors">
                  {activeSlide.isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Slide Refinement Tool */}
            <div className="glass-panel rounded-xl p-4 flex gap-4 items-center">
              <div className="w-10 h-10 rounded-full bg-white/60 flex items-center justify-center shrink-0 shadow-sm border border-white/60">
                <Edit3 className="w-5 h-5 text-indigo-700" />
              </div>
              <form onSubmit={handleRefine} className="flex-1 flex gap-2">
                <input
                  type="text"
                  value={refineInput}
                  onChange={(e) => setRefineInput(e.target.value)}
                  placeholder="Ask AI to refine this specific slide (e.g. 'Make it more concise', 'Add a diagram')..."
                  className="flex-1 glass-input rounded-lg px-4 py-2 text-sm text-zinc-900 placeholder:text-zinc-500"
                />
                <button
                  type="submit"
                  disabled={!refineInput.trim()}
                  className="px-4 py-2 glass-button-primary rounded-lg disabled:opacity-50"
                >
                  Refine
                </button>
              </form>
            </div>

            {/* Filmstrip */}
            <div className="mt-8">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <h3 className="text-sm font-semibold text-zinc-700 uppercase tracking-wider drop-shadow-sm">Slide Navigator</h3>
                  <span className="text-xs font-mono bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold shadow-sm border border-indigo-200">
                    {activeSlideIndex + 1} / {deck.slides.length}
                  </span>
                </div>
                <div className="text-[10px] font-medium text-zinc-500 bg-white/40 px-2 py-0.5 rounded border border-white/50 flex gap-2">
                  <span><kbd className="font-sans px-1 bg-white/60 rounded border border-zinc-300">←</kbd><kbd className="font-sans px-1 bg-white/60 rounded border border-zinc-300 ml-0.5">→</kbd> Navigate</span>
                  <span className="opacity-50">|</span>
                  <span><kbd className="font-sans px-1 bg-white/60 rounded border border-zinc-300">Home</kbd> / <kbd className="font-sans px-1 bg-white/60 rounded border border-zinc-300">End</kbd></span>
                </div>
              </div>
              <div
                ref={filmstripRef}
                className="flex gap-4 overflow-x-auto pb-4 snap-x scrollbar-hide"
              >
                {deck.slides.map((slide, idx) => {
                  const isCurrentActive = activeSlideId === slide.id || (!activeSlideId && idx === 0);
                  return (
                    <div
                      key={slide.id}
                      data-slide-id={slide.id}
                      className={`w-64 shrink-0 snap-start cursor-pointer group relative transition-all duration-300 ${isCurrentActive ? 'scale-105 z-10' : 'opacity-70 hover:opacity-100'}`}
                      onClick={() => setActiveSlideId(slide.id)}
                    >
                      <div className={`absolute -left-3 top-2 text-xs font-mono font-medium drop-shadow-sm transition-colors ${isCurrentActive ? 'text-indigo-600 scale-125' : 'text-zinc-600'}`}>
                        {idx + 1}
                      </div>
                      <div
                        className={`w-full aspect-video rounded-lg overflow-hidden border-2 transition-all shadow-md ${isCurrentActive ? 'border-indigo-600 ring-4 ring-indigo-500/20 shadow-indigo-200' : 'border-white/50'}`}
                      >
                        <div className="w-[400%] h-[400%] origin-top-left scale-25 pointer-events-none">
                          <Slide slide={slide} settings={deck.settings} index={idx} totalSlides={deck.slides.length} />
                        </div>
                      </div>
                      <div className={`mt-2 text-xs font-semibold truncate transition-colors drop-shadow-sm ${isCurrentActive ? 'text-indigo-700' : 'text-zinc-700 group-hover:text-indigo-700'}`}>
                        {slide.title}
                      </div>
                      {isCurrentActive && (
                        <motion.div
                          layoutId="active-indicator"
                          className="absolute -bottom-1 left-0 right-0 h-1 bg-indigo-600 rounded-full"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* Grid View */
          <div className="w-full max-w-7xl">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {deck.slides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="group cursor-pointer"
                  onClick={() => {
                    setActiveSlideId(slide.id);
                    setViewMode('focus');
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono text-zinc-600 font-medium drop-shadow-sm">Slide {idx + 1}</span>
                    <span className="text-xs px-2 py-0.5 bg-white/50 border border-white/60 text-zinc-800 rounded-full capitalize shadow-sm backdrop-blur-sm">{slide.layout}</span>
                  </div>
                  <div className="w-full aspect-video rounded-xl overflow-hidden border-2 border-white/50 shadow-md group-hover:border-indigo-500 group-hover:shadow-xl transition-all">
                    <div className="w-[400%] h-[400%] origin-top-left scale-25 pointer-events-none">
                      <Slide slide={slide} settings={deck.settings} index={idx} totalSlides={deck.slides.length} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
