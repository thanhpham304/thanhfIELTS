// src/lib/speech.ts
import { VoiceAccent } from '@/types';

class SpeechService {
  private selectedAccent: VoiceAccent = 'en-US';

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public setAccent(accent: VoiceAccent): void {
    this.selectedAccent = accent;
  }

  public getAccent(): VoiceAccent {
    return this.selectedAccent;
  }

  public stop(): void {
    if (!this.isSupported()) return;
    window.speechSynthesis.cancel();
  }

  private pickBestVoice(accent: VoiceAccent): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    // Ưu tiên giọng khớp chính xác mã vùng (en-US hoặc en-GB)
    const exactMatches = voices.filter(
      (v) => v.lang.toLowerCase() === accent.toLowerCase()
    );
    if (exactMatches.length > 0) {
      // Ưu tiên giọng tự nhiên (Google / Natural / Samantha / Daniel) nếu có
      const preferred = exactMatches.find((v) =>
        /google|natural|samantha|daniel|aria|jenny/i.test(v.name)
      );
      return preferred || exactMatches[0];
    }

    // Dự phòng bất kỳ giọng tiếng Anh nào
    const fallbackEnglish = voices.find((v) =>
      v.lang.toLowerCase().startsWith('en')
    );
    return fallbackEnglish || null;
  }

  public speak(
    text: string,
    options?: {
      rate?: number;
      accent?: VoiceAccent;
      onStart?: () => void;
      onEnd?: () => void;
    }
  ): void {
    if (!this.isSupported()) {
      alert('Trình duyệt của bạn chưa hỗ trợ đọc giọng nói (Web Speech API).');
      return;
    }

    // Ngắt câu đang đọc dở trước khi phát câu mới
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const accent = options?.accent || this.selectedAccent;
    utterance.lang = accent;
    utterance.rate = options?.rate ?? 1.0;
    utterance.pitch = 1.0;

    const voice = this.pickBestVoice(accent);
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onstart = () => {
      options?.onStart?.();
    };
    utterance.onend = () => {
      options?.onEnd?.();
    };
    utterance.onerror = () => {
      options?.onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
  }
}

export const speechService = new SpeechService();

