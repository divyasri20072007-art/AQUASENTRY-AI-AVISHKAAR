import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { usePortal } from './usePortalContext';
import {
  ACTION_VOICE_MESSAGES,
  ROUTE_VOICE_MESSAGES,
  pickVoiceMessage,
} from '../i18n/voiceMessages';
import {
  type SpeakResult,
  type VoiceAvailability,
  type VoiceLang,
  voiceProvider,
} from '../services/voiceService';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface VoiceGuidanceValue {
  enabled: boolean;
  muted: boolean;
  speaking: boolean;
  lastText: string;
  availability: VoiceAvailability;
  fallbackNotice: string | null;
  dismissFallback: () => void;
  toggleEnabled: () => void;
  toggleMute: () => void;
  speakText: (text: string, overrideLang?: VoiceLang) => SpeakResult;
  guideAction: (actionKey: keyof typeof ACTION_VOICE_MESSAGES, overrideLang?: VoiceLang) => void;
  replayLast: () => void;
  stopSpeech: () => void;
  // PWA state
  canInstall: boolean;
  isInstalled: boolean;
  promptInstall: () => Promise<boolean>;
  showInstallGuide: boolean;
  setShowInstallGuide: (open: boolean) => void;
  updateAvailable: boolean;
  applyAppUpdate: () => void;
}

const VOICE_ENABLED_KEY = 'aquasentry_voice_enabled';
const VOICE_MUTED_KEY = 'aquasentry_voice_muted';

const VoiceGuidanceContext = createContext<VoiceGuidanceValue | undefined>(undefined);

