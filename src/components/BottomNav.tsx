// src/components/BottomNav.tsx
'use client';

import React from 'react';
import {
  Database,
  Headphones,
  Layers,
  LayoutGrid,
  PenTool,
} from 'lucide-react';

export type ActiveTab =
  | 'dashboard'
  | 'flashcard'
  | 'exercises'
  | 'practice'
  | 'data';

interface BottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutGrid },
  { id: 'flashcard', label: 'Flashcard', icon: Layers },
  { id: 'exercises', label: 'Luyện tập', icon: PenTool },
  { id: 'practice', label: 'Nghe & Nhại', icon: Headphones },
  { id: 'data', label: 'Dữ liệu', icon: Database },
];

export default function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-30 bg-white/95 backdrop-blur-md border-t border-x border-slate-200 px-1.5 py-1.5 shadow-[0_-4px_20px_-4px_rgba(15,23,42,0.06)]">
      <div className="grid grid-cols-5 gap-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-all ${
                isActive
                  ? 'bg-indigo-50 text-indigo-600 font-semibold'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Icon
                className={`w-5 h-5 mb-1 ${
                  isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'
                }`}
              />
              <span className="text-[10.5px] leading-none tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}