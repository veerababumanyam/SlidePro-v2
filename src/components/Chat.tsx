import React, { useState, useCallback } from 'react';
import { ChatMessage, AgentStage } from '../types';
import { Send, Bot, User, Loader2, ImagePlus, Mic, FileSpreadsheet } from 'lucide-react';
import Markdown from 'react-markdown';
import { analyzeImageContext } from '../services/geminiService';
import { v4 as uuidv4 } from 'uuid';
import { useScrollToBottom, useFileUpload } from '../hooks';

interface ChatProps {
  messages: ChatMessage[];
  onSendMessage: (msg: string, customData?: string) => void;
  agentStage: AgentStage;
}

export const Chat: React.FC<ChatProps> = ({ messages, onSendMessage, agentStage }) => {
  const [input, setInput] = useState('');

  // ── Composable hooks ──
  const messagesEndRef = useScrollToBottom([messages, agentStage]);

  const imageUpload = useFileUpload({
    mode: 'dataURL',
    accept: 'image/*',
    onFileReady: useCallback(async (base64: string) => {
      try {
        const analysis = await analyzeImageContext(base64, "Analyze this image and describe how it could be used in a presentation. Extract any key text or themes.");
        onSendMessage(`I uploaded an image. Here is the analysis: ${analysis}`);
      } catch (error) {
        console.error("Failed to analyze image", error);
        alert("Failed to analyze image");
      }
    }, [onSendMessage]),
  });

  const csvUpload = useFileUpload({
    mode: 'text',
    accept: '.csv',
    onFileReady: useCallback(async (text: string, file: File) => {
      try {
        onSendMessage(`[Attached Dataset: ${file.name}] Please incorporate this data.`, text);
      } catch (error) {
        console.error("Failed to process CSV", error);
        alert("Failed to process CSV data");
      }
    }, [onSendMessage]),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || agentStage !== 'idle' && agentStage !== 'complete') return;
    onSendMessage(input);
    setInput('');
  };

  const isWorking = agentStage !== 'idle' && agentStage !== 'complete' || imageUpload.isProcessing || csvUpload.isProcessing;

  return (
    <div className="flex flex-col h-full glass-panel border-l border-white/50 w-96 z-10">
      <div className="p-4 border-b border-white/40 bg-white/20 flex items-center justify-between">
        <h2 className="font-semibold text-zinc-900 flex items-center gap-2">
          <Bot className="w-5 h-5 text-indigo-700" />
          Agent Coworker
        </h2>
        {isWorking && (
          <span className="text-xs font-medium text-indigo-700 bg-white/50 px-2 py-1 rounded-full flex items-center gap-1 shadow-sm backdrop-blur-md">
            <Loader2 className="w-3 h-3 animate-spin" />
            {agentStage}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm backdrop-blur-md ${msg.role === 'user' ? 'bg-zinc-800/90 text-white' :
              msg.role === 'system' ? 'bg-amber-100/80 text-amber-700' : 'bg-indigo-100/80 text-indigo-700'
              }`}>
              {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2 shadow-sm backdrop-blur-md ${msg.role === 'user' ? 'bg-zinc-800/90 text-white rounded-tr-sm' :
              msg.role === 'system' ? 'bg-amber-50/80 text-amber-900 border border-amber-200/50 text-sm' :
                'bg-white/70 text-zinc-900 rounded-tl-sm border border-white/60'
              }`}>
              <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-zinc-800/90 prose-pre:text-zinc-100">
                <Markdown>{msg.content}</Markdown>
              </div>
            </div>
          </div>
        ))}
        {isWorking && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-indigo-100/80 text-indigo-700 flex items-center justify-center shrink-0 shadow-sm backdrop-blur-md">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-white/70 text-zinc-600 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2 shadow-sm backdrop-blur-md border border-white/60">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Agent is {agentStage}...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-white/40 bg-white/20">
        <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
          <input {...imageUpload.inputProps} ref={imageUpload.inputRef} />
          <input {...csvUpload.inputProps} ref={csvUpload.inputRef} />
          <button
            type="button"
            onClick={imageUpload.triggerUpload}
            disabled={isWorking}
            className="p-3 glass-button rounded-xl text-zinc-600 hover:text-indigo-700 disabled:opacity-50 transition-colors shrink-0"
            title="Upload Image for Context"
          >
            <ImagePlus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={csvUpload.triggerUpload}
            disabled={isWorking}
            className="p-3 glass-button rounded-xl text-zinc-600 hover:text-indigo-700 disabled:opacity-50 transition-colors shrink-0"
            title="Upload CSV Data"
          >
            <FileSpreadsheet className="w-5 h-5" />
          </button>

          <div className="relative flex-1">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isWorking ? "Agent is working..." : "Describe your presentation..."}
              disabled={isWorking}
              className="w-full pl-4 pr-12 py-3 glass-input rounded-xl text-zinc-900 placeholder:text-zinc-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || isWorking}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-indigo-700 hover:bg-white/50 rounded-lg disabled:opacity-50 disabled:hover:bg-transparent transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
        <p className="text-center text-xs text-zinc-600 font-medium mt-2">
          Tip: Try "Create a 10-slide pitch deck for a new AI startup"
        </p>
      </div>
    </div>
  );
};
