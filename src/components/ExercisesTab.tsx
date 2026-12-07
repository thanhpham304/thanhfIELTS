// src/components/ExercisesTab.tsx
'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Eye,
  Flame,
  Keyboard,
  Loader2,
  RotateCcw,
  Sparkles,
  Volume2,
  Wand2,
  XCircle,
} from 'lucide-react';
import {
  CEFRLevel,
  Deck,
  FillBlankItem,
  GeneratedDeckPayload,
  StudyItemStatus,
  TranslationDirection,
  TranslationItem,
  UserStats,
} from '@/types';
import { speechService } from '@/lib/speech';
import { AIGradingResult, geminiService } from '@/services/ai/geminiService';

interface ExercisesTabProps {
  decks: Deck[];
  fillBlankItems: FillBlankItem[];
  translationItems: TranslationItem[];
  geminiApiKey: string;
  stats: UserStats;
  onUpdateFillBlankStatus: (itemId: string, status: StudyItemStatus) => void;
  onUpdateTranslationStatus: (itemId: string, status: StudyItemStatus) => void;
  onImportGeneratedDeck: (payload: GeneratedDeckPayload) => Deck;
  onCompleteExercisesGoal: () => void;
  onOpenDeckInFlashcard: (deckId: string) => void;
}

type ExerciseSubTab = 'fill_blank' | 'translation' | 'ai_generator';

const LEVEL_OPTIONS: { id: 'ALL' | CEFRLevel; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'DAILY_COMM', label: 'Giao tiếp hàng ngày' },
  { id: 'A1', label: 'A1' },
  { id: 'A2', label: 'A2' },
  { id: 'B1', label: 'B1' },
  { id: 'B2', label: 'B2' },
  { id: 'C1', label: 'C1' },
  { id: 'C2', label: 'C2' },
];

function getLevelTag(level: CEFRLevel): string {
  return level === 'DAILY_COMM' ? 'Giao tiếp hàng ngày' : level;
}

function normalizeAnswer(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ');
}

