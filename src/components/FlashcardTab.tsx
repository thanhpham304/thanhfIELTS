// src/components/FlashcardTab.tsx
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Mic,
  Plus,
  RotateCw,
  Sparkles,
  Square,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  Deck,
  StudyItem,
  StudyItemStatus,
  StudyItemType,
  VoiceAccent,
} from '@/types';
import { speechService } from '@/lib/speech';
import {
  evaluatePronunciation,
  PronunciationEvaluation,
  speechRecognitionService,
} from '@/services/speech/speechRecognitionService';
import { formatLevelBadge } from './DashboardTab';

interface FlashcardTabProps {
  decks: Deck[];
  studyItems: StudyItem[];
  selectedDeckId: string;
  accent: VoiceAccent;
  onSelectDeck: (deckId: string) => void;
  onUpdateStatus: (itemId: string, status: StudyItemStatus) => void;
  onAddNewItem: (input: {
    deckId: string;
    itemType: StudyItemType;
    englishText: string;
    ipa: string;
    vietnameseMeaning: string;
    usageNote: string;
  }) => void;
  onPronunciationStreakPoint?: () => void;
}

const PRONUNCIATION_DAILY_KEY = 'linguapocket_pronunciation_daily_v1';

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadTodayPassedPronunciationIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PRONUNCIATION_DAILY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { date?: string; ids?: string[] };
    if (parsed.date === getTodayDateKey() && Array.isArray(parsed.ids)) {
      return parsed.ids;
    }
    return [];
  } catch {
    return [];
  }
}

function saveTodayPassedPronunciationIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PRONUNCIATION_DAILY_KEY,
      JSON.stringify({ date: getTodayDateKey(), ids })
    );
  } catch {
    // Bỏ qua lỗi quota nếu có
  }
}

