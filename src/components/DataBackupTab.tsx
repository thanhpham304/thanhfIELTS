// src/components/DataBackupTab.tsx
'use client';

import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Deck,
  FillBlankItem,
  PracticeLink,
  StudyItem,
  TranslationItem,
  UserStats,
} from '@/types';
import { storageService } from '@/lib/storage';

interface DataBackupTabProps {
  decks: Deck[];
  studyItems: StudyItem[];
  fillBlankItems: FillBlankItem[];
  translationItems: TranslationItem[];
  practiceLinks: PracticeLink[];
  stats: UserStats;
  geminiApiKey: string;
  onSaveApiKey: (newKey: string) => void;
  onDataChanged: () => void;
}

export default function DataBackupTab({
  decks,
  studyItems,
  fillBlankItems,
  translationItems,
  practiceLinks,
  stats,
  geminiApiKey,
  onSaveApiKey,
  onDataChanged,
}: DataBackupTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSaveKeySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveApiKey(keyInput.trim());
    setStatusMessage({
      type: 'success',
      text: keyInput.trim()
        ? 'Đã lưu Gemini API Key cục bộ trên trình duyệt. Nút chấm lỗi AI trực tiếp đã được kích hoạt!'
        : 'Đã xóa API Key. Ứng dụng đang chạy ở chế độ Offline mặc định.',
    });
  };

  const handleClearKey = () => {
    setKeyInput('');
    onSaveApiKey('');
    setStatusMessage({
      type: 'success',
      text: 'Đã xóa Gemini API Key khỏi trình duyệt.',
    });
  };

  const handleExportJson = () => {
    const jsonStr = storageService.exportFullBackup();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `linguapocket-backup-${dateTag}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setStatusMessage({
      type: 'success',
      text: 'Đã xuất file sao lưu JSON bao gồm toàn bộ thẻ học và bài tập.',
    });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        storageService.importFullBackup(String(reader.result || ''));
        onDataChanged();
        setStatusMessage({
          type: 'success',
          text: 'Khôi phục dữ liệu thành công!',
        });
      } catch (err: unknown) {
        setStatusMessage({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Không thể đọc file sao lưu này.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetAll = () => {
    const confirmed = window.confirm(
      'Bạn có chắc muốn khôi phục về dữ liệu mẫu ban đầu? Toàn bộ thẻ tự tạo và tiến độ hiện tại sẽ bị đặt lại.'
    );
    if (!confirmed) return;

    storageService.resetToDefault();
    onDataChanged();
    setStatusMessage({
      type: 'success',
      text: 'Đã khôi phục dữ liệu mặc định của hệ thống.',
    });
  };

  return (
    <div className="space-y-4">
      {statusMessage && (
        <div
          className={`rounded-2xl p-3.5 text-xs font-semibold border flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Khu vực Cấu hình AI Chấm bài (Tùy chọn) */}
      <section className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Cấu hình AI Chấm bài (Tùy chọn)
              </h2>
              <p className="text-[11px] text-slate-500">
                Mở khóa nút chấm sửa lỗi trực tiếp trong bài Dịch
              </p>
            </div>
          </div>
          {geminiApiKey.trim() && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Đang bật
            </span>
          )}
        </div>

        <form onSubmit={handleSaveKeySubmit} className="space-y-2.5">
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Dán Gemini API Key (AIzaSy...) vào đây"
              autoComplete="off"
              className="w-full rounded-xl border border-slate-200 focus:border-indigo-500 pl-3.5 pr-10 py-2.5 text-xs font-mono text-slate-800 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label="Hiện hoặc ẩn API Key"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            >
              {showKey ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition"
            >
              Lưu API Key
            </button>
            {geminiApiKey.trim() && (
              <button
                type="button"
                onClick={handleClearKey}
                className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs inline-flex items-center gap-1 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa Key</span>
              </button>
            )}
          </div>
        </form>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-[11px] text-slate-600 space-y-1">
          <p className="flex items-center gap-1.5 font-semibold text-slate-700">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              Lấy Key miễn phí tại Google AI Studio. Key chỉ lưu cục bộ trên trình duyệt của bạn.
            </span>
          </p>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-indigo-600 font-bold hover:underline"
          >
            <span>Mở Google AI Studio lấy Key miễn phí</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </section>

      {/* Thống kê dữ liệu lưu trữ */}
      <section className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-4">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">
            Sao lưu & Di chuyển dữ liệu (JSON)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Xuất toàn bộ tiến độ để đồng bộ sang điện thoại hoặc máy tính khác.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-500">Bộ bài & Flashcard</p>
            <p className="text-base font-extrabold text-slate-900 mt-0.5">
              {decks.length} bộ • {studyItems.length} thẻ
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-500">Điền từ & Dịch 2 chiều</p>
            <p className="text-base font-extrabold text-slate-900 mt-0.5">
              {fillBlankItems.length} + {translationItems.length} câu
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-500">Link Nghe & Nhại</p>
            <p className="text-base font-extrabold text-slate-900 mt-0.5">
              {practiceLinks.length} liên kết
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-500">Chuỗi ngày học</p>
            <p className="text-base font-extrabold text-amber-600 mt-0.5">
              {stats.streakCount} ngày
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="py-3 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <Download className="w-4 h-4" />
            <span>Xuất file JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-3 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <Upload className="w-4 h-4" />
            <span>Nhập file JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleResetAll}
            className="w-full py-2.5 px-3 rounded-xl text-rose-600 hover:bg-rose-50 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục dữ liệu mẫu mặc định</span>
          </button>
        </div>
      </section>
    </div>
  );
}