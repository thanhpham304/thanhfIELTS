// src/components/AppHeader.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { Flame, Moon, Sparkles, Sun } from 'lucide-react';
import { UserStats, VoiceAccent } from '@/types';

interface AppHeaderProps {
  stats: UserStats;
  overallProgress: number;
  accent: VoiceAccent;
  onToggleAccent: () => void;
}

export default function AppHeader({
  stats,
  overallProgress,
  accent,
  onToggleAccent,
}: AppHeaderProps) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  const handleToggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem('thanhfielts_theme', nextDark ? 'dark' : 'light');
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', nextDark ? '#0f172a' : '#ffffff');
    }
  };

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 py-3 transition-colors duration-200">
      <div className="flex items-center justify-between gap-2">
        {/* Logo & Tên ứng dụng */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 truncate">
              thanhfIELTS
            </h1>
            <p className="text-[11px] text-slate-500 truncate">
              Thuộc {overallProgress}% toàn bộ
            </p>
          </div>
        </div>

        {/* Cụm công cụ: Sáng/Tối + US/UK + Tiến độ + Streak */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleTheme}
            title={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
            aria-label="Chuyển đổi giao diện Sáng / Tối"
            className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-600 hover:border-indigo-400 transition"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleAccent}
            title="Chuyển giọng đọc Anh-Mỹ (US) / Anh-Anh (UK)"
            className="inline-flex items-center rounded-xl bg-slate-100 p-0.5 border border-slate-200/80 text-[11px] font-extrabold transition hover:border-indigo-300"
          >
            <span
              className={`px-2 py-1 rounded-lg transition ${
                accent === 'en-US'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-400'
              }`}
            >
              US
            </span>
            <span
              className={`px-2 py-1 rounded-lg transition ${
                accent === 'en-GB'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-400'
              }`}
            >
              UK
            </span>
          </button>

          <span className="hidden min-[390px]:inline-flex px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-extrabold">
            {overallProgress}%
          </span>

          <div
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-extrabold ${
              stats.todayCompleted
                ? 'bg-amber-50 border-amber-200 text-amber-600'
                : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            <Flame
              className={`w-3.5 h-3.5 ${
                stats.todayCompleted ? 'fill-amber-500 text-amber-500' : ''
              }`}
            />
            <span>{stats.streakCount}</span>
          </div>
        </div>
      </div>
    </header>
  );
}