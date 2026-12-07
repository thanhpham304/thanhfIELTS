// src/types/index.ts
export type CEFRLevel = 'DAILY_COMM' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type StudyItemType = 'word' | 'sentence';

export type StudyItemStatus = 'new' | 'learning' | 'mastered';

export type VoiceAccent = 'en-US' | 'en-GB';

export type PracticeMode = 'dictation' | 'shadowing';

export type TranslationDirection = 'EN_TO_VI' | 'VI_TO_EN';

export interface Deck {
  id: string;
  title: string;
  level: CEFRLevel;
  description: string;
}

export interface StudyItem {
  id: string;
  deckId: string;
  itemType: StudyItemType;
  englishText: string;
  ipa: string;
  vietnameseMeaning: string;
  usageNote: string;
  status: StudyItemStatus;
}

export interface FillBlankItem {
  id: string;
  deckId: string;
  level: CEFRLevel;
  sentenceWithBlank: string;
  hint: string;
  correctAnswer: string;
  acceptedAnswers: string[];
  explanation: string;
  status?: StudyItemStatus;
}

export interface TranslationItem {
  id: string;
  deckId: string;
  level: CEFRLevel;
  direction: TranslationDirection;
  itemType: StudyItemType;
  sourceText: string;
  referenceTranslation: string;
  alternativeTranslations: string[];
  grammarNote: string;
  status?: StudyItemStatus;
}

export interface UserSettings {
  geminiApiKey: string;
  preferredAccent: VoiceAccent;
}

export interface PracticeLink {
  id: string;
  title: string;
  url: string;
  description?: string;
  mode: 'dictation' | 'shadowing';
  level: CEFRLevel;
  isCustom?: boolean;
}

export interface UserStats {
  streakCount: number;
  lastActiveDate: string;
  todayCompleted: boolean;
}

export interface GeneratedDeckPayload {
  deck: {
    title: string;
    level: CEFRLevel;
    description: string;
  };
  studyItems: Array<{
    itemType: StudyItemType;
    englishText: string;
    ipa: string;
    vietnameseMeaning: string;
    usageNote: string;
  }>;
  fillBlankItems: Array<{
    sentenceWithBlank: string;
    hint: string;
    correctAnswer: string;
    acceptedAnswers: string[];
    explanation: string;
  }>;
  translationItems: Array<{
    direction: TranslationDirection;
    itemType: StudyItemType;
    sourceText: string;
    referenceTranslation: string;
    alternativeTranslations: string[];
    grammarNote: string;
  }>;
}