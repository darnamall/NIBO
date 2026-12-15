import { apiUrl } from '../lib/api';
import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Mic,
  MicOff,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { NiboViewport3D } from './NiboViewport3D';
import {
  LANGUAGE_OPTIONS,
  type ChatMessage,
  type MemoryCategory,
  type MemoryItem,
  type NiboEmotion,
  type ServerStatus,
  type UserProfile,
} from '../types/nibo';
import { getText, isRtl } from '../i18n/translations';
import { getIdTokenOrNull } from '../lib/firebase';
import { isAndroidApp, isNativeDeviceControlEnabled, openAccessibilitySettings, runNativeDeviceCommand } from '../lib/androidBridge';

interface ChatVoiceScreenProps {
  profile: UserProfile;
  messages: ChatMessage[];
  memories: MemoryItem[];
  serverStatus: ServerStatus | null;
  emotion: NiboEmotion;
  autoStartVoice?: boolean;
  onAutoVoiceHandled?: () => void;
  onSetEmotion: (e: NiboEmotion) => void;
  onSaveMessage: (role: 'user' | 'assistant', text: string, emotion: NiboEmotion) => Promise<void>;
  onClearMessages: () => Promise<void>;
  onApproveMemory: (label: string, value: string, category: MemoryCategory) => Promise<void>;
  onUpdateVoicePref: (muted: boolean) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function parseNativeDeviceCommand(raw: string): { command: string; label: string } | null {
  const text = raw.trim().toLowerCase().replace(/[؟?!.,،]/g, '').replace(/\s+/g, ' ');
  const aliases: Array<[RegExp, string, string]> = [
    [/^(افتح|شغل|شغّل|روح ل|امشي ل|اذهب الى|افتحلي)\s+(واتساب|whatsapp)$/, 'whatsapp', 'واتساب'],
    [/^(open|launch|start|ouvre|lance)\s+whatsapp$/, 'whatsapp', 'WhatsApp'],
    [/^(افتح|شغل|شغّل|روح ل|امشي ل)\s+(يوتيوب|youtube)$/, 'youtube', 'يوتيوب'],
    [/^(open|launch|start|ouvre|lance)\s+youtube$/, 'youtube', 'YouTube'],
    [/^(افتح|شغل|شغّل|روح ل)\s+(انستغرام|انستجرام|instagram)$/, 'instagram', 'إنستغرام'],
    [/^(open|launch)\s+instagram$/, 'instagram', 'Instagram'],
    [/^(افتح|شغل|شغّل|روح ل)\s+(فيسبوك|facebook)$/, 'facebook', 'فيسبوك'],
    [/^(open|launch)\s+facebook$/, 'facebook', 'Facebook'],
    [/^(افتح|شغل|شغّل)\s+(كروم|chrome)$/, 'chrome', 'Chrome'],
    [/^(open|launch)\s+chrome$/, 'chrome', 'Chrome'],
  ];
  for (const [pattern, app, label] of aliases) {
    if (pattern.test(text)) return { command: `open_app:${app}`, label: `فتح ${label}` };
  }
  if (/^(ارجع|رجوع|للخلف|عودة|back|go back|retour)$/.test(text)) return { command: 'back', label: 'الرجوع للخلف' };
  if (/^(الرئيسية|افتح الرئيسية|home|go home|accueil)$/.test(text)) return { command: 'home', label: 'الشاشة الرئيسية' };
  if (/^(انزل|انزل لتحت|اسكرول لتحت|مرر لتحت|scroll down|descends)$/.test(text)) return { command: 'scroll_down', label: 'التمرير للأسفل' };
  if (/^(اطلع|اطلع لفوق|اسكرول لفوق|مرر لفوق|scroll up|remonte)$/.test(text)) return { command: 'scroll_up', label: 'التمرير للأعلى' };
  const tap = text.match(/^(?:اضغط على|انقر على|اكبس على|tap|click|press|appuie sur)\s+(.{1,80})$/);
  if (tap?.[1]) return { command: `tap_text:${tap[1]}`, label: `الضغط على ${tap[1]}` };
  return null;
}

export function ChatVoiceScreen({
  profile,
  messages,
  memories,
  serverStatus,
  emotion,
  autoStartVoice = false,
  onAutoVoiceHandled,
  onSetEmotion,
  onSaveMessage,
  onClearMessages,
  onApproveMemory,
  onUpdateVoicePref,
}: ChatVoiceScreenProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingMemory, setPendingMemory] = useState<{ label: string; value: string; category: MemoryCategory } | null>(null);
  const [voiceUnavailable, setVoiceUnavailable] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>(serverStatus?.defaultModel || 'gemini-4-hydrogen');

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const langOpt = LANGUAGE_OPTIONS.find((l) => l.code === profile.language) || LANGUAGE_OPTIONS[0];
  const rtl = isRtl(profile.language);
  const t = (k: string) => getText(profile.language, k);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  useEffect(() => {
    if (autoStartVoice) {
      startListening();
      onAutoVoiceHandled?.();
    }
    return () => {
      stopAllVoice();
    };
  }, [autoStartVoice]);

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setSpeaking(false);
    onSetEmotion('happy');
  };

  const stopAllVoice = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
    stopSpeaking();
  };

  const speakText = async (text: string) => {
    if (!profile.voiceEnabled) return;
    stopSpeaking();
    setSpeaking(true);
    onSetEmotion('speaking');

    // Attempt server-side Gemini TTS only when configured; otherwise use device speechSynthesis
    if (serverStatus?.ttsConfigured) {
      try {
        const token = await getIdTokenOrNull();
        const res = await fetch(apiUrl('/api/tts'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            text: text.slice(0, 500),
            language: profile.language,
            voice: 'Puck',
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { audioBase64?: string };
          if (data.audioBase64) {
            const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
            audio.playbackRate = Math.max(0.7, Math.min(1.4, profile.voiceRate));
            audioRef.current = audio;
            audio.onended = () => {
              setSpeaking(false);
              onSetEmotion('happy');
            };
            audio.onerror = () => fallbackBrowserSpeak(text);
            await audio.play();
            return;
          }
        }
      } catch {
        // fall through to browser voice
      }
    }

    fallbackBrowserSpeak(text);
  };

  const fallbackBrowserSpeak = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeaking(false);
      onSetEmotion('happy');
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langOpt.speechLang;
    utter.rate = Math.max(0.6, Math.min(1.8, profile.voiceRate));
    utter.pitch = 1.08;
    const voices = window.speechSynthesis.getVoices();
    const match =
      voices.find((v) => v.name === profile.voiceId) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(profile.language === 'aeb' ? 'ar' : profile.language));
    if (match) utter.voice = match;
    utter.onend = () => {
      setSpeaking(false);
      onSetEmotion('happy');
    };
    utter.onerror = () => {
      setSpeaking(false);
      onSetEmotion('happy');
    };
    window.speechSynthesis.speak(utter);
  };

  const sendMessage = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || sending) return;
    setErrorMsg('');
    setInput('');
    setSending(true);
    stopSpeaking();
    onSetEmotion('thinking');

    try {
      await onSaveMessage('user', clean, 'happy');

      const deviceCommand = isAndroidApp() ? parseNativeDeviceCommand(clean) : null;
      if (deviceCommand) {
        if (!isNativeDeviceControlEnabled()) {
          setErrorMsg('لتنفيذ الأوامر على التطبيقات، فعّل خدمة NIBO للتحكم من إعدادات تسهيلات الاستخدام.');
          openAccessibilitySettings();
          onSetEmotion('curious');
          return;
        }
        const accepted = runNativeDeviceCommand(deviceCommand.command);
        const reply = accepted
          ? `حاضر! أرسلت أمر ${deviceCommand.label} إلى هاتفك. إذا لم ينفّذ، تأكد أن التطبيق أو العنصر ظاهر ومتاح.`
          : 'لم أتمكن من إرسال الأمر للهاتف. تحقق من تفعيل صلاحية التحكم.';
        await onSaveMessage('assistant', reply, accepted ? 'happy' : 'sad');
        onSetEmotion(accepted ? 'excited' : 'sad');
        if (profile.voiceEnabled) void speakText(reply);
        return;
      }
      const token = await getIdTokenOrNull();
      const res = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: clean,
          language: profile.language,
          personality: profile.personality,
          niboNickname: profile.niboNickname,
          userDisplayName: profile.displayName,
          model: selectedModel,
          memoryEnabled: profile.memoryEnabled,
          memories: profile.memoryEnabled
            ? memories.slice(0, 10).map((m) => ({ label: m.label, value: m.value }))
            : [],
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const payload = (await res.json()) as {
        reply?: string;
        emotion?: NiboEmotion;
        error?: string;
        suggestedMemory?: { label: string; value: string; category: MemoryCategory } | null;
      };

      if (!res.ok) {
        setErrorMsg(payload.error || 'Could not reach NIBO’s AI brain.');
        onSetEmotion('curious');
        return;
      }

      const replyText = payload.reply || 'Beep! Tell me more.';
      const nextEmotion = payload.emotion || 'happy';
      await onSaveMessage('assistant', replyText, nextEmotion);
      onSetEmotion(nextEmotion);
      if (payload.suggestedMemory && profile.memoryEnabled) {
        setPendingMemory(payload.suggestedMemory);
      }
      if (profile.voiceEnabled) {
        void speakText(replyText);
      }
    } catch {
      setErrorMsg('Network issue reaching the server. Please try again.');
      onSetEmotion('sad');
    } finally {
      setSending(false);
    }
  };

  const startListening = () => {
    setErrorMsg('');
    setVoiceUnavailable(false);
    stopSpeaking();

    const SpeechCtor =
      typeof window !== 'undefined'
        ? (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition
        : undefined;

    if (!SpeechCtor) {
      setVoiceUnavailable(true);
      return;
    }

    try {
      const rec = new SpeechCtor();
      rec.lang = langOpt.speechLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setListening(true);
      onSetEmotion('listening');

      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        setListening(false);
        if (transcript) {
          void sendMessage(transcript);
        } else {
          onSetEmotion('happy');
        }
      };
      rec.onerror = (ev) => {
        setListening(false);
        onSetEmotion('happy');
        if (ev.error === 'not-allowed') {
          setErrorMsg('Microphone permission was denied. Enable it in browser settings or type below.');
        } else if (ev.error !== 'aborted') {
          setErrorMsg('Voice input ended unexpectedly. You can try again or type.');
        }
      };
      rec.onend = () => {
        setListening(false);
      };
      rec.start();
    } catch {
      setListening(false);
      setVoiceUnavailable(true);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setListening(false);
    onSetEmotion('happy');
  };

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="w-full max-w-6xl mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-4.5rem)]"
    >
      {/* Left: Live 3D Companion Preview */}
      <div className="hidden lg:flex lg:col-span-5 flex-col rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex-1 min-h-0">
          <NiboViewport3D
            emotion={speaking ? 'speaking' : listening ? 'listening' : emotion}
            speaking={speaking}
            bodyColor={profile.equippedBodyColor}
            accentColor={profile.equippedAccentColor}
            hat={profile.equippedHat}
            glasses={profile.equippedGlasses}
            accessory={profile.equippedAccessory}
            outfit={profile.equippedOutfit}
            roomTheme={profile.activeRoom}
            roomLighting={profile.roomLighting}
            roomFurniture={profile.roomFurniture}
            compact
            cameraPreset="closeup"
          />
        </div>
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="font-semibold">{profile.niboNickname}</span>
          <span className="text-slate-500 dark:text-slate-400">
            {speaking ? t('emo_speaking') : listening ? t('emo_listening') : t(`emo_${emotion}`)} · {langOpt.native}
          </span>
        </div>
      </div>

      {/* Right: Conversation Thread & Voice Bar */}
      <div className="lg:col-span-7 flex flex-col rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden h-full">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-semibold leading-tight">{t('chat_title')}</h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {serverStatus?.geminiConfigured ? `${selectedModel} · ${langOpt.native}` : 'AI configuration required'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {serverStatus && serverStatus.availableModels.length > 1 && (
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                aria-label="AI model"
                className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                {serverStatus.availableModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => onUpdateVoicePref(!profile.voiceEnabled)}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[40px] min-h-[40px] flex items-center justify-center"
              aria-label={profile.voiceEnabled ? t('chat_mute') : t('chat_unmute')}
            >
              {profile.voiceEnabled ? <Volume2 className="w-4 h-4 text-[#0891B2]" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>
            <button
              type="button"
              onClick={() => void onClearMessages()}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 min-w-[40px] min-h-[40px] flex items-center justify-center"
              aria-label={t('chat_clear')}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unconfigured AI Honest Notice */}
        {serverStatus && !serverStatus.geminiConfigured && (
          <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{t('chat_ai_missing')}</span>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
              <p className="font-display text-lg font-semibold">{t('chat_empty_title')}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                {t('chat_empty_desc')}
              </p>
              <div className="flex flex-wrap justify-center gap-2 mt-5">
                {[
                  'Tell me a short funny joke',
                  'Help me plan my afternoon',
                  'أحكيلي حكاية صغيرة بالتونسي',
                  'Raconte-moi un fait fascinant',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs hover:border-[#06B6D4] transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-[#0891B2] text-white'
                        : 'bg-slate-100 dark:bg-slate-800/90 text-[#0B1220] dark:text-[#F1F5F9]'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                    {!isUser && (
                      <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px] opacity-70">
                        <span>{t(`emo_${msg.emotion}`)}</span>
                        <button
                          type="button"
                          onClick={() => void speakText(msg.text)}
                          className="hover:opacity-100 underline"
                        >
                          Listen
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          {sending && (
            <div className="flex justify-start">
              <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                {profile.niboNickname} is thinking...
              </div>
            </div>
          )}
          <div ref={listEndRef} />
        </div>

        {/* Memory Permission Prompt */}
        {pendingMemory && (
          <div className="mx-4 mb-2 p-3 rounded-2xl bg-[#06B6D4]/10 border border-[#06B6D4]/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2">
              <BookmarkPlus className="w-4 h-4 text-[#0891B2] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{t('chat_mem_prompt')}</p>
                <p className="text-slate-600 dark:text-slate-300">
                  {pendingMemory.label}: {pendingMemory.value}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onApproveMemory(pendingMemory.label, pendingMemory.value, pendingMemory.category);
                  setPendingMemory(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#0891B2] text-white font-medium"
              >
                {t('chat_mem_save')}
              </button>
              <button
                type="button"
                onClick={() => setPendingMemory(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600"
              >
                {t('chat_mem_dismiss')}
              </button>
            </div>
          </div>
        )}

        {/* Inline Error / Fallback Notice */}
        {(errorMsg || voiceUnavailable) && (
          <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
            {voiceUnavailable ? t('chat_voice_unavail') : errorMsg}
          </div>
        )}

        {/* Input & Voice Controls */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
        >
          {speaking ? (
            <button
              type="button"
              onClick={stopSpeaking}
              className="px-3.5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 min-h-[44px] shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              {t('chat_stop_voice')}
            </button>
          ) : (
            <button
              type="button"
              onClick={listening ? stopListening : startListening}
              aria-label={listening ? t('chat_listening') : t('chat_speak')}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                listening
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#0891B2] dark:text-[#22D3EE]'
              }`}
            >
              {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
          )}
          <input
            type="text"
            value={input}
            maxLength={2000}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? t('chat_listening') : t('chat_placeholder')}
            className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm min-h-[44px]"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white flex items-center justify-center disabled:opacity-40 shrink-0 transition-colors"
            aria-label={t('chat_send')}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