export default function ExercisesTab({
  decks,
  fillBlankItems,
  translationItems,
  geminiApiKey,
  stats,
  onUpdateFillBlankStatus,
  onUpdateTranslationStatus,
  onImportGeneratedDeck,
  onCompleteExercisesGoal,
  onOpenDeckInFlashcard,
}: ExercisesTabProps) {
  const [subTab, setSubTab] = useState<ExerciseSubTab>('fill_blank');
  const [selectedLevel, setSelectedLevel] = useState<'ALL' | CEFRLevel>('ALL');
  const [selectedDeckId, setSelectedDeckId] = useState<string>('ALL');

  const [sessionCompletedIds, setSessionCompletedIds] = useState<string[]>([]);

  const recordSessionCompletion = (uniqueExerciseKey: string) => {
    setSessionCompletedIds((prev) => {
      if (prev.includes(uniqueExerciseKey)) return prev;
      const next = [...prev, uniqueExerciseKey];
      if (next.length >= 5) {
        onCompleteExercisesGoal();
      }
      return next;
    });
  };

  const visibleDecks = useMemo(() => {
    if (selectedLevel === 'ALL') return decks;
    return decks.filter((d) => d.level === selectedLevel);
  }, [decks, selectedLevel]);

  // ================= STATE PHÂN MỤC A: ĐIỀN TỪ =================
  const filteredFillItems = useMemo(() => {
    return fillBlankItems.filter((item) => {
      const matchLevel =
        selectedLevel === 'ALL' || item.level === selectedLevel;
      const matchDeck =
        selectedDeckId === 'ALL' || item.deckId === selectedDeckId;
      return matchLevel && matchDeck;
    });
  }, [fillBlankItems, selectedLevel, selectedDeckId]);

  const [fillIndex, setFillIndex] = useState(0);
  const [userBlankInput, setUserBlankInput] = useState('');
  const [fillCheckedResult, setFillCheckedResult] = useState<{
    isCorrect: boolean;
  } | null>(null);

  const safeFillIndex =
    filteredFillItems.length > 0 ? fillIndex % filteredFillItems.length : 0;
  const currentFillItem = filteredFillItems[safeFillIndex] || null;

  const handleCheckFillBlank = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentFillItem || !userBlankInput.trim()) return;

    const userNorm = normalizeAnswer(userBlankInput);
    const validPool = [
      currentFillItem.correctAnswer,
      ...(currentFillItem.acceptedAnswers || []),
    ].map(normalizeAnswer);

    const isCorrect = validPool.includes(userNorm);
    setFillCheckedResult({ isCorrect });
    onUpdateFillBlankStatus(
      currentFillItem.id,
      isCorrect ? 'mastered' : 'learning'
    );
    recordSessionCompletion(`fb:${currentFillItem.id}`);
  };

  const handleNextFillBlank = () => {
    setUserBlankInput('');
    setFillCheckedResult(null);
    setFillIndex((prev) => prev + 1);
  };

  const getCompletedSentence = (item: FillBlankItem): string => {
    return item.sentenceWithBlank.replace(/_{2,}/g, item.correctAnswer);
  };

  // ================= STATE PHÂN MỤC B: DỊCH 2 CHIỀU =================
  const [directionFilter, setDirectionFilter] = useState<
    'ALL' | TranslationDirection
  >('ALL');

  const filteredTransItems = useMemo(() => {
    return translationItems.filter((item) => {
      const matchLevel =
        selectedLevel === 'ALL' || item.level === selectedLevel;
      const matchDeck =
        selectedDeckId === 'ALL' || item.deckId === selectedDeckId;
      const matchDir =
        directionFilter === 'ALL' || item.direction === directionFilter;
      return matchLevel && matchDeck && matchDir;
    });
  }, [translationItems, selectedLevel, selectedDeckId, directionFilter]);

  const [transIndex, setTransIndex] = useState(0);
  const [userTransInput, setUserTransInput] = useState('');
  const [showReferenceAnswer, setShowReferenceAnswer] = useState(false);
  const [copiedPromptFlag, setCopiedPromptFlag] = useState(false);
  const [isAiGrading, setIsAiGrading] = useState(false);
  const [aiGradingResult, setAiGradingResult] =
    useState<AIGradingResult | null>(null);
  const [aiGradingError, setAiGradingError] = useState<string>('');

  const safeTransIndex =
    filteredTransItems.length > 0 ? transIndex % filteredTransItems.length : 0;
  const currentTransItem = filteredTransItems[safeTransIndex] || null;

  const resetTranslationCardState = () => {
    setUserTransInput('');
    setShowReferenceAnswer(false);
    setCopiedPromptFlag(false);
    setIsAiGrading(false);
    setAiGradingResult(null);
    setAiGradingError('');
  };

  const handleNextTranslation = () => {
    resetTranslationCardState();
    setTransIndex((prev) => prev + 1);
  };

  const handleCopyAskGemini = async () => {
    if (!currentTransItem) return;
    const prompt = geminiService.buildExternalTranslationPrompt(
      currentTransItem,
      userTransInput || '(Chưa nhập bản dịch)'
    );
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPromptFlag(true);
      setTimeout(() => setCopiedPromptFlag(false), 2500);
    } catch {
      alert('Không thể tự động copy, vui lòng cấp quyền Clipboard cho trình duyệt.');
    }
  };

  const handleGradeWithGeminiDirect = async () => {
    if (!currentTransItem) return;
    if (!userTransInput.trim()) {
      setAiGradingError('Bạn hãy gõ bản dịch của mình trước khi nhờ AI chấm nhé.');
      return;
    }

    setIsAiGrading(true);
    setAiGradingError('');
    setAiGradingResult(null);

    try {
      const result = await geminiService.gradeTranslationDirectly(
        geminiApiKey,
        currentTransItem,
        userTransInput
      );
      setAiGradingResult(result);
      setShowReferenceAnswer(true);
      onUpdateTranslationStatus(currentTransItem.id, 'mastered');
      recordSessionCompletion(`tr:${currentTransItem.id}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối Gemini API lúc này.';
      setAiGradingError(
        `${message} Hệ thống đã mở sẵn đáp án đối chiếu bên dưới để bạn tiếp tục học.`
      );
      setShowReferenceAnswer(true);
    } finally {
      setIsAiGrading(false);
    }
  };

  const handleSelfAssessTranslation = (understood: boolean) => {
    if (!currentTransItem) return;
    onUpdateTranslationStatus(
      currentTransItem.id,
      understood ? 'mastered' : 'learning'
    );
    recordSessionCompletion(`tr:${currentTransItem.id}`);
    handleNextTranslation();
  };

  // ================= STATE PHÂN MỤC C: AI DECK GENERATOR =================
  const [genLevel, setGenLevel] = useState<CEFRLevel>('DAILY_COMM');
  const [genTopic, setGenTopic] = useState('');
  const [genCount, setGenCount] = useState<number>(6);
  const [promptCopied, setPromptCopied] = useState(false);
  const [rawJsonPaste, setRawJsonPaste] = useState('');
  const [importError, setImportError] = useState('');
  const [createdDeckSuccess, setCreatedDeckSuccess] = useState<{
    deck: Deck;
    studyCount: number;
    fillCount: number;
    transCount: number;
  } | null>(null);

  const handleCopyGeneratorPrompt = async () => {
    const prompt = geminiService.buildDeckGeneratorPrompt(
      genLevel,
      genTopic,
      genCount
    );
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 3000);
    } catch {
      alert('Trình duyệt chặn quyền Clipboard. Vui lòng thử lại.');
    }
  };

  const handleParseAndImportDeck = () => {
    setImportError('');
    setCreatedDeckSuccess(null);

    try {
      const validated = geminiService.parseAndValidateGeneratedDeck(rawJsonPaste);
      const createdDeck = onImportGeneratedDeck(validated);
      setCreatedDeckSuccess({
        deck: createdDeck,
        studyCount: validated.studyItems.length,
        fillCount: validated.fillBlankItems.length,
        transCount: validated.translationItems.length,
      });
      setRawJsonPaste('');
      setSelectedDeckId(createdDeck.id);
      setSelectedLevel('ALL');
    } catch (err: unknown) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Dữ liệu JSON chưa hợp lệ, vui lòng kiểm tra lại.'
      );
    }
  };

  const sessionCount = sessionCompletedIds.length;
  const streakGoalReached = stats.todayCompleted || sessionCount >= 5;

  return (
    <div className="space-y-4">
      {/* Thanh tiến độ mục tiêu 5 câu giữ Streak */}
      <div className="rounded-2xl bg-white p-3.5 border border-slate-200/80 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center ${
              streakGoalReached
                ? 'bg-amber-100 text-amber-600'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <Flame className="w-4 h-4 fill-current" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-800">
              {streakGoalReached
                ? 'Đã đạt mục tiêu giữ chuỗi hôm nay!'
                : `Hoàn thành ${sessionCount}/5 câu để giữ Streak`}
            </p>
            <p className="text-[11px] text-slate-500">
              Tính gộp bài Điền từ và Dịch 2 chiều trong phiên
            </p>
          </div>
        </div>
        <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 shrink-0">
          {Math.min(sessionCount, 5)}/5
        </span>
      </div>

      {/* Thanh chuyển 3 phân mục */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-200/75 p-1">
        <button
          type="button"
          onClick={() => setSubTab('fill_blank')}
          className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            subTab === 'fill_blank'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Keyboard className="w-3.5 h-3.5 shrink-0" />
          <span>Điền từ</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('translation')}
          className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            subTab === 'translation'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
          <span>Dịch 2 chiều</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('ai_generator')}
          className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            subTab === 'ai_generator'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5 shrink-0" />
          <span>Tạo đề AI</span>
        </button>
      </div>

      {/* Bộ lọc chung theo Trình độ & Bộ bài học */}
      {subTab !== 'ai_generator' && (
        <div className="space-y-2.5 rounded-2xl bg-white p-3.5 border border-slate-200/80">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {LEVEL_OPTIONS.map((opt) => {
              const active = selectedLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedLevel(opt.id);
                    setSelectedDeckId('ALL');
                    setFillIndex(0);
                    setFillCheckedResult(null);
                    setUserBlankInput('');
                    setTransIndex(0);
                    resetTranslationCardState();
                  }}
                  className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold border transition ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <select
            value={selectedDeckId}
            onChange={(e) => {
              setSelectedDeckId(e.target.value);
              setFillIndex(0);
              setFillCheckedResult(null);
              setUserBlankInput('');
              setTransIndex(0);
              resetTranslationCardState();
            }}
            className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">Tất cả bộ bài ({visibleDecks.length} bộ)</option>
            {visibleDecks.map((deck) => (
              <option key={deck.id} value={deck.id}>
                [{getLevelTag(deck.level)}] {deck.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* ================= PHÂN MỤC A: ĐIỀN TỪ VÀO CHỖ TRỐNG ================= */}
      {subTab === 'fill_blank' && (
        <section className="space-y-4">
          {!currentFillItem ? (
            <div className="rounded-2xl bg-white p-8 text-center border border-slate-200 space-y-2">
              <p className="text-sm font-bold text-slate-700">
                Chưa có câu điền từ nào ở bộ lọc này
              </p>
              <p className="text-xs text-slate-500">
                Hãy chọn trình độ "Tất cả" hoặc sang mục <strong>Tạo đề AI</strong> để tạo thêm bài tập cho cấp độ này.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                  {getLevelTag(currentFillItem.level)}
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  Câu {safeFillIndex + 1}/{filteredFillItems.length}
                </span>
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 text-xs text-amber-900">
                <span className="font-bold">Gợi ý: </span>
                <span>{currentFillItem.hint}</span>
              </div>

              <div className="py-2">
                <p className="text-lg font-bold text-slate-900 leading-relaxed">
                  {currentFillItem.sentenceWithBlank
                    .split(/(_{2,})/)
                    .map((part, idx) =>
                      /^_{2,}$/.test(part) ? (
                        <span
                          key={idx}
                          className="inline-block min-w-[84px] mx-1 px-2 py-0.5 rounded-lg bg-indigo-50 border-b-2 border-indigo-500 text-indigo-700 text-center font-extrabold"
                        >
                          {fillCheckedResult
                            ? currentFillItem.correctAnswer
                            : userBlankInput.trim() || '______'}
                        </span>
                      ) : (
                        <React.Fragment key={idx}>{part}</React.Fragment>
                      )
                    )}
                </p>
              </div>

              <form onSubmit={handleCheckFillBlank} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Nhập từ còn thiếu vào chỗ trống:
                  </label>
                  <input
                    type="text"
                    value={userBlankInput}
                    onChange={(e) => setUserBlankInput(e.target.value)}
                    disabled={fillCheckedResult !== null}
                    placeholder="Gõ đáp án của bạn..."
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    className="w-full rounded-xl border-2 border-slate-200 focus:border-indigo-600 disabled:bg-slate-50 px-3.5 py-2.5 text-base font-bold text-slate-900 focus:outline-none transition"
                  />
                </div>

                {!fillCheckedResult ? (
                  <button
                    type="submit"
                    disabled={!userBlankInput.trim()}
                    className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm transition"
                  >
                    Kiểm tra đáp án
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div
                      className={`rounded-2xl p-4 border ${
                        fillCheckedResult.isCorrect
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                          : 'bg-rose-50 border-rose-200 text-rose-950'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold text-sm">
                        {fillCheckedResult.isCorrect ? (
                          <>
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                            <span className="text-emerald-800">
                              Chính xác! Làm tốt lắm.
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                            <span className="text-rose-800">
                              Chưa đúng — Đáp án chuẩn:{' '}
                              <u className="font-extrabold">
                                {currentFillItem.correctAnswer}
                              </u>
                            </span>
                          </>
                        )}
                      </div>

                      <p className="text-xs mt-2 leading-relaxed opacity-90">
                        {currentFillItem.explanation}
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          speechService.speak(
                            getCompletedSentence(currentFillItem),
                            { rate: 1 }
                          )
                        }
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 hover:bg-white text-indigo-700 font-bold text-xs border border-black/5 transition"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>Nghe cả câu hoàn chỉnh</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextFillBlank}
                      className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
                    >
                      <span>Câu tiếp theo</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </form>
            </div>
          )}
        </section>
      )}

      {/* ================= PHÂN MỤC B: DỊCH 2 CHIỀU (CƠ CHẾ LAI) ================= */}
      {subTab === 'translation' && (
        <section className="space-y-4">
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'ALL' as const, label: 'Tất cả chiều' },
              { id: 'VI_TO_EN' as const, label: 'Việt → Anh' },
              { id: 'EN_TO_VI' as const, label: 'Anh → Việt' },
            ].map((dir) => (
              <button
                key={dir.id}
                type="button"
                onClick={() => {
                  setDirectionFilter(dir.id);
                  setTransIndex(0);
                  resetTranslationCardState();
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition ${
                  directionFilter === dir.id
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {dir.label}
              </button>
            ))}
          </div>

          {!currentTransItem ? (
            <div className="rounded-2xl bg-white p-8 text-center border border-slate-200 space-y-2">
              <p className="text-sm font-bold text-slate-700">
                Chưa có câu dịch nào ở bộ lọc này
              </p>
              <p className="text-xs text-slate-500">
                Hãy đổi chiều dịch, chọn trình độ "Tất cả" hoặc tạo đề mới ở mục{' '}
                <strong>Tạo đề AI</strong>.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                      currentTransItem.direction === 'VI_TO_EN'
                        ? 'bg-violet-50 text-violet-700'
                        : 'bg-sky-50 text-sky-700'
                    }`}
                  >
                    {currentTransItem.direction === 'VI_TO_EN'
                      ? 'Việt → Anh'
                      : 'Anh → Việt'}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-1 rounded-full bg-slate-100 text-slate-600">
                    {currentTransItem.itemType === 'word' ? 'Từ vựng' : 'Câu'}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-1 rounded-full bg-indigo-50 text-indigo-600">
                    {getLevelTag(currentTransItem.level)}
                  </span>
                </div>

                <span className="text-xs font-semibold text-slate-400 shrink-0">
                  {safeTransIndex + 1}/{filteredTransItems.length}
                </span>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {currentTransItem.direction === 'VI_TO_EN'
                    ? 'Dịch sang tiếng Anh:'
                    : 'Dịch sang tiếng Việt:'}
                </p>
                <p className="text-base font-extrabold text-slate-900 leading-relaxed">
                  {currentTransItem.sourceText}
                </p>
                {currentTransItem.direction === 'EN_TO_VI' && (
                  <button
                    type="button"
                    onClick={() =>
                      speechService.speak(currentTransItem.sourceText, {rate: 1 })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700 pt-1"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Nghe câu gốc</span>
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Bản dịch của bạn:
                </label>
                <textarea
                  rows={3}
                  value={userTransInput}
                  onChange={(e) => setUserTransInput(e.target.value)}
                  placeholder={
                    currentTransItem.direction === 'VI_TO_EN'
                      ? 'Nhập câu hoặc từ tiếng Anh tương ứng...'
                      : 'Nhập nghĩa tiếng Việt tự nhiên...'
                  }
                  className="w-full rounded-xl border border-slate-200 focus:border-indigo-500 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none transition"
                />
              </div>

              {geminiApiKey.trim().length > 0 && (
                <button
                  type="button"
                  onClick={handleGradeWithGeminiDirect}
                  disabled={isAiGrading}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition"
                >
                  {isAiGrading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Gemini đang phân tích bản dịch...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>✨ AI Chấm & Sửa lỗi trực tiếp</span>
                    </>
                  )}
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowReferenceAnswer(true)}
                  className="py-2.5 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Xem đáp án & Đối chiếu</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyAskGemini}
                  className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  {copiedPromptFlag ? (
                    <>
                      <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Đã copy lệnh!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy hỏi Gemini Plus</span>
                    </>
                  )}
                </button>
              </div>

              {aiGradingError && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{aiGradingError}</span>
                </div>
              )}

              {aiGradingResult && (
                <div className="rounded-2xl bg-violet-50/90 border border-violet-200 p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-violet-900">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    <span>Nhận xét từ Gemini AI</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                    {aiGradingResult.scoreSummary}
                  </p>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {aiGradingResult.errorAnalysis.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                  <div className="rounded-xl bg-white p-2.5 border border-violet-100 text-xs">
                    <span className="font-bold text-violet-700">
                      Gợi ý tự nhiên hơn:{' '}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {aiGradingResult.naturalSuggestion}
                    </span>
                  </div>
                </div>
              )}

              {showReferenceAnswer && (
                <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-4 space-y-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Đáp án chuẩn tự nhiên:
                    </p>
                    <p className="text-sm font-extrabold text-slate-900 mt-1">
                      {currentTransItem.referenceTranslation}
                    </p>
                    {currentTransItem.direction === 'VI_TO_EN' && (
                      <button
                        type="button"
                        onClick={() =>
                          speechService.speak(
                            currentTransItem.referenceTranslation,
                            { rate: 1}
                          )
                        }
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-indigo-600"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Nghe phát âm đáp án</span>
                      </button>
                    )}
                  </div>

                  {currentTransItem.alternativeTranslations.length > 0 && (
                    <div>
                      <p className="text-[11px] font-bold text-slate-600">
                        Cách diễn đạt tương đương:
                      </p>
                      <ul className="mt-1 space-y-1 text-xs text-slate-700 list-disc pl-4">
                        {currentTransItem.alternativeTranslations.map(
                          (alt, i) => (
                            <li key={i}>{alt}</li>
                          )
                        )}
                      </ul>
                    </div>
                  )}

                  <div className="rounded-xl bg-white/80 p-2.5 text-xs text-slate-700">
                    <span className="font-bold text-slate-900">Ghi chú: </span>
                    {currentTransItem.grammarNote}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleSelfAssessTranslation(false)}
                      className="py-2.5 px-3 rounded-xl bg-white border border-rose-200 text-rose-700 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-rose-50 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Cần ôn lại</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelfAssessTranslation(true)}
                      className="py-2.5 px-3 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-emerald-700 transition"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Đã hiểu / Đạt</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ================= PHÂN MỤC C: AI DECK GENERATOR (0 ĐỒNG) ================= */}
      {subTab === 'ai_generator' && (
        <section className="space-y-4">
          <div className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center">
                1
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">
                Tạo câu lệnh cho Gemini Plus
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Cấp độ mục tiêu
                </label>
                <select
                  value={genLevel}
                  onChange={(e) => setGenLevel(e.target.value as CEFRLevel)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  {LEVEL_OPTIONS.filter((o) => o.id !== 'ALL').map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Số lượng mỗi dạng
                </label>
                <select
                  value={genCount}
                  onChange={(e) => setGenCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  <option value={5}>5 câu / thẻ mỗi loại</option>
                  <option value={6}>6 câu / thẻ mỗi loại</option>
                  <option value={8}>8 câu / thẻ mỗi loại</option>
                  <option value={10}>10 câu / thẻ mỗi loại</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Chủ đề hoặc danh sách từ vựng muốn học
              </label>
              <input
                type="text"
                value={genTopic}
                onChange={(e) => setGenTopic(e.target.value)}
                placeholder="Ví dụ: Phỏng vấn IT, Gọi món ở nhà hàng, hoặc dán list từ..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={handleCopyGeneratorPrompt}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition"
            >
              {promptCopied ? (
                <>
                  <ClipboardCheck className="w-4 h-4 text-emerald-300" />
                  <span>Đã copy Prompt! Hãy dán sang tab Gemini Plus</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Tạo & Copy Prompt</span>
                </>
              )}
            </button>
          </div>

          <div className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center">
                2
              </span>
              <h3 className="text-sm font-extrabold text-slate-900">
                Dán kết quả từ Gemini vào ứng dụng
              </h3>
            </div>

            <textarea
              rows={5}
              value={rawJsonPaste}
              onChange={(e) => setRawJsonPaste(e.target.value)}
              placeholder='Dán toàn bộ đoạn mã JSON mà Gemini trả về vào đây (hệ thống tự lọc bỏ ký tự thừa)...'
              className="w-full rounded-xl border border-slate-200 focus:border-emerald-500 p-3 text-xs font-mono text-slate-800 focus:outline-none"
            />

            {importError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            {createdDeckSuccess && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Đã tạo bộ bài "{createdDeckSuccess.deck.title}"!
                  </span>
                </div>
                <p className="text-[11px] text-emerald-800">
                  Đã đồng bộ: <strong>{createdDeckSuccess.studyCount}</strong> thẻ Flashcard •{' '}
                  <strong>{createdDeckSuccess.fillCount}</strong> câu Điền từ •{' '}
                  <strong>{createdDeckSuccess.transCount}</strong> câu Dịch 2 chiều.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenDeckInFlashcard(createdDeckSuccess.deck.id)
                    }
                    className="py-2 px-3 rounded-xl bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 transition"
                  >
                    Học Flashcard ngay
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab('fill_blank')}
                    className="py-2 px-3 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-[11px] font-bold hover:bg-emerald-100 transition"
                  >
                    Làm bài Điền từ
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleParseAndImportDeck}
              disabled={!rawJsonPaste.trim()}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs flex items-center justify-center gap-2 transition"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Kiểm tra & Nhập vào app</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}