// src/app/page.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  VoiceAccent,
} from '@/types';
import { storageService } from '@/lib/storage';
import { speechService } from '@/lib/speech';
import AppHeader from '@/components/AppHeader';
import BottomNav, { ActiveTab } from '@/components/BottomNav';
import DashboardTab from '@/components/DashboardTab';
import FlashcardTab from '@/components/FlashcardTab';
import ExercisesTab from '@/components/ExercisesTab';
import PracticeTab from '@/components/PracticeTab';
import DataBackupTab from '@/components/DataBackupTab';

export default function HomePage() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [accent, setAccent] = useState<VoiceAccent>('en-US');

  const [decks, setDecks] = useState<Deck[]>([]);
  const [studyItems, setStudyItems] = useState<StudyItem[]>([]);
  const [fillBlankItems, setFillBlankItems] = useState<FillBlankItem[]>([]);
  const [translationItems, setTranslationItems] = useState<TranslationItem[]>([]);
  const [practiceLinks, setPracticeLinks] = useState<PracticeLink[]>([]);
  const [userStats, setUserStats] = useState<UserStats>({
    streakCount: 0,
    lastActiveDate: '',
    todayCompleted: false,
  });
  const [userSettings, setUserSettings] = useState<UserSettings>({
    geminiApiKey: '',
    preferredAccent: 'en-US',
  });
  const [selectedDeckId, setSelectedDeckId] = useState<string>('');

  const loadAllFromStorage = useCallback(() => {
    storageService.ensureInitialized();
    const loadedDecks = storageService.getDecks();
    const loadedItems = storageService.getStudyItems();
    const loadedFillBlank = storageService.getFillBlankItems();
    const loadedTranslation = storageService.getTranslationItems();
    const loadedLinks = storageService.getPracticeLinks();
    const loadedStats = storageService.getUserStats();
    const loadedSettings = storageService.getUserSettings();

    setDecks(loadedDecks);
    setStudyItems(loadedItems);
    setFillBlankItems(loadedFillBlank);
    setTranslationItems(loadedTranslation);
    setPracticeLinks(loadedLinks);
    setUserStats(loadedStats);
    setUserSettings(loadedSettings);
    setAccent(loadedSettings.preferredAccent);
    speechService.setAccent(loadedSettings.preferredAccent);

    if (loadedDecks.length > 0) {
      setSelectedDeckId((prev) =>
        loadedDecks.some((d) => d.id === prev) ? prev : loadedDecks[0].id
      );
    }
  }, []);

  useEffect(() => {
    loadAllFromStorage();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    setIsHydrated(true);
  }, [loadAllFromStorage]);

  const overallProgress = useMemo(() => {
    if (studyItems.length === 0) return 0;
    const mastered = studyItems.filter((i) => i.status === 'mastered').length;
    return Math.round((mastered / studyItems.length) * 100);
  }, [studyItems]);

  const handleToggleAccent = () => {
    const next: VoiceAccent = accent === 'en-US' ? 'en-GB' : 'en-US';
    setAccent(next);
    speechService.setAccent(next);
    const updatedSettings = storageService.saveUserSettings({
      preferredAccent: next,
    });
    setUserSettings(updatedSettings);
  };

  const handleSaveApiKey = (newKey: string) => {
    const updatedSettings = storageService.saveUserSettings({
      geminiApiKey: newKey,
    });
    setUserSettings(updatedSettings);
  };

  const handleOpenDeck = (deckId: string) => {
    setSelectedDeckId(deckId);
    setActiveTab('flashcard');
  };

  const handleUpdateItemStatus = (itemId: string, status: StudyItemStatus) => {
    const updatedItems = storageService.updateStudyItemStatus(itemId, status);
    setStudyItems(updatedItems);
    setUserStats(storageService.getUserStats());
  };

  const handleAddNewItem = (input: {
    deckId: string;
    itemType: StudyItemType;
    englishText: string;
    ipa: string;
    vietnameseMeaning: string;
    usageNote: string;
  }) => {
    storageService.addStudyItem(input);
    setStudyItems(storageService.getStudyItems());
  };

  const handleUpdateFillBlankStatus = (
    itemId: string,
    status: StudyItemStatus
  ) => {
    const updated = storageService.updateFillBlankStatus(itemId, status);
    setFillBlankItems(updated);
  };

  const handleUpdateTranslationStatus = (
    itemId: string,
    status: StudyItemStatus
  ) => {
    const updated = storageService.updateTranslationStatus(itemId, status);
    setTranslationItems(updated);
  };

  const handleImportGeneratedDeck = (payload: GeneratedDeckPayload): Deck => {
    const createdDeck = storageService.importGeneratedDeck(payload);
    setDecks(storageService.getDecks());
    setStudyItems(storageService.getStudyItems());
    setFillBlankItems(storageService.getFillBlankItems());
    setTranslationItems(storageService.getTranslationItems());
    setSelectedDeckId(createdDeck.id);
    return createdDeck;
  };

  const handleAddPracticeLink = (input: {
    mode: PracticeMode;
    title: string;
    url: string;
    level: CEFRLevel;
  }) => {
    storageService.addPracticeLink(input);
    setPracticeLinks(storageService.getPracticeLinks());
  };

  const handleDeletePracticeLink = (linkId: string) => {
    const updated = storageService.deletePracticeLink(linkId);
    setPracticeLinks(updated);
  };

  const handleCompleteDailyGoal = () => {
    const updatedStats = storageService.recordDailyActivity();
    setUserStats(updatedStats);
  };

  return (
    <div className="min-h-dvh w-full max-w-[480px] mx-auto bg-slate-50 border-x border-slate-200/80 shadow-xl flex flex-col relative">
      <AppHeader
        stats={userStats}
        overallProgress={overallProgress}
        accent={accent}
        onToggleAccent={handleToggleAccent}
      />

      <main className="flex-1 px-4 pt-4 pb-28">
        {!isHydrated ? (
          <div className="py-20 text-center text-sm text-slate-400 font-medium">
            Đang tải dữ liệu học tập...
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardTab
                decks={decks}
                studyItems={studyItems}
                fillBlankItems={fillBlankItems}
                translationItems={translationItems}
                stats={userStats}
                onOpenDeck={handleOpenDeck}
                onOpenExercises={() => setActiveTab('exercises')}
              />
            )}

            {activeTab === 'flashcard' && (
              <FlashcardTab
                decks={decks}
                studyItems={studyItems}
                selectedDeckId={selectedDeckId}
                accent={accent}
                onSelectDeck={setSelectedDeckId}
                onUpdateStatus={handleUpdateItemStatus}
                onAddNewItem={handleAddNewItem}
              />
            )}

            {activeTab === 'exercises' && (
              <ExercisesTab
                decks={decks}
                fillBlankItems={fillBlankItems}
                translationItems={translationItems}
                geminiApiKey={userSettings.geminiApiKey}
                stats={userStats}
                onUpdateFillBlankStatus={handleUpdateFillBlankStatus}
                onUpdateTranslationStatus={handleUpdateTranslationStatus}
                onImportGeneratedDeck={handleImportGeneratedDeck}
                onCompleteExercisesGoal={handleCompleteDailyGoal}
                onOpenDeckInFlashcard={handleOpenDeck}
              />
            )}

            {activeTab === 'practice' && (
              <PracticeTab
                links={practiceLinks}
                stats={userStats}
                onAddLink={handleAddPracticeLink}
                onDeleteLink={handleDeletePracticeLink}
                onCompletePracticeToday={handleCompleteDailyGoal}
              />
            )}

            {activeTab === 'data' && (
              <DataBackupTab
                decks={decks}
                studyItems={studyItems}
                fillBlankItems={fillBlankItems}
                translationItems={translationItems}
                practiceLinks={practiceLinks}
                stats={userStats}
                geminiApiKey={userSettings.geminiApiKey}
                onSaveApiKey={handleSaveApiKey}
                onDataChanged={loadAllFromStorage}
              />
            )}
          </>
        )}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  );
}