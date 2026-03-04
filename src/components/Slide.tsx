import React, { useState, useEffect } from 'react';
import { SlideData, DeckSettings } from '../types';
import Markdown from 'react-markdown';
import { motion } from 'motion/react';
import { useSlideAnimation } from '../animations';
import { Edit3, Film, RefreshCw, Loader2 } from 'lucide-react';

interface SlideProps {
  slide: SlideData;
  settings: DeckSettings;
  isActive?: boolean;
  onClick?: () => void;
  scale?: number;
  onEditVisual?: (slideId: string) => void;
  onRegenerateVisual?: (slideId: string) => void;
  onAnimateVisual?: (slideId: string) => void;
  onUpdateSlide?: (slideId: string, updates: Partial<SlideData>) => void;
  index?: number;
  totalSlides?: number;
}

const MediaRenderer = ({ visual, imgClassName }: { visual: any, imgClassName: string }) => {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
  }, [visual.url, visual.videoUrl]);

  return (
    <>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-100/50 backdrop-blur-sm animate-pulse">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin opacity-50" />
        </div>
      )}
      {visual.videoUrl ? (
        <video
          key={visual.videoUrl}
          src={visual.videoUrl}
          autoPlay
          loop
          muted
          className={`w-full h-full transition-opacity duration-500 ${isLoading ? 'opacity-0' : 'opacity-100'} ${imgClassName}`}
          onLoadedData={() => setIsLoading(false)}
        />
      ) : (
        <img
          src={visual.url}
          alt={visual.description}
          className={`w-full h-full transition-opacity duration-500 ${isLoading ? 'opacity-0' : 'opacity-100'} ${imgClassName}`}
          referrerPolicy="no-referrer"
          onLoad={() => setIsLoading(false)}
        />
      )}
    </>
  );
};

const EditableTitle = ({
  as: Tag = "h2",
  title,
  isActive,
  onUpdate,
  className,
  ...props
}: any) => {
  const Component = motion[Tag as keyof typeof motion] as any;
  return (
    <Component
      contentEditable={isActive}
      suppressContentEditableWarning
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const newTitle = e.currentTarget.textContent || '';
        if (newTitle !== title) {
          onUpdate(newTitle);
        }
      }}
      onClick={(e: React.MouseEvent) => {
        if (isActive) {
          e.stopPropagation();
        }
      }}
      className={`${className} ${isActive ? 'outline-none focus:ring-2 focus:ring-indigo-500/50 rounded-lg transition-all cursor-text hover:bg-black/5 px-2 -mx-2' : ''}`}
      title={isActive ? "Click to edit title" : ""}
      {...props}
    >
      {title}
    </Component>
  );
};

const EditableContent = ({
  content,
  isActive,
  onUpdate,
  className,
  ...props
}: any) => {
  return (
    <motion.div
      contentEditable={isActive}
      suppressContentEditableWarning
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const newContent = e.currentTarget.innerText || '';
        if (newContent !== content) {
          onUpdate(newContent);
        }
      }}
      onClick={(e: React.MouseEvent) => {
        if (isActive) {
          e.stopPropagation();
        }
      }}
      className={`${className} prose prose-xl max-w-none ${isActive ? 'outline-none focus:ring-2 focus:ring-indigo-500/50 rounded-xl transition-all cursor-text hover:bg-black/5 px-2 -mx-2 ring-1 ring-transparent hover:ring-black/10' : ''}`}
      title={isActive ? "Click to edit" : ""}
      {...props}
    >
      <Markdown>{content}</Markdown>
    </motion.div>
  );
};

