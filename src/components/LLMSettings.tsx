import React, { useState, useEffect } from 'react';
import { LLMSettings as LLMSettingsType, LLMProviderInfo, LLMProvider } from '../types';
import { fetchLLMSettings, updateLLMSettings, fetchLLMProviders } from '../services/api';
import { Cpu, Eye, EyeOff, CheckCircle, AlertCircle, Loader2, Server, Globe, Zap } from 'lucide-react';

// Provider icons/colors for the card UI
const providerMeta: Record<string, { emoji: string; gradient: string; description: string }> = {
    gemini: { emoji: '✨', gradient: 'from-blue-500/20 to-indigo-500/20', description: 'Google\'s multimodal AI' },
    zai: { emoji: '🇨🇳', gradient: 'from-emerald-500/20 to-teal-500/20', description: 'ZhipuAI GLM models' },
    openrouter: { emoji: '🔀', gradient: 'from-purple-500/20 to-pink-500/20', description: 'Multi-provider router' },
    anthropic: { emoji: '🧠', gradient: 'from-amber-500/20 to-orange-500/20', description: 'Claude AI assistant' },
    chatgpt: { emoji: '💬', gradient: 'from-green-500/20 to-emerald-500/20', description: 'OpenAI GPT models' },
    ollama: { emoji: '🦙', gradient: 'from-cyan-500/20 to-blue-500/20', description: 'Local open-source models' },
    llmstudio: { emoji: '🖥️', gradient: 'from-rose-500/20 to-red-500/20', description: 'LM Studio local server' },
};

interface Props {
    onSettingsChange?: (settings: LLMSettingsType) => void;
}

