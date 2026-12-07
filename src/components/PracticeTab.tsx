// src/components/PracticeTab.tsx
'use client';

import React, { useState } from 'react';
import {
  Headphones,
  Mic,
  ExternalLink,
  Plus,
  Trash2,
  Flame,
  CheckCircle2,
  X,
} from 'lucide-react';
import { CEFRLevel, PracticeLink, PracticeMode, UserStats } from '@/types';
import { formatLevelBadge } from './DashboardTab';

interface PracticeTabProps {
  links: PracticeLink[];
  stats: UserStats;
  onAddLink: (input: {
    mode: PracticeMode;
    title: string;
    url: string;
    level: CEFRLevel;
  }) => void;
  onDeleteLink: (linkId: string) => void;
  onCompletePracticeToday: () => void;
}

const LEVELS: CEFRLevel[] = ['DAILY_COMM', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export default function PracticeTab({
  links,
  stats,
  onAddLink,
  onDeleteLink,
  onCompletePracticeToday,
}: PracticeTabProps) {
  const [activeMode, setActiveMode] = useState<PracticeMode>('dictation');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);

  // State form thêm link mới
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [mode, setMode] = useState<PracticeMode>('dictation');
  const [level, setLevel] = useState<CEFRLevel>('B1');

  const filteredLinks = links.filter((link) => link.mode === activeMode);

  const handleOpenAddModal = () => {
    setMode(activeMode);
    setTitle('');
    setUrl('');
    setLevel('B1');
    setShowAddModal(true);
  };

  const handleCreateLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;

    onAddLink({
      mode,
      title,
      url,
      level,
    });

    setActiveMode(mode);
    setShowAddModal(false);
  };

  const handleClaimStreak = () => {
    onCompletePracticeToday();
    setCelebrationMsg(
      'Tuyệt vời! Bạn đã giữ vững chuỗi ngày học (Streak) hôm nay!'
    );
    setTimeout(() => {
      setCelebrationMsg(null);
    }, 4500);
  };

  return (
    <div className="space-y-4">
      {/* Thanh chuyển chế độ Dictation / Shadowing */}
      <div className="grid grid-cols-2 gap-1.5 bg-slate-200/80 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => {
            setActiveMode('dictation');
            setConfirmDeleteId(null);
          }}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition ${
            activeMode === 'dictation'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600'
          }`}
        >
          <Headphones className="w-4 h-4" />
          <span>Dictation (Chép chính tả)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveMode('shadowing');
            setConfirmDeleteId(null);
          }}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition ${
            activeMode === 'shadowing'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600'
          }`}
        >
          <Mic className="w-4 h-4" />
          <span>Shadowing (Nói nhại)</span>
        </button>
      </div>

      {/* Điểm chạm giữ chuỗi (Streak Action Card) */}
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-amber-950">
              Hoàn thành phiên luyện tập ngoài?
            </h2>
            <p className="text-xs text-amber-800/90 mt-0.5 leading-relaxed">
              Sau khi nghe chép hoặc nói nhại trên web bên dưới, bấm xác nhận để
              cộng chuỗi ngày học liên tiếp.
            </p>
          </div>
          <div className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-amber-200 text-amber-600 font-extrabold text-xs shrink-0">
            <Flame className="w-3.5 h-3.5 fill-amber-500" />
            <span>{stats.streakCount}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClaimStreak}
          className={`w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition active:scale-[0.98] min-h-[46px] ${
            stats.todayCompleted
              ? 'bg-emerald-600 text-white'
              : 'bg-amber-500 active:bg-amber-600 text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {stats.todayCompleted
              ? `Đã ghi nhận luyện tập hôm nay (Chuỗi ${stats.streakCount} ngày)`
              : `Tôi đã luyện ${
                  activeMode === 'dictation' ? 'Dictation' : 'Shadowing'
                } hôm nay`}
          </span>
        </button>

        {celebrationMsg && (
          <div className="bg-emerald-600 text-white text-xs font-semibold px-3 py-2.5 rounded-xl text-center animate-fade-in">
            {celebrationMsg}
          </div>
        )}
      </div>

      {/* Tiêu đề danh sách & Nút thêm link */}
      <div className="flex items-center justify-between pt-1">
        <h3 className="text-sm font-bold text-slate-800">
          Nguồn luyện {activeMode === 'dictation' ? 'Dictation' : 'Shadowing'} (
          {filteredLinks.length})
        </h3>
        <button
          type="button"
          onClick={handleOpenAddModal}
          className="flex items-center gap-1 bg-indigo-600 active:bg-indigo-700 text-white text-xs font-bold px-3 py-2 rounded-xl transition active:scale-95"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Thêm link mới</span>
        </button>
      </div>

      {/* Danh sách các thẻ liên kết web ngoài */}
      <div className="space-y-2.5">
        {filteredLinks.map((link) => {
          const isConfirming = confirmDeleteId === link.id;
          return (
            <div
              key={link.id}
              className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex items-center justify-between gap-3"
            >
              {/* Vùng chạm mở link tab mới */}
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-0 block active:opacity-75 transition"
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                    {formatLevelBadge(link.level)}
                  </span>
                  {link.isCustom && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      Tự thêm
                    </span>
                  )}
                </div>

                <h4 className="text-sm font-bold text-slate-900 leading-snug flex items-center gap-1.5">
                  <span className="truncate">{link.title}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                </h4>

                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  {link.url}
                </p>
              </a>

              {/* Nút xóa có xác nhận nhẹ tránh bấm nhầm */}
              <div className="shrink-0">
                {!isConfirming ? (
                  <button
                    type="button"
                    aria-label="Xóa liên kết"
                    onClick={() => setConfirmDeleteId(link.id)}
                    className="w-9 h-9 rounded-xl bg-slate-50 active:bg-rose-50 text-slate-400 active:text-rose-600 flex items-center justify-center transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteLink(link.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                    >
                      Xóa?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold"
                    >
                      Hủy
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal thêm link mới */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-slate-900">
                Thêm link luyện tập mới
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLink} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phân mục luyện tập
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('dictation')}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      mode === 'dictation'
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    Dictation
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('shadowing')}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      mode === 'shadowing'
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    Shadowing
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tên bài / Nguồn web <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: TED-Ed How sugar affects the brain"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Đường dẫn (URL) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Cấp độ phù hợp
                </label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as CEFRLevel)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white"
                >
                  {LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {formatLevelBadge(lvl)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white font-bold text-sm shadow-sm mt-2"
              >
                Lưu liên kết
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