export default function FlashcardTab({
  decks,
  studyItems,
  selectedDeckId,
  accent,
  onSelectDeck,
  onUpdateStatus,
  onAddNewItem,
  onPronunciationStreakPoint,
}: FlashcardTabProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'unmastered'>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form thêm thẻ mới
  const [newItemType, setNewItemType] = useState<StudyItemType>('word');
  const [newEnglish, setNewEnglish] = useState('');
  const [newIpa, setNewIpa] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newNote, setNewNote] = useState('');

  // State Sprint 3: Kiểm tra phát âm (Pronunciation Word-Match Checker)
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [pronunciationResult, setPronunciationResult] =
    useState<PronunciationEvaluation | null>(null);
  const [speechError, setSpeechError] = useState<string>('');
  const [passedTodayIds, setPassedTodayIds] = useState<string[]>([]);

  useEffect(() => {
    setPassedTodayIds(loadTodayPassedPronunciationIds());
  }, []);

  const currentDeck = useMemo(
    () => decks.find((d) => d.id === selectedDeckId) || decks[0],
    [decks, selectedDeckId]
  );

  const deckItems = useMemo(() => {
    if (!currentDeck) return [];
    return studyItems.filter((item) => item.deckId === currentDeck.id);
  }, [studyItems, currentDeck]);

  const visibleItems = useMemo(() => {
    if (filterMode === 'unmastered') {
      return deckItems.filter((item) => item.status !== 'mastered');
    }
    return deckItems;
  }, [deckItems, filterMode]);

  const safeIndex =
    visibleItems.length > 0 ? currentIndex % visibleItems.length : 0;
  const currentItem = visibleItems[safeIndex] || null;

  const masteredCount = useMemo(
    () => deckItems.filter((i) => i.status === 'mastered').length,
    [deckItems]
  );

  const resetPronunciationState = () => {
    speechRecognitionService.stopListening();
    setIsListening(false);
    setInterimText('');
    setPronunciationResult(null);
    setSpeechError('');
  };

  useEffect(() => {
    return () => {
      speechRecognitionService.stopListening();
    };
  }, []);

  const handleSwitchCard = (nextIdx: number) => {
    resetPronunciationState();
    setIsFlipped(false);
    setCurrentIndex(nextIdx);
  };

  const handleTogglePronunciationMic = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentItem) return;

    if (isListening) {
      speechRecognitionService.stopListening();
      setIsListening(false);
      return;
    }

    setSpeechError('');
    setInterimText('');
    setPronunciationResult(null);

    speechRecognitionService.startListening({
      accent,
      onStart: () => {
        setIsListening(true);
      },
      onInterimResult: (text) => {
        setInterimText(text);
      },
      onFinalResult: (finalTranscript) => {
        setIsListening(false);
        setInterimText('');
        const evaluation = evaluatePronunciation(
          currentItem.englishText,
          finalTranscript
        );
        setPronunciationResult(evaluation);

        // Nếu đạt từ 80% trở lên -> ghi nhận tiến độ luyện phát âm hôm nay
        if (evaluation.accuracyPercent >= 80) {
          setPassedTodayIds((prev) => {
            if (prev.includes(currentItem.id)) return prev;
            const updated = [...prev, currentItem.id];
            saveTodayPassedPronunciationIds(updated);
            if (updated.length >= 5) {
              onPronunciationStreakPoint?.();
            }
            return updated;
          });
        }
      },
      onError: (friendlyMsg) => {
        setIsListening(false);
        setInterimText('');
        setSpeechError(friendlyMsg);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  };

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentDeck || !newEnglish.trim() || !newMeaning.trim()) return;

    onAddNewItem({
      deckId: currentDeck.id,
      itemType: newItemType,
      englishText: newEnglish.trim(),
      ipa: newIpa.trim(),
      vietnameseMeaning: newMeaning.trim(),
      usageNote: newNote.trim(),
    });

    setNewEnglish('');
    setNewIpa('');
    setNewMeaning('');
    setNewNote('');
    setShowAddModal(false);
    setFilterMode('all');
    resetPronunciationState();
    setIsFlipped(false);
    setCurrentIndex(deckItems.length);
  };

  if (!currentDeck) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 border border-slate-200">
        Chưa có bộ bài học nào. Hãy tạo hoặc khôi phục dữ liệu ở tab Dữ liệu.
      </div>
    );
  }

  const deckPercent =
    deckItems.length > 0
      ? Math.round((masteredCount / deckItems.length) * 100)
      : 0;

  return (
    <div className="space-y-4">
      {/* Thanh chọn bộ bài + Nút thêm thẻ */}
      <div className="rounded-2xl bg-white p-3.5 border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <select
            value={currentDeck.id}
            onChange={(e) => {
              resetPronunciationState();
              onSelectDeck(e.target.value);
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
          >
            {decks.map((d) => (
              <option key={d.id} value={d.id}>
                [{formatLevelBadge(d.level)}] {d.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm thẻ</span>
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>
            Tiến độ bộ bài:{' '}
            <strong className="text-slate-800">
              {masteredCount}/{deckItems.length}
            </strong>{' '}
            ({deckPercent}%)
          </span>

          <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
            <Flame className="w-3.5 h-3.5 fill-amber-500" />
            <span>Đọc đạt: {Math.min(passedTodayIds.length, 5)}/5</span>
          </span>
        </div>

        {/* Bộ lọc Tất cả / Chưa thuộc */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              resetPronunciationState();
              setFilterMode('all');
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            className={`py-1.5 rounded-lg text-xs font-bold transition ${
              filterMode === 'all'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Tất cả ({deckItems.length})
          </button>
          <button
            type="button"
            onClick={() => {
              resetPronunciationState();
              setFilterMode('unmastered');
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            className={`py-1.5 rounded-lg text-xs font-bold transition ${
              filterMode === 'unmastered'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Chưa thuộc ({deckItems.length - masteredCount})
          </button>
        </div>
      </div>

      {/* Khu vực Thẻ học tương tác */}
      {!currentItem ? (
        <div className="rounded-3xl bg-white p-8 text-center border border-slate-200 space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <p className="text-sm font-bold text-slate-800">
            Bạn đã thuộc hết các thẻ trong bộ lọc này!
          </p>
          <p className="text-xs text-slate-500">
            Chuyển sang chế độ "Tất cả" để ôn tập lại hoặc luyện phát âm nhé.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Thẻ Flashcard chính */}
          <div
            onClick={() => setIsFlipped((prev) => !prev)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setIsFlipped((prev) => !prev);
              }
            }}
            className="w-full min-h-[320px] rounded-3xl bg-white border border-slate-200/90 shadow-md p-5 flex flex-col justify-between cursor-pointer select-none transition-all hover:border-indigo-300"
          >
            {/* Dòng đầu thẻ: Loại thẻ + Số thứ tự + Trạng thái */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                  {currentItem.itemType === 'word' ? 'Từ vựng' : 'Mẫu câu'}
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    currentItem.status === 'mastered'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {currentItem.status === 'mastered' ? 'Đã thuộc' : 'Đang học'}
                </span>
              </div>

              <span className="text-xs font-bold text-slate-400">
                {safeIndex + 1} / {visibleItems.length}
              </span>
            </div>

            {/* Nội dung Mặt trước hoặc Mặt sau */}
            {!isFlipped ? (
              <div className="my-auto py-4 text-center space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-2xl font-extrabold text-slate-900 leading-snug break-words">
                    {currentItem.englishText}
                  </h2>
                  {currentItem.ipa && (
                    <p className="text-sm font-mono text-indigo-600">
                      {currentItem.ipa}
                    </p>
                  )}
                </div>

                {/* Cụm nút Nghe mẫu + Chậm 0.75x + Đọc thử Micro */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center justify-center gap-2 flex-wrap"
                >
                  <button
                    type="button"
                    onClick={() =>
                      speechService.speak(currentItem.englishText, {
                        rate: 1,
                        accent,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Nghe mẫu</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      speechService.speak(currentItem.englishText, {
                        rate: 0.75,
                        accent,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
                  >
                    <span>Chậm 0.75x</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePronunciationMic}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition shadow-xs ${
                      isListening
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {isListening ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Dừng</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span> Đọc thử</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Trạng thái đang thu âm */}
                {isListening && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 space-y-1 animate-pulse"
                  >
                    <p className="font-bold">
                      Đang nghe ({accent === 'en-US' ? 'Anh-Mỹ' : 'Anh-Anh'})... Hãy đọc to câu trên
                    </p>
                    {interimText && (
                      <p className="text-[11px] italic text-rose-600">
                        Đang nhận diện: &ldquo;{interimText}&rdquo;
                      </p>
                    )}
                  </div>
                )}

                {/* Lỗi Micro / Trình duyệt không hỗ trợ (Graceful Fallback) */}
                {speechError && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-left text-xs text-amber-900 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{speechError}</span>
                  </div>
                )}

                {/* Kết quả chấm điểm từng từ (Pronunciation Word-Match Result) */}
                {pronunciationResult && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-2xl bg-slate-50 border border-slate-200/90 p-3.5 text-left space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Kết quả soi từng từ:
                      </span>
                      <span
                        className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                          pronunciationResult.accuracyPercent >= 80
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        Độ rõ từ: {pronunciationResult.accuracyPercent}%
                      </span>
                    </div>

                    {/* Từng từ của câu gốc được tô màu xanh (đạt) / đỏ gạch chân (nuốt âm/thiếu) */}
                    <div className="flex flex-wrap gap-1.5 leading-relaxed">
                      {pronunciationResult.words.map((w, idx) => (
                        <span
                          key={idx}
                          className={`px-1.5 py-0.5 rounded-md text-sm font-bold ${
                            w.matched
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                              : 'bg-rose-50 text-rose-600 underline decoration-rose-500 decoration-2 border border-rose-200/80'
                          }`}
                        >
                          {w.originalWord}
                        </span>
                      ))}
                    </div>

                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Máy nghe được:{' '}
                      </span>
                      <span className="italic">
                        {pronunciationResult.transcript || '(Không rõ chữ)'}
                      </span>
                    </p>

                    {pronunciationResult.accuracyPercent >= 80 ? (
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50/90 border border-emerald-200 rounded-xl px-2.5 py-1.5">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Tuyệt vời! Phát âm rõ ràng ({pronunciationResult.matchedCount}/
                          {pronunciationResult.totalWords} từ chuẩn).
                        </span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Mẹo: Bấm <strong>Chậm 0.75x</strong> để nghe kỹ các từ gạch đỏ rồi bấm <strong>🎙️ Đọc thử</strong> lại nhé.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="my-auto py-4 text-center space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-500">
                  Nghĩa tiếng Việt
                </p>
                <h3 className="text-xl font-extrabold text-slate-900">
                  {currentItem.vietnameseMeaning}
                </h3>

                {currentItem.usageNote && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-700 text-left leading-relaxed">
                    <span className="font-bold text-slate-900">
                      Ngữ cảnh & Cách dùng:{' '}
                    </span>
                    {currentItem.usageNote}
                  </div>
                )}

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="pt-1 flex justify-center"
                >
                  <button
                    type="button"
                    onClick={() =>
                      speechService.speak(currentItem.englishText, {
                        rate: 1,
                        accent,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Nghe lại tiếng Anh</span>
                  </button>
                </div>
              </div>
            )}

            {/* Gợi ý lật thẻ ở đáy */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <RotateCw className="w-3.5 h-3.5" />
              <span>
                {isFlipped
                  ? 'Chạm vào thẻ để quay lại mặt tiếng Anh'
                  : 'Chạm vào thẻ để xem nghĩa & cách dùng'}
              </span>
            </div>
          </div>

          {/* Nút đánh dấu Chưa thuộc / Đã thuộc */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onUpdateStatus(currentItem.id, 'learning');
                handleSwitchCard(safeIndex + 1);
              }}
              className="py-3 px-4 rounded-2xl bg-white border border-rose-200 text-rose-700 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-rose-50 transition"
            >
              <XCircle className="w-4 h-4" />
              <span>Chưa thuộc</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onUpdateStatus(currentItem.id, 'mastered');
                handleSwitchCard(safeIndex + 1);
              }}
              className="py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Đã thuộc</span>
            </button>
          </div>

          {/* Điều hướng Trước / Sau */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                handleSwitchCard(
                  (safeIndex - 1 + visibleItems.length) % visibleItems.length
                )
              }
              className="flex-1 py-2.5 px-3 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1 hover:bg-slate-50"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Thẻ trước</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchCard((safeIndex + 1) % visibleItems.length)}
              className="flex-1 py-2.5 px-3 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1 hover:bg-slate-50"
            >
              <span>Thẻ tiếp</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modal thêm thẻ mới */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <form
            onSubmit={handleCreateCard}
            className="w-full max-w-[440px] rounded-3xl bg-white p-5 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Thêm thẻ mới vào bộ bài
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['word', 'sentence'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setNewItemType(type)}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    newItemType === type
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  {type === 'word' ? 'Từ vựng' : 'Mẫu câu'}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              value={newEnglish}
              onChange={(e) => setNewEnglish(e.target.value)}
              placeholder="Từ hoặc câu tiếng Anh *"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            />

            <input
              type="text"
              value={newIpa}
              onChange={(e) => setNewIpa(e.target.value)}
              placeholder="Phiên âm IPA (tùy chọn)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
            />

            <input
              type="text"
              required
              value={newMeaning}
              onChange={(e) => setNewMeaning(e.target.value)}
              placeholder="Nghĩa tiếng Việt *"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            />

            <textarea
              rows={2}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Ví dụ hoặc ghi chú ngữ cảnh sử dụng..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs"
            >
              Lưu thẻ học
            </button>
          </form>
        </div>
      )}
    </div>
  );
}