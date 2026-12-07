// src/services/speech/speechRecognitionService.ts
import { VoiceAccent } from '@/types';

export interface WordMatchItem {
  originalWord: string;
  normalizedWord: string;
  matched: boolean;
}

export interface PronunciationEvaluation {
  words: WordMatchItem[];
  transcript: string;
  accuracyPercent: number;
  matchedCount: number;
  totalWords: number;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[.,?!;:"()[\]{}—–…/\\]/g, '')
    .replace(/^'+|'+$/g, '')
    .trim();
}

function tokenizeSentence(sentence: string): { display: string; norm: string }[] {
  return sentence
    .trim()
    .split(/\s+/)
    .map((token) => ({
      display: token,
      norm: normalizeToken(token),
    }))
    .filter((item) => item.norm.length > 0);
}

export function evaluatePronunciation(
  referenceText: string,
  spokenTranscript: string
): PronunciationEvaluation {
  const refTokens = tokenizeSentence(referenceText);
  const spokenTokens = tokenizeSentence(spokenTranscript).map((t) => t.norm);

  const m = refTokens.length;
  const n = spokenTokens.length;

  if (m === 0) {
    return {
      words: [],
      transcript: spokenTranscript.trim(),
      accuracyPercent: 0,
      matchedCount: 0,
      totalWords: 0,
    };
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (refTokens[i - 1].norm === spokenTokens[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const matchedFlags: boolean[] = Array(m).fill(false);
  let i = m;
  let j = n;
  while (i > 0 && j > 0) {
    if (refTokens[i - 1].norm === spokenTokens[j - 1]) {
      matchedFlags[i - 1] = true;
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }

  const words: WordMatchItem[] = refTokens.map((tok, idx) => ({
    originalWord: tok.display,
    normalizedWord: tok.norm,
    matched: matchedFlags[idx],
  }));

  const matchedCount = words.filter((w) => w.matched).length;
  const accuracyPercent = Math.round((matchedCount / m) * 100);

  return {
    words,
    transcript: spokenTranscript.trim(),
    accuracyPercent,
    matchedCount,
    totalWords: m,
  };
}

function mapRecognitionErrorToVietnamese(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Trình duyệt chưa được cấp quyền Micro. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ và chọn "Cho phép Micro".';
    case 'no-speech':
      return 'Chưa nghe thấy giọng nói của bạn. Hãy đưa mic lại gần và đọc to, rõ hơn nhé.';
    case 'audio-capture':
      return 'Không tìm thấy thiết bị Micro. Vui lòng kiểm tra tai nghe hoặc micro của máy.';
    case 'network':
      return 'Kết nối mạng không ổn định nên bộ nhận diện giọng nói tạm gián đoạn. Vui lòng thử lại.';
    default:
      return 'Không thể nhận diện giọng nói lúc này. Khuyên dùng trình duyệt Chrome, Edge hoặc Safari bản mới nhất.';
  }
}

export interface StartListeningOptions {
  accent: VoiceAccent;
  onStart?: () => void;
  onInterimResult?: (interimTranscript: string) => void;
  onFinalResult: (finalTranscript: string) => void;
  onError: (friendlyMessage: string) => void;
  onEnd?: () => void;
}

class SpeechRecognitionService {
  private recognition: SpeechRecognitionInstance | null = null;
  private isManualStop = false;

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  public startListening(options: StartListeningOptions): void {
    if (!this.isSupported()) {
      options.onError(
        'Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói. Vui lòng mở bằng Chrome, Edge hoặc Safari bản mới để dùng tính năng Đọc thử.'
      );
      return;
    }

    this.stopListening();
    this.isManualStop = false;

    const SpeechRecClass =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecClass) {
      options.onError(
        'Trình duyệt không hỗ trợ Web Speech API. Vui lòng thử trên Chrome hoặc Edge.'
      );
      return;
    }

    try {
      const instance = new SpeechRecClass();
      instance.lang = options.accent;
      instance.continuous = false;
      instance.interimResults = true;
      instance.maxAlternatives = 1;

      let latestTranscript = '';
      let deliveredFinal = false;

      instance.onstart = () => {
        options.onStart?.();
      };

      instance.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        let finalText = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalText += text;
          } else {
            interim += text;
          }
        }

        if (interim.trim()) {
          latestTranscript = interim.trim();
          options.onInterimResult?.(latestTranscript);
        }

        if (finalText.trim()) {
          latestTranscript = finalText.trim();
          deliveredFinal = true;
          options.onFinalResult(latestTranscript);
        }
      };

      instance.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'aborted' && this.isManualStop) {
          return;
        }
        options.onError(mapRecognitionErrorToVietnamese(event.error));
      };

      instance.onend = () => {
        this.recognition = null;
        if (!deliveredFinal && latestTranscript.trim()) {
          options.onFinalResult(latestTranscript.trim());
        }
        options.onEnd?.();
      };

      this.recognition = instance;
      instance.start();
    } catch {
      options.onError(
        'Không thể khởi động Micro. Vui lòng kiểm tra quyền truy cập Micro của trình duyệt.'
      );
    }
  }

  public stopListening(): void {
    if (this.recognition) {
      this.isManualStop = true;
      try {
        this.recognition.stop();
      } catch {
        // Bỏ qua nếu phiên thu âm đã kết thúc
      }
      this.recognition = null;
    }
  }
}

export const speechRecognitionService = new SpeechRecognitionService();