export const LLMSettingsPanel: React.FC<Props> = ({ onSettingsChange }) => {
    const [settings, setSettings] = useState<LLMSettingsType | null>(null);
    const [providers, setProviders] = useState<LLMProviderInfo[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showKey, setShowKey] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [newApiKey, setNewApiKey] = useState('');
    const [newBaseUrl, setNewBaseUrl] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        setError(null);
        try {
            const [settingsData, providersData] = await Promise.all([
                fetchLLMSettings(),
                fetchLLMProviders(),
            ]);
            setSettings(settingsData);
            setProviders(providersData);
            setNewBaseUrl(settingsData.base_url || '');
        } catch (err) {
            console.error('Failed to load LLM settings:', err);
            setError('Failed to load settings. Is the backend running?');
        } finally {
            setLoading(false);
        }
    };

    const handleProviderSelect = async (providerId: LLMProvider) => {
        if (!settings) return;

        const provider = providers.find(p => p.id === providerId);
        if (!provider) return;

        const defaultModel = provider.models[0]?.id || '';
        const updated: LLMSettingsType = {
            ...settings,
            provider: providerId,
            model_id: defaultModel,
            base_url: provider.default_base_url || '',
        };

        setSettings(updated);
        setNewApiKey('');
        setNewBaseUrl(provider.default_base_url || '');
        await saveSettings(updated);
    };

    const handleModelSelect = async (modelId: string) => {
        if (!settings) return;
        const updated = { ...settings, model_id: modelId };
        setSettings(updated);
        await saveSettings(updated);
    };

    const saveSettings = async (settingsToSave: LLMSettingsType) => {
        setSaving(true);
        setError(null);
        setSuccess(false);
        try {
            const payload: any = {
                provider: settingsToSave.provider,
                model_id: settingsToSave.model_id,
                base_url: settingsToSave.base_url || newBaseUrl,
            };
            if (newApiKey && !newApiKey.startsWith('•')) {
                payload.api_key = newApiKey;
            }
            const result = await updateLLMSettings(payload);
            setSettings(result);
            setSuccess(true);
            onSettingsChange?.(result);
            setTimeout(() => setSuccess(false), 2000);
        } catch (err) {
            console.error('Failed to save LLM settings:', err);
            setError('Failed to save settings');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveApiKey = () => {
        if (!settings) return;
        saveSettings({ ...settings, base_url: newBaseUrl });
    };

    const selectedProvider = providers.find(p => p.id === settings?.provider);

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                <span className="ml-2 text-sm text-zinc-500">Loading providers...</span>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-indigo-600" />
                <span className="text-sm font-semibold text-zinc-800">AI Provider</span>
                {settings && (
                    <span className="ml-auto flex items-center gap-1 text-xs text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        {providers.find(p => p.id === settings.provider)?.name || settings.provider}
                    </span>
                )}
            </div>

            {/* Status messages */}
            {error && (
                <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50/80 p-2 rounded-lg">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    {error}
                </div>
            )}
            {success && (
                <div className="flex items-center gap-2 text-xs text-emerald-600 bg-emerald-50/80 p-2 rounded-lg">
                    <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    Settings saved successfully
                </div>
            )}

            {/* Provider Cards */}
            <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-600">Select Provider</label>
                <div className="grid grid-cols-2 gap-2">
                    {providers.map(provider => {
                        const meta = providerMeta[provider.id] || { emoji: '🤖', gradient: 'from-gray-500/20 to-gray-600/20', description: '' };
                        const isSelected = settings?.provider === provider.id;
                        return (
                            <button
                                key={provider.id}
                                onClick={() => handleProviderSelect(provider.id)}
                                className={`relative p-2.5 rounded-lg border text-left transition-all duration-200 group ${isSelected
                                        ? 'border-indigo-400 bg-gradient-to-br ' + meta.gradient + ' shadow-sm ring-1 ring-indigo-300/50'
                                        : 'border-white/50 bg-white/30 hover:bg-white/50 hover:border-white/70'
                                    }`}
                            >
                                <div className="flex items-center gap-2">
                                    <span className="text-lg">{meta.emoji}</span>
                                    <div className="min-w-0">
                                        <div className="text-xs font-semibold text-zinc-800 truncate">{provider.name}</div>
                                        <div className="text-[10px] text-zinc-500 truncate">{meta.description}</div>
                                    </div>
                                </div>
                                {isSelected && (
                                    <div className="absolute top-1 right-1">
                                        <CheckCircle className="w-3.5 h-3.5 text-indigo-600" />
                                    </div>
                                )}
                                {!provider.requires_key && (
                                    <div className="mt-1.5 flex items-center gap-1 text-[9px] text-cyan-600">
                                        <Server className="w-2.5 h-2.5" />
                                        Local
                                    </div>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Model Selection */}
            {selectedProvider && (
                <div className="space-y-2">
                    <label className="block text-xs font-medium text-zinc-600">Model</label>
                    <select
                        value={settings?.model_id || ''}
                        onChange={(e) => handleModelSelect(e.target.value)}
                        className="w-full text-sm p-2 rounded-md glass-input text-zinc-900"
                    >
                        {selectedProvider.models.map(model => (
                            <option key={model.id} value={model.id}>
                                {model.name} {model.context ? `(${model.context})` : ''}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {/* API Key Input (for cloud providers) */}
            {selectedProvider?.requires_key && (
                <div className="space-y-2">
                    <label className="block text-xs font-medium text-zinc-600">
                        API Key
                        {settings?.api_key && (
                            <span className="ml-2 text-emerald-600">({settings.api_key})</span>
                        )}
                    </label>
                    <div className="relative">
                        <input
                            type={showKey ? 'text' : 'password'}
                            value={newApiKey}
                            onChange={(e) => setNewApiKey(e.target.value)}
                            placeholder="Enter new API key..."
                            className="w-full text-sm p-2 pr-10 rounded-md glass-input text-zinc-900"
                        />
                        <button
                            onClick={() => setShowKey(!showKey)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                        >
                            {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                </div>
            )}

            {/* Base URL (for local providers or custom endpoints) */}
            {(settings?.provider === 'ollama' || settings?.provider === 'llmstudio' || settings?.provider === 'openrouter') && (
                <div className="space-y-2">
                    <label className="block text-xs font-medium text-zinc-600">
                        <Globe className="w-3 h-3 inline mr-1" />
                        Base URL
                    </label>
                    <input
                        type="text"
                        value={newBaseUrl}
                        onChange={(e) => setNewBaseUrl(e.target.value)}
                        placeholder={selectedProvider?.default_base_url || 'http://localhost:11434'}
                        className="w-full text-sm p-2 rounded-md glass-input text-zinc-900"
                    />
                </div>
            )}

            {/* Save Button */}
            {(newApiKey || newBaseUrl !== (settings?.base_url || '')) && (
                <button
                    onClick={handleSaveApiKey}
                    disabled={saving}
                    className="w-full py-2 px-3 text-sm font-medium rounded-md transition-all flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white shadow-md disabled:opacity-50"
                >
                    {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                        <Zap className="w-4 h-4" />
                    )}
                    {saving ? 'Saving...' : 'Save Configuration'}
                </button>
            )}

            {/* Provider Info */}
            {selectedProvider && (
                <div className="text-[10px] text-zinc-400 border-t border-white/30 pt-3 space-y-1">
                    <div className="flex justify-between">
                        <span>Provider</span>
                        <span className="text-zinc-600">{selectedProvider.name}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Available Models</span>
                        <span className="text-zinc-600">{selectedProvider.models.length}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Auth Required</span>
                        <span className="text-zinc-600">{selectedProvider.requires_key ? 'Yes' : 'No (local)'}</span>
                    </div>
                </div>
            )}
        </div>
    );
};