export const Slide: React.FC<SlideProps> = ({
  slide, settings, isActive, onClick, scale = 1,
  onEditVisual, onRegenerateVisual, onAnimateVisual, onUpdateSlide,
  index, totalSlides
}) => {
  // ── Use the animation system hook — auto-selects presets per layout ──
  const { containerProps, itemProps, visualProps, titleProps } = useSlideAnimation(slide.layout);

  const renderVisual = (className: string, imgClassName: string = "object-cover") => {
    if (!slide.visual) return null;

    return (
      <div className={`relative group ${className}`}>
        {slide.visual.videoUrl || slide.visual.url ? (
          <MediaRenderer visual={slide.visual} imgClassName={imgClassName} />
        ) : (
          <div className="w-full h-full bg-black/10 flex items-center justify-center text-center p-8 opacity-50">
            <div>
              <p className="font-medium">{slide.visual.type || 'Visual Placeholder'}</p>
              <p className="text-sm mt-2">{slide.visual.description}</p>
            </div>
          </div>
        )}

        {isActive && slide.visual.url && !slide.visual.videoUrl && (
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <button
              onClick={(e) => { e.stopPropagation(); onEditVisual?.(slide.id); }}
              className="p-2 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-lg text-white transition-colors"
              title="Edit Image with AI"
            >
              <Edit3 className="w-5 h-5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onRegenerateVisual?.(slide.id); }}
              className="p-2 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-lg text-white transition-colors"
              title="Regenerate Image"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onAnimateVisual?.(slide.id); }}
              className="p-2 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-lg text-white transition-colors"
              title="Animate with Veo"
            >
              <Film className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const getStyleClasses = () => {
    switch (settings.style) {
      case 'minimal': return 'bg-white text-zinc-900 font-sans';
      case 'corporate': return 'bg-slate-50 text-slate-900 font-sans border-t-8 border-blue-800';
      case 'playful': return 'bg-amber-50 text-amber-900 font-sans rounded-3xl border-4 border-amber-200';
      case 'bold': return 'bg-zinc-900 text-white font-sans';
      case 'data-heavy': return 'bg-zinc-50 text-zinc-800 font-mono text-sm';
      default: return 'bg-white text-zinc-900 font-sans';
    }
  };

  const getLayoutContent = () => {
    switch (slide.layout) {
      case 'title':
        return (
          <motion.div
            {...containerProps}
            className="flex flex-col items-center justify-center h-full text-center p-12"
          >
            {slide.visual && (
              <motion.div
                {...visualProps}
                className="mb-8 w-64 h-64 rounded-2xl overflow-hidden shadow-lg shrink-0"
              >
                {renderVisual("w-full h-full")}
              </motion.div>
            )}
            <EditableTitle
              as="h1"
              {...titleProps}
              className="text-6xl font-bold mb-6 tracking-tight w-full"
              title={slide.title}
              isActive={isActive}
              onUpdate={(title: string) => onUpdateSlide?.(slide.id, { title })}
            />
            <EditableContent
              {...itemProps}
              className="opacity-80 max-w-3xl"
              content={slide.content}
              isActive={isActive}
              onUpdate={(content: string) => onUpdateSlide?.(slide.id, { content })}
            />
          </motion.div>
        );
      case 'section-divider':
        return (
          <motion.div
            {...containerProps}
            className="flex flex-col justify-center h-full p-16 bg-black/5"
          >
            <EditableTitle
              as="h2"
              {...titleProps}
              className="text-4xl font-bold border-l-8 border-current pl-6 w-full"
              title={slide.title}
              isActive={isActive}
              onUpdate={(title: string) => onUpdateSlide?.(slide.id, { title })}
            />
          </motion.div>
        );
      case 'two-column':
        return (
          <motion.div
            {...containerProps}
            className="flex flex-col h-full p-12"
          >
            <EditableTitle
              as="h2"
              {...titleProps}
              className="text-5xl font-bold mb-8 shrink-0 w-full"
              title={slide.title}
              isActive={isActive}
              onUpdate={(title: string) => onUpdateSlide?.(slide.id, { title })}
            />
            <div className="flex gap-12 h-full min-h-0 items-center">
              <EditableContent
                {...itemProps}
                className="flex-1 overflow-y-auto pr-4"
                content={slide.content}
                isActive={isActive}
                onUpdate={(content: string) => onUpdateSlide?.(slide.id, { content })}
              />
              <motion.div
                {...visualProps}
                className="flex-1 h-full flex items-center justify-center bg-black/5 rounded-2xl overflow-hidden shadow-inner"
              >
                {renderVisual("w-full h-full", "object-cover")}
              </motion.div>
            </div>
          </motion.div>
        );
      case 'image-focus':
        return (
          <motion.div
            {...containerProps}
            className="flex flex-col h-full relative"
          >
            <motion.div
              {...visualProps}
              className="absolute inset-0 w-full h-full"
            >
              {renderVisual("w-full h-full")}
            </motion.div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/20 pointer-events-none" />
            <motion.div
              {...itemProps}
              className="relative z-10 flex flex-col items-center justify-center h-full text-center p-16 text-white pointer-events-none"
            >
              <EditableTitle
                as="h2"
                className="text-6xl font-bold mb-6 drop-shadow-2xl w-full"
                title={slide.title}
                isActive={isActive}
                onUpdate={(title: string) => onUpdateSlide?.(slide.id, { title })}
              />
              <EditableContent
                className="prose-invert prose-2xl max-w-4xl drop-shadow-xl"
                content={slide.content}
                isActive={isActive}
                onUpdate={(content: string) => onUpdateSlide?.(slide.id, { content })}
              />
            </motion.div>
          </motion.div>
        );
      default: // title-content
        return (
          <motion.div
            {...containerProps}
            className="flex flex-col h-full p-12"
          >
            <EditableTitle
              as="h2"
              {...titleProps}
              className="text-5xl font-bold mb-6 shrink-0 w-full"
              title={slide.title}
              isActive={isActive}
              onUpdate={(title: string) => onUpdateSlide?.(slide.id, { title })}
            />
            <div className="flex flex-col h-full min-h-0 gap-6">
              <EditableContent
                {...itemProps}
                className="shrink-0"
                content={slide.content}
                isActive={isActive}
                onUpdate={(content: string) => onUpdateSlide?.(slide.id, { content })}
              />
              {slide.visual && (
                <motion.div
                  {...visualProps}
                  className="flex-1 w-full rounded-2xl overflow-hidden shadow-md min-h-[200px]"
                >
                  {renderVisual("w-full h-full")}
                </motion.div>
              )}
            </div>
          </motion.div>
        );
    }
  };

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden shadow-sm transition-all duration-200 ${getStyleClasses()} ${isActive ? 'ring-4 ring-indigo-500 shadow-xl scale-[1.02] z-10' : 'hover:shadow-md cursor-pointer'}`}
      onClick={onClick}
      style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}
    >
      {getLayoutContent()}

      {index !== undefined && totalSlides !== undefined && (
        <div className="absolute bottom-4 right-6 text-sm font-mono opacity-50 pointer-events-none z-20">
          {index + 1} / {totalSlides}
        </div>
      )}

      {settings.includeNotes && slide.speakerNotes && isActive && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="absolute bottom-0 left-0 right-0 bg-yellow-100 text-yellow-900 p-4 text-sm border-t border-yellow-200 max-h-32 overflow-y-auto"
        >
          <strong>Notes:</strong> {slide.speakerNotes}
        </motion.div>
      )}
    </div>
  );
};
