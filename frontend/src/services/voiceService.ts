/**
 * Modular Voice Guidance Service (English & Telugu).
 * Designed with a pluggable VoiceProvider interface so a future Telugu TTS
 * backend (e.g., AI4Bharat Indic-TTS) can be added without modifying UI code.
 *
 * Strict language rule:
 *   - NEVER speak Telugu text using an English voice fallback.
 *   - Cancel any active utterance before speaking a new one to prevent overlap.
 */

export type VoiceLang = 'en' | 'te';

export interface SpeakResult {
  spoke: boolean;
  reason?: 'DISABLED' | 'MUTED' | 'UNSUPPORTED' | 'NO_TELUGU_VOICE' | 'NO_ENGLISH_VOICE' | 'EMPTY';
  voiceName?: string;
}

export interface VoiceAvailability {
  supported: boolean;
  englishVoice: string | null;
  teluguVoice: string | null;
  totalVoices: number;
}

export interface VoiceProvider {
  getAvailability(): VoiceAvailability;
  speak(text: string, lang: VoiceLang, onStart?: () => void, onEnd?: () => void): SpeakResult;
  stop(): void;
}

class WebSpeechSynthesisProvider implements VoiceProvider {
  private getSynth(): SpeechSynthesis | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    return window.speechSynthesis;
  }

  private pickVoice(lang: VoiceLang): SpeechSynthesisVoice | null {
    const synth = this.getSynth();
    if (!synth) return null;
    const voices = synth.getVoices() || [];
    if (lang === 'te') {
      return (
        voices.find((v) => v.lang.toLowerCase() === 'te-in') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('te')) ||
        voices.find((v) => /telugu/i.test(v.name)) ||
        null
      );
    }
    return (
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
      voices.find((v) => v.lang.toLowerCase() === 'en-gb') ||
      voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
      null
    );
  }

  getAvailability(): VoiceAvailability {
    const synth = this.getSynth();
    if (!synth) {
      return { supported: false, englishVoice: null, teluguVoice: null, totalVoices: 0 };
    }
    const voices = synth.getVoices() || [];
    const en = this.pickVoice('en');
    const te = this.pickVoice('te');
    return {
      supported: true,
      englishVoice: en ? `${en.name} (${en.lang})` : null,
      teluguVoice: te ? `${te.name} (${te.lang})` : null,
      totalVoices: voices.length,
    };
  }

  stop(): void {
    const synth = this.getSynth();
    if (!synth) return;
    try {
      if (synth.speaking || synth.pending) {
        synth.cancel();
      }
    } catch {}
  }

  speak(text: string, lang: VoiceLang, onStart?: () => void, onEnd?: () => void): SpeakResult {
    const clean = (text || '').trim();
    if (!clean) return { spoke: false, reason: 'EMPTY' };

    const synth = this.getSynth();
    if (!synth) {
      return { spoke: false, reason: 'UNSUPPORTED' };
    }

    // Cancel any ongoing speech so explanations never overlap
    this.stop();

    const voice = this.pickVoice(lang);
    // CRITICAL: Do NOT silently speak Telugu text using an English/default voice
    if (lang === 'te' && !voice) {
      return { spoke: false, reason: 'NO_TELUGU_VOICE' };
    }
    if (lang === 'en' && !voice && synth.getVoices().length > 0) {
      return { spoke: false, reason: 'NO_ENGLISH_VOICE' };
    }

    try {
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = lang === 'te' ? 'te-IN' : 'en-IN';
      if (voice) utter.voice = voice;
      utter.rate = lang === 'te' ? 0.94 : 1.0;
      utter.pitch = 1.0;
      utter.onstart = () => onStart?.();
      utter.onend = () => onEnd?.();
      utter.onerror = () => onEnd?.();
      synth.speak(utter);
      return { spoke: true, voiceName: voice?.name };
    } catch {
      onEnd?.();
      return { spoke: false, reason: 'UNSUPPORTED' };
    }
  }
}

export const voiceProvider: VoiceProvider = new WebSpeechSynthesisProvider();
