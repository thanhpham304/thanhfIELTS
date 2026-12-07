// src/lib/storage.ts
import {
  CEFRLevel,
  Deck,
  FillBlankItem,
  GeneratedDeckPayload,
  PracticeLink,
  PracticeMode,
  StudyItem,
  StudyItemStatus,
  StudyItemType,
  TranslationItem,
  UserSettings,
  UserStats,
} from '@/types';
import {
  SEED_DECKS,
  SEED_FILL_BLANK_ITEMS,
  SEED_PRACTICE_LINKS,
  SEED_STUDY_ITEMS,
  SEED_TRANSLATION_ITEMS,
} from '@/data/seedData';

const KEYS = {
  DECKS: 'linguapocket_decks_v1',
  STUDY_ITEMS: 'linguapocket_study_items_v1',
  FILL_BLANK_ITEMS: 'linguapocket_fill_blank_v2',
  TRANSLATION_ITEMS: 'linguapocket_translation_v2',
  PRACTICE_LINKS: 'linguapocket_practice_links_v1',
  USER_STATS: 'linguapocket_user_stats_v1',
  USER_SETTINGS: 'linguapocket_user_settings_v2',
};

const DEFAULT_STATS: UserStats = {
  streakCount: 0,
  lastActiveDate: '',
  todayCompleted: false,
};

