// src/components/DashboardTab.tsx
'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Flame,
  PenTool,
} from 'lucide-react';
import {
  CEFRLevel,
  Deck,
  FillBlankItem,
  StudyItem,
  TranslationItem,
  UserStats,
} from '@/types';

interface DashboardTabProps {
  decks: Deck[];
  studyItems: StudyItem[];
  fillBlankItems: FillBlankItem[];
  translationItems: TranslationItem[];
  stats: UserStats;
  onOpenDeck: (deckId: string) => void;
  onOpenExercises: () => void;
}

const LEVEL_FILTERS: { id: 'ALL' | CEFRLevel; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'DAILY_COMM', label: 'Giao tiếp hàng ngày' },
  { id: 'A1', label: 'A1' },
  { id: 'A2', label: 'A2' },
  { id: 'B1', label: 'B1' },
  { id: 'B2', label: 'B2' },
  { id: 'C1', label: 'C1' },
  { id: 'C2', label: 'C2' },
];

function getLevelBadge(level: CEFRLevel): { text: string; color: string } {
  switch (level) {
    case 'DAILY_COMM':
      return {
        text: 'Giao tiếp hàng ngày',
        color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'A1':
    case 'A2':
      return {
        text: level,
        color: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    case 'B1':
    case 'B2':
      return {
        text: level,
        color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      };
    default:
      return {
        text: level,
        color: 'bg-purple-50 text-purple-700 border-purple-200',
      };
  }
}
export function formatLevelBadge(level: CEFRLevel): string {
  return level === 'DAILY_COMM' ? 'Giao tiếp hàng ngày' : level;
}
export default function DashboardTab({
  decks,
  studyItems,
  fillBlankItems,
  translationItems,
  stats,
  onOpenDeck,
  onOpenExercises,
}: DashboardTabProps) {
  const [selectedLevel, setSelectedLevel] = useState<'ALL' | CEFRLevel>('ALL');

  const totalMastered = useMemo(
    () => studyItems.filter((item) => item.status === 'mastered').length,
    [studyItems]
  );

  const totalPercent =
    studyItems.length > 0
      ? Math.round((totalMastered / studyItems.length) * 100)
      : 0;

  const filteredDecks = useMemo(() => {
    if (selectedLevel === 'ALL') return decks;
    return decks.filter((d) => d.level === selectedLevel);
  }, [decks, selectedLevel]);

  return (
    <div className="space-y-5">
      {/* Thẻ tổng quan tiến độ & Streak */}
      <section className="rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 p-5 text-white shadow-lg shadow-indigo-200">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-indigo-100">
              Tiến độ tích lũy toàn hệ thống
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight">
                {totalPercent}%
              </span>
              <span className="text-xs text-indigo-100">
                ({totalMastered}/{studyItems.length} thẻ đã thuộc)
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-white/15 backdrop-blur-sm px-3 py-2 text-right border border-white/15">
            <div className="flex items-center justify-end gap-1 text-amber-300 font-bold text-sm">
              <Flame className="w-4 h-4 fill-amber-300" />
              <span>{stats.streakCount} ngày</span>
            </div>
            <p className="text-[11px] text-indigo-100 mt-0.5">
              {stats.todayCompleted
                ? 'Đã giữ chuỗi hôm nay!'
                : 'Học 1 thẻ hoặc 5 câu tập'}
            </p>
          </div>
        </div>

        <div className="mt-4 h-2 w-full rounded-full bg-black/20 overflow-hidden">
          <div
            className="h-full rounded-full bg-white transition-all duration-500"
            style={{ width: `${totalPercent}%` }}
          />
        </div>

        {/* Thống kê nhanh kho bài tập Sprint 2 */}
        <button
          type="button"
          onClick={onOpenExercises}
          className="mt-4 w-full flex items-center justify-between rounded-xl bg-white/12 hover:bg-white/20 transition px-3.5 py-2.5 text-left border border-white/15"
        >
          <div className="flex items-center gap-2 text-xs">
            <PenTool className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              Kho thực chiến: <strong>{fillBlankItems.length}</strong> câu điền từ •{' '}
              <strong>{translationItems.length}</strong> câu dịch 2 chiều
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-indigo-100 shrink-0" />
        </button>
      </section>

      {/* Bộ lọc trình độ */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">Lọc theo trình độ</h2>
          <span className="text-xs text-slate-400">
            {filteredDecks.length} bộ bài
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {LEVEL_FILTERS.map((filter) => {
            const active = selectedLevel === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setSelectedLevel(filter.id)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Danh sách bộ bài học */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>Bộ bài học của bạn</span>
          </h2>
          <span className="text-xs text-slate-400">Chạm để học ngay</span>
        </div>

        {filteredDecks.length === 0 ? (
          <div className="rounded-2xl bg-white p-6 text-center border border-slate-200/80 text-xs text-slate-500">
            Chưa có bộ bài nào ở cấp độ này. Bạn có thể tạo tự động bằng AI ở tab{' '}
            <strong>Luyện tập</strong>.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDecks.map((deck) => {
              const items = studyItems.filter((i) => i.deckId === deck.id);
              const mastered = items.filter((i) => i.status === 'mastered').length;
              const percent =
                items.length > 0 ? Math.round((mastered / items.length) * 100) : 0;
              const badge = getLevelBadge(deck.level);

              return (
                <button
                  key={deck.id}
                  type="button"
                  onClick={() => onOpenDeck(deck.id)}
                  className="w-full text-left rounded-2xl bg-white p-4 border border-slate-200/80 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <span
                        className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badge.color}`}
                      >
                        {badge.text}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">
                        {deck.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {deck.description}
                      </p>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 shrink-0 mt-1">
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-600 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        {mastered}/{items.length} đã thuộc
                      </span>
                      <span className="font-bold text-indigo-600">{percent}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}