export const VoiceGuidanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language } = usePortal();
  const location = useLocation();

  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(VOICE_ENABLED_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(VOICE_MUTED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [speaking, setSpeaking] = useState(false);
  const [lastText, setLastText] = useState('');
  const [lastLang, setLastLang] = useState<VoiceLang>(language);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [availability, setAvailability] = useState<VoiceAvailability>(() =>
    voiceProvider.getAvailability()
  );

  // PWA install & update state
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
  });
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const waitingSwRef = useRef<ServiceWorker | null>(null);
  const lastRouteSpokenRef = useRef<string>('');
  const hasInteractedRef = useRef(false);

  // Refresh available system voices (browser loads them asynchronously)
  useEffect(() => {
    const refresh = () => setAvailability(voiceProvider.getAvailability());
    refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = refresh;
      return () => {
        window.speechSynthesis.onvoiceschanged = null;
      };
    }
  }, []);

  // Track first user interaction (browsers require gesture before SpeechSynthesis audio)
  useEffect(() => {
    const mark = () => {
      hasInteractedRef.current = true;
    };
    window.addEventListener('pointerdown', mark, { once: true });
    window.addEventListener('keydown', mark, { once: true });
    return () => {
      window.removeEventListener('pointerdown', mark);
      window.removeEventListener('keydown', mark);
    };
  }, []);

  // PWA install prompt & update listeners
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setCanInstall(true);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setCanInstall(false);
      deferredPromptRef.current = null;
    };
    const onSwUpdate = (e: Event) => {
      const detail = (e as CustomEvent).detail as { worker?: ServiceWorker } | undefined;
      waitingSwRef.current = detail?.worker || null;
      setUpdateAvailable(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('aquasentry-sw-update', onSwUpdate);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('aquasentry-sw-update', onSwUpdate);
    };
  }, []);

  const stopSpeech = useCallback(() => {
    voiceProvider.stop();
    setSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text: string, overrideLang?: VoiceLang): SpeakResult => {
      const targetLang = overrideLang || language;
      setLastText(text);
      setLastLang(targetLang);

      if (!enabled) return { spoke: false, reason: 'DISABLED' };
      if (muted) return { spoke: false, reason: 'MUTED' };

      const res = voiceProvider.speak(
        text,
        targetLang,
        () => setSpeaking(true),
        () => setSpeaking(false)
      );

      if (!res.spoke) {
        setSpeaking(false);
        if (res.reason === 'NO_TELUGU_VOICE') {
          setFallbackNotice(
            `తెలుగు వాయిస్ ఈ పరికరంలో అందుబాటులో లేదు — ఆంగ్ల వాయిస్‌లో చదవబడదు. (Telugu TTS voice is not installed on this device; showing text instead.)`
          );
        } else if (res.reason === 'UNSUPPORTED') {
          setFallbackNotice('Voice guidance is not supported in this browser. Showing text caption instead.');
        }
      } else {
        setFallbackNotice(null);
      }
      return res;
    },
    [enabled, muted, language]
  );

  const guideAction = useCallback(
    (actionKey: keyof typeof ACTION_VOICE_MESSAGES, overrideLang?: VoiceLang) => {
      const targetLang = overrideLang || language;
      const text = pickVoiceMessage(ACTION_VOICE_MESSAGES[actionKey], targetLang);
      if (text) speakText(text, targetLang);
    },
    [language, speakText]
  );

  // Automatic route guidance (never overlaps, skips duplicate same route, respects first gesture)
  useEffect(() => {
    const path = location.pathname;
    if (!enabled || muted || !hasInteractedRef.current) return;
    const msg = ROUTE_VOICE_MESSAGES[path];
    if (!msg) return;
    const key = `${path}:${language}`;
    if (lastRouteSpokenRef.current === key) return;
    lastRouteSpokenRef.current = key;
    const timer = window.setTimeout(() => {
      speakText(pickVoiceMessage(msg, language), language);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [location.pathname, language, enabled, muted, speakText]);

  const toggleEnabled = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      try { localStorage.setItem(VOICE_ENABLED_KEY, String(next)); } catch {}
      if (!next) {
        voiceProvider.stop();
        setSpeaking(false);
      } else if (!muted) {
        const msg = pickVoiceMessage(ACTION_VOICE_MESSAGES.voice_on, language);
        voiceProvider.speak(msg, language, () => setSpeaking(true), () => setSpeaking(false));
      }
      return next;
    });
  }, [language, muted]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try { localStorage.setItem(VOICE_MUTED_KEY, String(next)); } catch {}
      if (next) {
        voiceProvider.stop();
        setSpeaking(false);
      } else if (enabled) {
        const msg = pickVoiceMessage(ACTION_VOICE_MESSAGES.voice_unmuted, language);
        voiceProvider.speak(msg, language, () => setSpeaking(true), () => setSpeaking(false));
      }
      return next;
    });
  }, [enabled, language]);

  const replayLast = useCallback(() => {
    if (!lastText) {
      const routeMsg = ROUTE_VOICE_MESSAGES[location.pathname];
      if (routeMsg) speakText(pickVoiceMessage(routeMsg, language), language);
      return;
    }
    speakText(lastText, lastLang);
  }, [lastText, lastLang, location.pathname, language, speakText]);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPromptRef.current) {
      setShowInstallGuide(true);
      guideAction('install_open');
      return false;
    }
    try {
      await deferredPromptRef.current.prompt();
      const choice = await deferredPromptRef.current.userChoice;
      deferredPromptRef.current = null;
      setCanInstall(false);
      return choice.outcome === 'accepted';
    } catch {
      setShowInstallGuide(true);
      return false;
    }
  }, [guideAction]);

  const applyAppUpdate = useCallback(() => {
    if (waitingSwRef.current) {
      waitingSwRef.current.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  }, []);

  return (
    <VoiceGuidanceContext.Provider
      value={{
        enabled,
        muted,
        speaking,
        lastText,
        availability,
        fallbackNotice,
        dismissFallback: () => setFallbackNotice(null),
        toggleEnabled,
        toggleMute,
        speakText,
        guideAction,
        replayLast,
        stopSpeech,
        canInstall,
        isInstalled,
        promptInstall,
        showInstallGuide,
        setShowInstallGuide,
        updateAvailable,
        applyAppUpdate,
      }}
    >
      {children}
    </VoiceGuidanceContext.Provider>
  );
};

export function useVoiceGuidance() {
  const ctx = useContext(VoiceGuidanceContext);
  if (!ctx) throw new Error('useVoiceGuidance must be used inside VoiceGuidanceProvider');
  return ctx;
}