const DEFAULT_SETTINGS: UserSettings = {
  geminiApiKey: '',
  preferredAccent: 'en-US',
};

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export const storageService = {
  ensureInitialized(): void {
    if (typeof window === 'undefined') return;

    if (!window.localStorage.getItem(KEYS.DECKS)) {
      writeJson(KEYS.DECKS, SEED_DECKS);
    }
    if (!window.localStorage.getItem(KEYS.STUDY_ITEMS)) {
      writeJson(KEYS.STUDY_ITEMS, SEED_STUDY_ITEMS);
    }
    if (!window.localStorage.getItem(KEYS.FILL_BLANK_ITEMS)) {
      writeJson(KEYS.FILL_BLANK_ITEMS, SEED_FILL_BLANK_ITEMS);
    }
    if (!window.localStorage.getItem(KEYS.TRANSLATION_ITEMS)) {
      writeJson(KEYS.TRANSLATION_ITEMS, SEED_TRANSLATION_ITEMS);
    }
    if (!window.localStorage.getItem(KEYS.PRACTICE_LINKS)) {
      writeJson(KEYS.PRACTICE_LINKS, SEED_PRACTICE_LINKS);
    }
    if (!window.localStorage.getItem(KEYS.USER_STATS)) {
      writeJson(KEYS.USER_STATS, DEFAULT_STATS);
    } else {
      const stats = readJson<UserStats>(KEYS.USER_STATS, DEFAULT_STATS);
      const today = getTodayStr();
      const yesterday = getYesterdayStr();
      let updated = false;

      if (stats.lastActiveDate && stats.lastActiveDate !== today) {
        if (stats.todayCompleted) {
          stats.todayCompleted = false;
          updated = true;
        }
        if (stats.lastActiveDate !== yesterday && stats.streakCount > 0) {
          stats.streakCount = 0;
          updated = true;
        }
      }
      if (updated) {
        writeJson(KEYS.USER_STATS, stats);
      }
    }

    if (!window.localStorage.getItem(KEYS.USER_SETTINGS)) {
      writeJson(KEYS.USER_SETTINGS, DEFAULT_SETTINGS);
    }
  },

  getDecks(): Deck[] {
    return readJson<Deck[]>(KEYS.DECKS, SEED_DECKS);
  },

  getStudyItems(): StudyItem[] {
    return readJson<StudyItem[]>(KEYS.STUDY_ITEMS, SEED_STUDY_ITEMS);
  },

  getFillBlankItems(): FillBlankItem[] {
    return readJson<FillBlankItem[]>(KEYS.FILL_BLANK_ITEMS, SEED_FILL_BLANK_ITEMS);
  },

  getTranslationItems(): TranslationItem[] {
    return readJson<TranslationItem[]>(KEYS.TRANSLATION_ITEMS, SEED_TRANSLATION_ITEMS);
  },

  getPracticeLinks(): PracticeLink[] {
    return readJson<PracticeLink[]>(KEYS.PRACTICE_LINKS, SEED_PRACTICE_LINKS);
  },

  getUserStats(): UserStats {
    return readJson<UserStats>(KEYS.USER_STATS, DEFAULT_STATS);
  },

  getUserSettings(): UserSettings {
    return readJson<UserSettings>(KEYS.USER_SETTINGS, DEFAULT_SETTINGS);
  },

  saveUserSettings(partial: Partial<UserSettings>): UserSettings {
    const current = this.getUserSettings();
    const next: UserSettings = { ...current, ...partial };
    writeJson(KEYS.USER_SETTINGS, next);
    return next;
  },

  updateStudyItemStatus(itemId: string, status: StudyItemStatus): StudyItem[] {
    const items = this.getStudyItems();
    const next = items.map((item) =>
      item.id === itemId ? { ...item, status } : item
    );
    writeJson(KEYS.STUDY_ITEMS, next);
    if (status === 'mastered') {
      this.recordDailyActivity();
    }
    return next;
  },

  addStudyItem(input: {
    deckId: string;
    itemType: StudyItemType;
    englishText: string;
    ipa: string;
    vietnameseMeaning: string;
    usageNote: string;
  }): StudyItem[] {
    const items = this.getStudyItems();
    const newItem: StudyItem = {
      id: `custom-${Date.now()}`,
      deckId: input.deckId,
      itemType: input.itemType,
      englishText: input.englishText.trim(),
      ipa: input.ipa.trim() || '/.../',
      vietnameseMeaning: input.vietnameseMeaning.trim(),
      usageNote: input.usageNote.trim() || 'Thẻ cá nhân hóa.',
      status: 'new',
    };
    const next = [newItem, ...items];
    writeJson(KEYS.STUDY_ITEMS, next);
    return next;
  },

  updateFillBlankStatus(itemId: string, status: StudyItemStatus): FillBlankItem[] {
    const items = this.getFillBlankItems();
    const next = items.map((item) =>
      item.id === itemId ? { ...item, status } : item
    );
    writeJson(KEYS.FILL_BLANK_ITEMS, next);
    return next;
  },

  updateTranslationStatus(itemId: string, status: StudyItemStatus): TranslationItem[] {
    const items = this.getTranslationItems();
    const next = items.map((item) =>
      item.id === itemId ? { ...item, status } : item
    );
    writeJson(KEYS.TRANSLATION_ITEMS, next);
    return next;
  },

  /**
   * Nhập một bộ bài hoàn chỉnh từ AI Deck Generator (tạo Deck + StudyItems + FillBlankItems + TranslationItems)
   */
  importGeneratedDeck(payload: GeneratedDeckPayload): Deck {
    const stamp = Date.now();
    const deckId = `deck-ai-${stamp}`;

    const newDeck: Deck = {
      id: deckId,
      title: payload.deck.title,
      level: payload.deck.level,
      description: payload.deck.description,
    };

    const newStudyItems: StudyItem[] = payload.studyItems.map((item, idx) => ({
      id: `ai-fc-${stamp}-${idx}`,
      deckId,
      itemType: item.itemType,
      englishText: item.englishText,
      ipa: item.ipa,
      vietnameseMeaning: item.vietnameseMeaning,
      usageNote: item.usageNote,
      status: 'new',
    }));

    const newFillItems: FillBlankItem[] = payload.fillBlankItems.map((item, idx) => ({
      id: `ai-fb-${stamp}-${idx}`,
      deckId,
      level: payload.deck.level,
      sentenceWithBlank: item.sentenceWithBlank,
      hint: item.hint,
      correctAnswer: item.correctAnswer,
      acceptedAnswers: item.acceptedAnswers,
      explanation: item.explanation,
      status: 'new',
    }));

    const newTransItems: TranslationItem[] = payload.translationItems.map(
      (item, idx) => ({
        id: `ai-tr-${stamp}-${idx}`,
        deckId,
        level: payload.deck.level,
        direction: item.direction,
        itemType: item.itemType,
        sourceText: item.sourceText,
        referenceTranslation: item.referenceTranslation,
        alternativeTranslations: item.alternativeTranslations,
        grammarNote: item.grammarNote,
        status: 'new',
      })
    );

    writeJson(KEYS.DECKS, [newDeck, ...this.getDecks()]);
    writeJson(KEYS.STUDY_ITEMS, [...newStudyItems, ...this.getStudyItems()]);
    writeJson(KEYS.FILL_BLANK_ITEMS, [...newFillItems, ...this.getFillBlankItems()]);
    writeJson(KEYS.TRANSLATION_ITEMS, [...newTransItems, ...this.getTranslationItems()]);

    return newDeck;
  },

  addPracticeLink(input: {
    mode: PracticeMode;
    title: string;
    url: string;
    level: CEFRLevel;
  }): PracticeLink[] {
    const links = this.getPracticeLinks();
    const newLink: PracticeLink = {
      id: `link-${Date.now()}`,
      mode: input.mode,
      title: input.title.trim(),
      url: input.url.trim(),
      level: input.level,
    };
    const next = [newLink, ...links];
    writeJson(KEYS.PRACTICE_LINKS, next);
    return next;
  },

  deletePracticeLink(linkId: string): PracticeLink[] {
    const links = this.getPracticeLinks();
    const next = links.filter((l) => l.id !== linkId);
    writeJson(KEYS.PRACTICE_LINKS, next);
    return next;
  },

  recordDailyActivity(): UserStats {
    const stats = this.getUserStats();
    const today = getTodayStr();
    const yesterday = getYesterdayStr();

    if (stats.lastActiveDate === today && stats.todayCompleted) {
      return stats;
    }

    let nextStreak = 1;
    if (stats.lastActiveDate === yesterday || stats.lastActiveDate === today) {
      nextStreak = Math.max(1, stats.streakCount + (stats.lastActiveDate === today ? 0 : 1));
    }

    const updated: UserStats = {
      streakCount: nextStreak,
      lastActiveDate: today,
      todayCompleted: true,
    };
    writeJson(KEYS.USER_STATS, updated);
    return updated;
  },

  exportFullBackup(): string {
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      decks: this.getDecks(),
      studyItems: this.getStudyItems(),
      fillBlankItems: this.getFillBlankItems(),
      translationItems: this.getTranslationItems(),
      practiceLinks: this.getPracticeLinks(),
      userStats: this.getUserStats(),
    };
    return JSON.stringify(payload, null, 2);
  },

  importFullBackup(rawJson: string): void {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('File sao lưu không đúng định dạng JSON.');
    }
    if (!Array.isArray(parsed.decks) || !Array.isArray(parsed.studyItems)) {
      throw new Error('File sao lưu thiếu dữ liệu bộ bài hoặc thẻ học.');
    }

    writeJson(KEYS.DECKS, parsed.decks);
    writeJson(KEYS.STUDY_ITEMS, parsed.studyItems);

    if (Array.isArray(parsed.fillBlankItems)) {
      writeJson(KEYS.FILL_BLANK_ITEMS, parsed.fillBlankItems);
    }
    if (Array.isArray(parsed.translationItems)) {
      writeJson(KEYS.TRANSLATION_ITEMS, parsed.translationItems);
    }
    if (Array.isArray(parsed.practiceLinks)) {
      writeJson(KEYS.PRACTICE_LINKS, parsed.practiceLinks);
    }
    if (parsed.userStats && typeof parsed.userStats === 'object') {
      writeJson(KEYS.USER_STATS, parsed.userStats);
    }
  },

  resetToDefault(): void {
    writeJson(KEYS.DECKS, SEED_DECKS);
    writeJson(KEYS.STUDY_ITEMS, SEED_STUDY_ITEMS);
    writeJson(KEYS.FILL_BLANK_ITEMS, SEED_FILL_BLANK_ITEMS);
    writeJson(KEYS.TRANSLATION_ITEMS, SEED_TRANSLATION_ITEMS);
    writeJson(KEYS.PRACTICE_LINKS, SEED_PRACTICE_LINKS);
    writeJson(KEYS.USER_STATS, DEFAULT_STATS);
  },
};