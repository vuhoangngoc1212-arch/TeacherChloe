/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  authService, 
  MOCK_USERS, 
  MOCK_PROGRESS 
} from './services/authService';
import { vocabularyService, MOCK_VOCABULARY } from './services/vocabularyService';
import { homeworkService } from './services/homeworkService';
import { googleSheetsService } from './services/googleSheetsService';
import { speechService, PronunciationResult } from './services/speechService';
import { appConfig } from './config/appConfig';
import { checkRewards, calculateLevel, getXpRequiredForNextLevel, PLATFORM_BADGES } from './gamification/rules';

import { Card } from './components/ui/Card';
import { Button } from './components/ui/Button';
import { Badge } from './components/ui/Badge';
import { ProgressRing } from './components/ui/ProgressRing';
import { ThemeAccent, getThemeClasses } from './components/ui/themeHelper';
import { CowGraduationCap } from './components/ui/CowGraduationCap';
import { CuteSticker } from './components/ui/CuteSticker';

import { 
  BookOpen, 
  Award, 
  Flame, 
  CheckCircle, 
  AlertTriangle, 
  Plus, 
  RefreshCw, 
  Volume2, 
  Mic, 
  GraduationCap, 
  LogOut, 
  User, 
  ChevronRight, 
  Send, 
  Check, 
  RotateCcw, 
  FileText,
  Settings,
  HelpCircle,
  Layers,
  Sparkles
} from 'lucide-react';

export default function App() {
  // Authentication & session state
  const [currentUser, setCurrentUser] = useState(authService.getCurrentUser());
  const [loginEmail, setLoginEmail] = useState('');
  const [loginRole, setLoginRole] = useState<'student' | 'teacher'>('student');
  const [loginError, setLoginError] = useState('');
  
  // Custom sign-up state
  const [showSignup, setShowSignup] = useState(false);
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupAccent, setSignupAccent] = useState<'pink' | 'blue' | 'green' | 'yellow'>('blue');

  // Database core elements
  const [vocabulary, setVocabulary] = useState<any[]>([]);
  const [homework, setHomework] = useState<any[]>([]);
  const [studentProgress, setStudentProgress] = useState<any>(null);
  const [allStudents, setAllStudents] = useState<any[]>([]);

  // Sub-view selectors
  const [activeLesson, setActiveLesson] = useState<string>('lesson-01');
  const [activeTab, setActiveTab] = useState<'learn' | 'homework' | 'badges' | 'quests'>('learn');

  // Speech practice modal / trigger state
  const [practiceWord, setPracticeWord] = useState<any | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [pronunciationResult, setPronunciationResult] = useState<PronunciationResult | null>(null);
  const [micStatus, setMicStatus] = useState<'idle' | 'listening' | 'completed'>('idle');

  // Teacher tools state
  const [customSheetId, setCustomSheetId] = useState(appConfig.googleSheets.sheetId);
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{ type: 'success' | 'error' | null; text: string }>({ type: null, text: '' });
  const [selectedReviewTask, setSelectedReviewTask] = useState<any | null>(null);
  const [teacherScoreInput, setTeacherScoreInput] = useState<number>(85);
  const [teacherFeedbackInput, setTeacherFeedbackInput] = useState('');
  
  // Word focus index for Blackboard chalkboard view
  const [focusWordIndex, setFocusWordIndex] = useState(0);

  // Manual word creation
  const [newWord, setNewWord] = useState({
    word: '',
    ipa: '',
    meaning: '',
    example: '',
    translation: '',
    lessonId: 'lesson-01',
    difficulty: 'easy' as 'easy' | 'medium' | 'hard'
  });

  // Weak words tracking from speech record trials (persisted in session)
  const [weakWords, setWeakWords] = useState<Record<string, number>>({});

  // TASK 1: Google Sheets Synchronize Target state & Progress bar
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [selectedSyncTargets, setSelectedSyncTargets] = useState<string[]>(['student-linh', 'student-minh', 'student-alex']);
  const [syncPercentage, setSyncPercentage] = useState<number>(0);
  const [syncProgressText, setSyncProgressText] = useState<string>('');

  // TASK 2: Easy-score Fast Quiz state
  const [quizQuestion, setQuizQuestion] = useState<any | null>(null);
  const [quizAnswered, setQuizAnswered] = useState<boolean>(false);
  const [quizFeedback, setQuizFeedback] = useState<{ isCorrect: boolean; text: string } | null>(null);
  const [celebrateEffect, setCelebrateEffect] = useState<boolean>(false);

  // TASK 3: Centralized Submission Dashboard filtering & sorting state
  const [subFilterStudent, setSubFilterStudent] = useState<string>('all');
  const [subFilterStatus, setSubFilterStatus] = useState<string>('all');
  const [subSortBy, setSubSortBy] = useState<'date-desc' | 'date-asc' | 'score-desc'>('date-desc');
  const [subSearchQuery, setSubSearchQuery] = useState<string>('');

  // Feature Flag switches
  const [useMockData, setUseMockData] = useState(appConfig.features.useMockData);

  // Sync session auth on mount
  useEffect(() => {
    const unsub = authService.subscribe((user) => {
      setCurrentUser(user);
      if (user) {
        // Reset sub tab
        setActiveTab('learn');
      }
    });
    return () => unsub();
  }, []);

  // Fetch data on login or mock state change
  useEffect(() => {
    if (currentUser) {
      loadData();
    }
  }, [currentUser, useMockData]);

  const loadData = async () => {
    try {
      // 1. Get vocab
      const items = await vocabularyService.getVocabulary();
      setVocabulary(items);

      // 2. Get homework assignments
      if (currentUser?.role === 'student') {
        const studentTasks = await homeworkService.getHomework(currentUser.id);
        setHomework(studentTasks);

        const prog = await vocabularyService.getStudentProgress(currentUser.id);
        setStudentProgress(prog);
      } else {
        // Teacher sees all
        const allTasks = await homeworkService.getHomework();
        setHomework(allTasks);
        setAllStudents(MOCK_USERS.filter(u => u.role === 'student'));
      }
    } catch (e) {
      console.error("Data syncing failed:", e);
    }
  };

  // Perform custom login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      await authService.login(loginEmail || 'linh@tutoring.com', loginRole);
    } catch (err: any) {
      setLoginError(err.message || 'Incorrect credentials or credentials error.');
    }
  };

  // Handle new student signup
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!signupName || !signupEmail) {
      setLoginError('Please fill out all required signup details.');
      return;
    }
    try {
      await authService.signupStudent(signupName, signupEmail, signupAccent);
      setShowSignup(false);
    } catch (err: any) {
      setLoginError(err.message || 'Signup failed.');
    }
  };

  // Switch students or teachers globally for instant review testing
  const quickSwitchProfile = async (u: any) => {
    await authService.logout();
    setLoginEmail(u.id.includes('teacher') ? 'teacher@tutoring.com' : `${u.name.toLowerCase().replace(/\s+/g, '')}@tutoring.com`);
    setLoginRole(u.role);
    await authService.login(u.id, u.role);
  };

  // Trigger TTS speech guide
  const handleSoundPlayback = async (word: string) => {
    await speechService.speak(word);
  };

  // Pronunciation analyzer triggered by mic button click
  const handleListenPractice = async () => {
    if (!practiceWord) return;
    setIsListening(true);
    setMicStatus('listening');
    setPronunciationResult(null);

    try {
      const result = await speechService.recognizeSpeech(practiceWord.word);
      setPronunciationResult(result);
      setMicStatus('completed');

      // Update weak words if score is low
      if (result.score < 75) {
        setWeakWords(prev => ({ ...prev, [practiceWord.word]: result.score }));
      } else {
        // Remove from weak words if they improved
        setWeakWords(prev => {
          const updated = { ...prev };
          delete updated[practiceWord.word];
          return updated;
        });
      }

      // If gamification is enabled, award XP on student dashboard
      if (currentUser && studentProgress && result.isMatch) {
        // Award 25 XP for successful pronunciation
        const earnedXp = Math.round(result.score / 4);
        const rewards = checkRewards(
          studentProgress.xp,
          earnedXp,
          studentProgress.streak,
          studentProgress.unlockedBadges,
          true
        );

        const newBadgesList = [...studentProgress.unlockedBadges, ...rewards.badgesUnlocked];
        const updatedProg = {
          ...studentProgress,
          xp: studentProgress.xp + earnedXp,
          unlockedBadges: newBadgesList
        };

        await vocabularyService.updateProgress(currentUser.id, updatedProg);
        setStudentProgress(updatedProg);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsListening(false);
    }
  };

  // Submit Homework answers from student
  const handleStudentSubmitHomework = async (taskId: string, answers: string[]) => {
    try {
      const updated = await homeworkService.submitHomework(taskId, answers);
      
      // Update local task stack
      setHomework(prev => prev.map(h => h.id === taskId ? updated : h));

      // Award 50 XP for submission
      if (currentUser && studentProgress) {
        const rewards = checkRewards(
          studentProgress.xp,
          50,
          studentProgress.streak,
          studentProgress.unlockedBadges,
          false
        );

        const updatedProg = {
          ...studentProgress,
          xp: studentProgress.xp + 50,
          unlockedBadges: [...studentProgress.unlockedBadges, ...rewards.badgesUnlocked]
        };
        await vocabularyService.updateProgress(currentUser.id, updatedProg);
        setStudentProgress(updatedProg);
      }
    } catch (err) {
      console.error("Homework submit error:", err);
    }
  };

  // Teacher rates homework
  const handleTeacherSubmitGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReviewTask) return;

    try {
      const updated = await homeworkService.gradeHomework(
        selectedReviewTask.id,
        teacherScoreInput,
        teacherFeedbackInput
      );

      // Reward student for graded work
      const targetStudent = allStudents.find(std => std.id === selectedReviewTask.studentId);
      if (targetStudent) {
        const studentProg = await vocabularyService.getStudentProgress(selectedReviewTask.studentId);
        const earnedXp = Math.round(teacherScoreInput);
        const newXp = studentProg.xp + earnedXp;

        await vocabularyService.updateProgress(selectedReviewTask.studentId, {
          ...studentProg,
          xp: newXp
        });
      }

      setHomework(prev => prev.map(h => h.id === selectedReviewTask.id ? updated : h));
      setSelectedReviewTask(null);
      setTeacherFeedbackInput('');
      setTeacherScoreInput(85);
      
      // Reload overview scores
      loadData();
    } catch (err) {
      console.error("Teacher grade failed:", err);
    }
  };

  // Sheet Synchronization and Target Routing modal routines
  const triggerOpenSyncModal = () => {
    setSyncPercentage(0);
    setSyncProgressText('');
    setSyncStatus({ type: null, text: '' });
    setShowSyncModal(true);
  };

  const handleStartSheetSync = async () => {
    setSyncLoading(true);
    setSyncPercentage(0);
    setSyncProgressText('Connecting with Google Sheets visualization query framework...');
    setSyncStatus({ type: null, text: '' });
    
    try {
      const response = await googleSheetsService.executeSheetToFirestoreSync(
        customSheetId,
        selectedSyncTargets,
        (processed, total) => {
          const pct = total > 0 ? Math.round((processed / total) * 100) : 100;
          setSyncPercentage(pct);
          setSyncProgressText(`Processing cell blocks: synchronizing rows [${processed}/${total}] (${pct}%)...`);
        }
      );

      // Reload global vocabulary
      const updatedVocabs = await vocabularyService.getVocabulary();
      setVocabulary(updatedVocabs);
      
      setSyncStatus({ 
        type: 'success', 
        text: `Deploy Success! Sorted and filtered ${response.allCount} rows of spreadsheets. Deployed ${response.changedCount} updated/new vocabulary items directly to ${selectedSyncTargets.length} selected student profiles!` 
      });
      setSyncProgressText(`Deploy complete! Registered ${response.changedCount} edits successfully. Close page to review.`);
      setSyncPercentage(100);
    } catch (e: any) {
      console.error(e);
      setSyncStatus({ 
        type: 'error', 
        text: `Sync Failure: ${e.message || "Ensure column formatting matches the defined metadata grid and the cells are viewable publicly."}` 
      });
      setSyncProgressText('Synchronization process halted due to sheet lookup timeouts.');
    } finally {
      setSyncLoading(false);
    }
  };

  // TASK 2: Automated "Easy-Score" Fast Quiz Engine
  const generateEasyQuiz = (vocabList: any[]) => {
    if (!vocabList || vocabList.length === 0) {
      setQuizQuestion(null);
      return;
    }
    
    // Pick a random word from the pool
    const targetIdx = Math.floor(Math.random() * vocabList.length);
    const targetWord = vocabList[targetIdx];
    
    // Pick random question type
    const types: ('mc' | 'tf' | 'fitb')[] = ['mc', 'tf', 'fitb'];
    const availableTypes = types.filter(t => t !== 'fitb' || !!targetWord.example);
    const qType = availableTypes[Math.floor(Math.random() * availableTypes.length)] || 'mc';
    
    let questionData: any = {
      type: qType,
      word: targetWord,
    };
    
    if (qType === 'mc') {
      const distractors = vocabList
        .filter(v => v.word !== targetWord.word)
        .map(v => v.translation || v.meaning);
      
      const shuffledDistractors = distractors.sort(() => 0.5 - Math.random()).slice(0, 3);
      const correctAnswer = targetWord.translation || targetWord.meaning;
      const choices = [correctAnswer, ...shuffledDistractors].sort(() => 0.5 - Math.random());
      
      questionData.prompt = `What is the correct meaning/translation of the word "${targetWord.word}"?`;
      questionData.choices = choices;
      questionData.correctAnswer = correctAnswer;
    } else if (qType === 'tf') {
      const isMatching = Math.random() > 0.5;
      let questionMeaning = targetWord.translation || targetWord.meaning;
      
      if (!isMatching && vocabList.length > 1) {
        const otherWord = vocabList.find(v => v.word !== targetWord.word);
        if (otherWord) questionMeaning = otherWord.translation || otherWord.meaning;
      }
      
      questionData.prompt = `Check answer! Does "${targetWord.word}" mean "${questionMeaning}"?`;
      questionData.correctAnswer = isMatching ? "true" : "false";
    } else if (qType === 'fitb') {
      const regex = new RegExp(`\\b${targetWord.word}\\b`, 'gi');
      const blankedSentence = targetWord.example.replace(regex, '_______');
      
      const distractors = vocabList
        .filter(v => v.word !== targetWord.word)
        .map(v => v.word);
      const shuffledDistractors = distractors.sort(() => 0.5 - Math.random()).slice(0, 2);
      const wordBank = [targetWord.word, ...shuffledDistractors].sort(() => 0.5 - Math.random());
      
      questionData.prompt = `Complete the blank spot: "${blankedSentence}"`;
      questionData.correctAnswer = targetWord.word;
      questionData.wordBank = wordBank;
    }
    
    setQuizQuestion(questionData);
    setQuizAnswered(false);
    setQuizFeedback(null);
  };

  const handleQuizAnswer = async (selectedAnswer: string) => {
    if (quizAnswered || !quizQuestion) return;
    setQuizAnswered(true);
    
    const isCorrect = selectedAnswer.toLowerCase() === quizQuestion.correctAnswer.toLowerCase();
    
    if (isCorrect) {
      setQuizFeedback({
        isCorrect: true,
        text: "Bingo! Sparkling answer, you earned +15 EXP! 💖🌈✨"
      });
      setCelebrateEffect(true);
      setTimeout(() => setCelebrateEffect(false), 2400);
      
      if (currentUser) {
        const updatedXp = currentUser.xp + 15;
        const currentProg = await vocabularyService.getStudentProgress(currentUser.id);
        const nextXp = currentProg.xp + 15;
        
        await vocabularyService.updateProgress(currentUser.id, {
          ...currentProg,
          xp: nextXp
        });
        
        setCurrentUser(prev => prev ? {
          ...prev,
          xp: updatedXp,
          level: Math.floor(updatedXp / 250) + 1
        } : null);
        
        setAllStudents(prev => prev.map(s => s.id === currentUser.id ? {
          ...s,
          xp: updatedXp,
          level: Math.floor(updatedXp / 250) + 1
        } : s));
      }
    } else {
      setQuizFeedback({
        isCorrect: false,
        text: `Oh! Not quite. The correct choice was "${quizQuestion.correctAnswer}". Let's practice once again! 🌸`
      });
    }
  };

  // TASK 3: Consolidated sorting and filtering state machine
  const getFilteredSubmissions = () => {
    let result = [...homework];
    
    if (subFilterStudent !== 'all') {
      result = result.filter(h => h.studentId === subFilterStudent);
    }
    
    if (subFilterStatus !== 'all') {
      result = result.filter(h => h.status === subFilterStatus);
    }

    if (subSearchQuery.trim()) {
      const q = subSearchQuery.toLowerCase();
      result = result.filter(h => {
        const student = MOCK_USERS.find(u => u.id === h.studentId);
        return (
          h.title.toLowerCase().includes(q) ||
          student?.name.toLowerCase().includes(q)
        );
      });
    }
    
    result.sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      
      if (subSortBy === 'date-desc') {
        return timeB - timeA;
      } else if (subSortBy === 'date-asc') {
        return timeA - timeB;
      } else if (subSortBy === 'score-desc') {
        const scoreA = a.score || 0;
        const scoreB = b.score || 0;
        return scoreB - scoreA;
      }
      return 0;
    });
    
    return result;
  };

  // Adding manual individual card
  const handleCreateWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.word || !newWord.meaning) return;

    try {
      const created = await vocabularyService.addVocabularyItem(newWord);
      setVocabulary(prev => [created, ...prev]);
      setNewWord({
        word: '',
        ipa: '',
        meaning: '',
        example: '',
        translation: '',
        lessonId: 'lesson-01',
        difficulty: 'easy'
      });
    } catch (err) {
      console.error("Create card error:", err);
    }
  };

  // Purging / Reset vocabulary
  const handleWipeVocabulary = async () => {
    const original = await vocabularyService.resetToDefaultSample();
    setVocabulary(original);
    setSyncStatus({ type: 'success', text: 'Vocabulary restored to default tutor syllabus cards successfully!' });
  };

  // Resolve Student Active Accent Theme
  const studentAccent: ThemeAccent = currentUser?.role === 'student' ? (currentUser.themeAccent || 'blue') : 'neutral';
  const sc = getThemeClasses(studentAccent);

  // Filter vocabulary for the logged in student profile (Task 1 & Task 2)
  const studentVocabulary = vocabulary.filter(item => {
    if (!currentUser) return true;
    if (currentUser.role === 'teacher') return true; // teachers see all
    if (!item.studentIds || item.studentIds.length === 0) return true;
    return item.studentIds.includes(currentUser.id);
  });

  // Active theme layout triggers simple style definitions
  return (
    <div className="min-h-screen bg-rose-50/20 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col font-sans transition-colors duration-300 relative overflow-x-hidden">
      
      {/* TASK 2: FLOAT STICKERS / CELEBRATION LAYER */}
      {celebrateEffect && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden flex items-center justify-center select-none bg-white/20 dark:bg-black/10 backdrop-blur-3xs">
          {/* Floating stars, bunnies, foxes, bows, cow symbols */}
          {[
            { emoji: '🐇', animation: 'animate-[bounce_1.5s_infinite]', top: '10%', left: '15%' },
            { emoji: '🦊', animation: 'animate-[bounce_2s_infinite]', top: '25%', left: '80%' },
            { emoji: '🎀', animation: 'animate-[ping_1.5s_infinite]', top: '40%', left: '12%' },
            { emoji: '🪐', animation: 'animate-[spin_4s_linear_infinite]', top: '65%', left: '85%' },
            { emoji: '🐮', animation: 'animate-[bounce_1.8s_infinite]', top: '80%', left: '20%' },
            { emoji: '⭐', animation: 'animate-pulse', top: '20%', left: '70%' },
            { emoji: '✨', animation: 'animate-pulse', top: '70%', left: '10%' },
            { emoji: '🎉', animation: 'animate-bounce', top: '50%', left: '5%' },
            { emoji: '🐶', animation: 'animate-[bounce_1.4s_infinite]', top: '45%', left: '75%' }
          ].map((item, idx) => (
            <span 
              key={idx} 
              className={`absolute text-5xl md:text-6xl transition-all ${item.animation}`}
              style={{ top: item.top, left: item.left }}
            >
              {item.emoji}
            </span>
          ))}
          <div className="p-8 rounded-3xl bg-white/95 dark:bg-zinc-900 border-4 border-pink-400 shadow-2xl text-center flex flex-col items-center animate-bounce">
            <span className="text-6xl mb-3 animate-[spin_5s_linear_infinite]">🏆</span>
            <h3 className="text-2xl font-black text-pink-600 flex items-center gap-1.5 justify-center">
              <span>EXCELLENT!</span>
              <span>🎀</span>
            </h3>
            <p className="text-xs text-zinc-500 font-bold mt-1">Superb Answer! You earned +15 EXP! ✨🌟</p>
          </div>
        </div>
      )}

      {/* Decorative background vectors / rings */}
      <div className="absolute top-20 left-10 w-72 h-72 bg-pink-300/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-2/3 right-10 w-96 h-96 bg-sky-300/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-1/4 w-80 h-80 bg-amber-300/10 rounded-full blur-3xl pointer-events-none" />

      {/* ⚠️ Feature Flag Override Ribbon */}
      <div className="bg-gradient-to-r from-amber-200 via-pink-200 to-sky-200 dark:from-zinc-900 dark:to-zinc-900 border-b border-pink-200/50 dark:border-zinc-805 text-zinc-850 dark:text-white text-xs px-4 py-2.5 flex flex-wrap justify-between items-center gap-3 shadow-inner">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2.5 h-2.5 bg-rose-500 rounded-full animate-ping" />
          <span className="font-extrabold tracking-wider uppercase text-[10px] text-zinc-800 dark:text-zinc-200">Chloe Classroom Engine:</span>
          <span className="font-semibold">{useMockData ? "Demo Simulator Mode (Active)" : "Real Connected Mode (Active)"}</span>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input 
              type="checkbox" 
              checked={useMockData} 
              onChange={(e) => {
                const val = e.target.checked;
                setUseMockData(val);
                appConfig.features.useMockData = val;
                // Toast a notice
                setSyncStatus({ type: 'success', text: `Switched database mode to ${val ? 'Simulator Mode' : 'Connected Mode'}!` });
              }} 
              className="rounded-lg bg-white/80 border-rose-300 text-rose-500 focus:ring-0 w-4 h-4" 
            />
            <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300">Simulator Fallback</span>
          </label>
          <span className="text-pink-300">|</span>
          <span className="text-zinc-620 dark:text-zinc-400 font-semibold text-[10px]">Time (UTC): 2026-06-02 11:05</span>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-40 bg-white/70 dark:bg-zinc-950/70 border-b border-pink-100/50 dark:border-zinc-900/60 backdrop-blur-md px-6 py-3.5 flex justify-between items-center shadow-xs">
        <div className="flex items-center gap-3">
          <CowGraduationCap size={48} className="animate-sticker" />
          <div>
            <h1 className="font-black text-2xl leading-none tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-pink-600 via-amber-500 to-sky-500 dark:from-pink-400 dark:to-sky-400">
              Teacher Chloe
            </h1>
            <p className="text-[10px] text-zinc-450 dark:text-zinc-500 font-bold tracking-widest uppercase mt-0.5">1-on-1 English platform</p>
          </div>
        </div>

        {/* Auth / Action Button area */}
        <div className="flex items-center gap-4">
          {currentUser ? (
            <div className="flex items-center gap-3 bg-white dark:bg-zinc-900 p-1.5 pr-4 rounded-xl border border-zinc-200/55 dark:border-zinc-800/60 shadow-xs">
              <span className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-lg shadow-2xs">
                {currentUser.avatar}
              </span>
              <div className="text-left hidden sm:block">
                <p className="text-xs font-bold leading-tight">{currentUser.name}</p>
                <p className="text-[10px] text-zinc-400 capitalize font-medium">{currentUser.role} Account</p>
              </div>

              <button 
                onClick={async () => {
                  try {
                    await authService.logout();
                    setCurrentUser(null);
                  } catch (e) {
                    console.error(e);
                  }
                }}
                className="ml-2 p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg text-zinc-400 hover:text-rose-500 transition-colors"
                title="Log Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <span className="text-xs text-zinc-400 font-medium">Guest Session</span>
          )}
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 md:p-8 flex flex-col justify-center items-center">
        
        {/* Sync / Success Toast Status */}
        {syncStatus.text && (
          <div className={`w-full max-w-3xl mb-6 p-4 rounded-xl border flex justify-between items-center gap-3 text-xs animate-fade-in ${
            syncStatus.type === 'success' 
              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-250 dark:border-emerald-900'
              : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border-rose-250 dark:border-rose-900'
          }`}>
            <p className="font-semibold">{syncStatus.text}</p>
            <button onClick={() => setSyncStatus({ type: null, text: '' })} className="hover:opacity-70 font-bold p-1 font-mono">×</button>
          </div>
        )}

        {/* ============================================================== */}
        {/* LOGIN AND SIGNUP GLASS PORTAL (GUEST MODE) */}
        {/* ============================================================== */}
        {!currentUser && (
          <div className="w-full max-w-4xl flex flex-col md:flex-row items-center justify-center gap-8 my-6 px-4 animate-fade-in">
            
            {/* CENTRAL GREETING ILLUSTRATION */}
            <div className="flex-1 text-center md:text-left space-y-6 relative max-w-lg p-6 bg-white/50 dark:bg-zinc-900/40 rounded-3xl border border-pink-100/50 dark:border-zinc-805/60 backdrop-blur-md shadow-xl">
              {/* Cute stickers in the absolute edges */}
              <div className="absolute -top-6 -left-6 z-10"><CuteSticker type="rabbit" delay={0.2} /></div>
              <div className="absolute -bottom-4 -right-2 z-10"><CuteSticker type="fox" delay={0.4} /></div>
              <div className="absolute top-2 right-12 z-10 animate-sticker"><CuteSticker type="star" size="sm" delay={0.6} /></div>
              <div className="absolute bottom-16 left-2 z-10"><CuteSticker type="bow" size="sm" delay={0.8} /></div>
              
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-pink-100 to-amber-100 dark:from-pink-950/20 dark:to-amber-950/20 p-6 border border-pink-200/40 shadow-inner text-center">
                <div className="flex justify-center mb-4 relative">
                  <div className="w-24 h-24 rounded-full bg-white/80 dark:bg-zinc-950/80 flex items-center justify-center border-4 border-pink-200/50 shadow-md">
                    <CowGraduationCap size={72} className="animate-sticker" />
                  </div>
                  <div className="absolute -top-1 right-20"><CuteSticker type="cow" size="sm" /></div>
                  <div className="absolute -bottom-2 left-20"><CuteSticker type="dog" size="sm" /></div>
                </div>
                
                <h2 className="text-2xl font-black text-pink-700 dark:text-pink-400 font-sans tracking-tight leading-tight">
                  Hi, I'm Teacher Chloe! 👩‍🏫⭐
                </h2>
                <p className="text-xs text-zinc-650 dark:text-zinc-350 font-bold mt-2 leading-relaxed">
                  Welcome to our adorable 1-on-1 English Classroom! Let's explore word magic, practice pronunciation, and earn cute achievement badges together! 🌈🐇🎀
                </p>
                
                <div className="flex justify-center gap-2 mt-4 flex-wrap font-bold text-xs select-none">
                  <span className="text-[10px] px-2.5 py-1 rounded-full bg-white/90 dark:bg-zinc-950/80 font-black border border-pink-100 text-pink-500 shadow-xs">⭐ 1-on-1 Live</span>
                  <span className="text-[10px] px-2.5 py-1 rounded-full bg-white/90 dark:bg-zinc-950/80 font-black border border-rose-100 text-rose-500 shadow-xs">🎀 Bow Accents</span>
                  <span className="text-[10px] px-2.5 py-1 rounded-full bg-white/90 dark:bg-zinc-950/80 font-black border border-sky-100 text-sky-500 shadow-xs">🪐 Sheets Sync</span>
                </div>
              </div>

              {/* Quick statistics layout row */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-white/80 dark:bg-zinc-950/40 rounded-2xl border border-pink-100/50 shadow-2xs">
                  <span className="block text-xl">🦊</span>
                  <span className="block text-xs font-black text-zinc-500">Speaking Lab</span>
                </div>
                <div className="p-3 bg-white/80 dark:bg-zinc-950/40 rounded-2xl border border-pink-100/50 shadow-2xs">
                  <span className="block text-xl">🪐</span>
                  <span className="block text-xs font-black text-zinc-500">Fun Quests</span>
                </div>
                <div className="p-3 bg-white/80 dark:bg-zinc-950/40 rounded-2xl border border-pink-100/50 shadow-2xs">
                  <span className="block text-xl">🐮</span>
                  <span className="block text-xs font-black text-zinc-500">Bò Sữa Cap</span>
                </div>
              </div>
            </div>

            {/* GUEST PORTAL CARD */}
            <Card id="auth-portal" className="w-full max-w-md bg-white/90 dark:bg-zinc-950/80 backdrop-blur-md rounded-3xl border border-pink-100/80 dark:border-zinc-900 shadow-2xl p-6 relative glow-pink" theme="neutral">
              {/* Extra cute bow and planet stickers placed on login card corners */}
              <div className="absolute -top-4 -right-4 z-10 animate-sticker"><CuteSticker type="bow" /></div>
              <div className="absolute -bottom-6 -left-6 z-10 animate-sticker-slow"><CuteSticker type="planet" /></div>

              <div className="text-center mb-6">
                <h3 className="text-lg font-black text-zinc-800 dark:text-zinc-100">Sign In to Classroom</h3>
                <p className="text-xs text-zinc-450 dark:text-zinc-500 mt-1 font-bold">Pick your role to step on board</p>
              </div>

            {/* Quick-choice Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => { setLoginRole('student'); setShowSignup(false); }}
                className={`py-2 rounded-lg font-bold text-xs capitalize transition-all ${
                  loginRole === 'student' && !showSignup ? 'bg-white dark:bg-zinc-800 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                🎓 Student
              </button>
              <button
                type="button"
                onClick={() => { setLoginRole('teacher'); setShowSignup(false); }}
                className={`py-2 rounded-lg font-bold text-xs capitalize transition-all ${
                  loginRole === 'teacher' && !showSignup ? 'bg-white dark:bg-zinc-800 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                👨‍🏫 Teacher
              </button>
            </div>

            {loginError && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 text-xs font-semibold border border-rose-200 dark:border-rose-900">
                {loginError}
              </div>
            )}

            {!showSignup ? (
              // Login Form
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder={loginRole === 'teacher' ? 'teacher@tutoring.com' : 'linh@tutoring.com'}
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white transition"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">Default test password is: <span className="font-mono">Password123!</span></p>
                </div>

                <Button type="submit" className="w-full" theme="neutral">
                  Let's study
                </Button>

                {loginRole === 'student' && (
                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setShowSignup(true)}
                      className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-white underline"
                    >
                      New student account? Register here
                    </button>
                  </div>
                )}
              </form>
            ) : (
              // Signup Form (Student)
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter full name"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Email Email</label>
                  <input
                    type="email"
                    required
                    placeholder="your@email.com"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition"
                  />
                </div>

                {/* Accent Theme Choice */}
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Accent Theme Palette</label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['pink', 'blue', 'green', 'yellow'] as const).map((accent) => {
                      const colorMap = {
                        pink: 'bg-pink-500',
                        blue: 'bg-sky-500',
                        green: 'bg-emerald-500',
                        yellow: 'bg-amber-400'
                      };
                      return (
                        <button
                          key={accent}
                          type="button"
                          onClick={() => setSignupAccent(accent)}
                          className={`py-3 rounded-lg flex flex-col items-center justify-center border-2 transition-all capitalize text-[10px] ${
                            signupAccent === accent ? 'border-zinc-900 dark:border-white scale-105 font-bold shadow-sm' : 'border-neutral-250 opacity-80'
                          }`}
                        >
                          <span className={`w-3 h-3 rounded-full ${colorMap[accent]} mb-1`} />
                          {accent}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Button type="submit" className="w-full" theme="neutral">
                  Finalize Registration
                </Button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => setShowSignup(false)}
                    className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-white underline"
                  >
                    Back to login
                  </button>
                </div>
              </form>
            )}

            {/* Quick simulator test accounts */}
            <div className="mt-8 pt-6 border-t border-zinc-200/50 dark:border-zinc-800/50">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider text-center mb-3">Quick Classroom Switcher accounts</p>
              <div className="flex flex-col gap-2">
                {MOCK_USERS.map((user) => (
                  <button
                    key={user.id}
                    onClick={() => quickSwitchProfile(user)}
                    className="flex justify-between items-center px-4 py-2 bg-zinc-50 dark:bg-zinc-900/40 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs border border-zinc-200/40 dark:border-zinc-800/40 transition-all text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">{user.avatar}</span>
                      <div>
                        <span className="font-bold block text-zinc-800 dark:text-zinc-200">{user.name}</span>
                        <span className="text-[9px] text-zinc-400 block tracking-wider uppercase leading-none font-semibold mt-0.5">{user.role}</span>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 capitalize">{user.themeAccent || 'neutral'}</span>
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

        {/* ============================================================== */}
        {/* STUDENT PERSISTED DASHBOARD ROW */}
        {/* ============================================================== */}
        {currentUser && currentUser.role === 'student' && studentProgress && (
          <div className="w-full flex flex-col gap-6">
            
            {/* 🎯 Real-time Gamification Leaderboard Banner */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              
              {/* Radial Circle XP Profile */}
              <Card className="col-span-1 flex flex-col items-center justify-center py-8" theme={studentAccent}>
                <ProgressRing 
                  theme={studentAccent} 
                  percentage={((studentProgress.xp % 250) / 250) * 100}
                  size={135}
                  strokeWidth={8}
                >
                  <span className="text-2xl font-black">{calculateLevel(studentProgress.xp)}</span>
                  <span className="text-[9px] text-zinc-400 uppercase font-black tracking-wider leading-none">Level</span>
                </ProgressRing>
                <div className="text-center mt-4">
                  <h3 className="font-black text-sm">{currentUser.name}</h3>
                  <p className="text-[11px] text-zinc-400">{studentProgress.xp} / {getXpRequiredForNextLevel(calculateLevel(studentProgress.xp))} XP</p>
                </div>
              </Card>

              {/* Status bento widgets */}
              <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-6">
                
                {/* Streak widget */}
                <Card className="flex flex-col justify-between" theme={studentAccent}>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Streak Tracking</span>
                    <Flame className="w-5 h-5 text-orange-500 animate-pulse" />
                  </div>
                  <div className="mt-4">
                    <span className="text-4xl font-extrabold tracking-tight">{studentProgress.streak}</span>
                    <span className="text-xs font-semibold text-zinc-500 ml-1.5">consecutive days</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-2">Log in daily to secure your learning streaks!</p>
                </Card>

                {/* Vocabulary stats */}
                <Card className="flex flex-col justify-between" theme={studentAccent}>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Total Learned</span>
                    <BookOpen className="w-5 h-5 text-zinc-400" />
                  </div>
                  <div className="mt-4">
                    <span className="text-4xl font-extrabold tracking-tight">{vocabulary.length}</span>
                    <span className="text-xs font-semibold text-zinc-500 ml-1.5">words active</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-2">Synced lessons: 1, 2, 3</p>
                </Card>

                {/* Submissions stats */}
                <Card className="flex flex-col justify-between" theme={studentAccent}>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Homework Assigned</span>
                    <CheckCircle className="w-5 h-5 text-zinc-450 dark:text-zinc-400" />
                  </div>
                  <div className="mt-4">
                    <span className="text-4xl font-extrabold tracking-tight">
                      {homework.filter(h => h.status === 'reviewed' || h.status === 'submitted').length}
                    </span>
                    <span className="text-xs font-semibold text-zinc-500 ml-1.5">/ {homework.length} done</span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-2">Pending exercises: {homework.filter(h => h.status === 'pending').length}</p>
                </Card>
              </div>
            </div>

            {/* Accent Theme Selector for student */}
            <div className="p-4 bg-white/70 dark:bg-zinc-950/40 border border-zinc-200/50 dark:border-zinc-900 rounded-2xl flex flex-wrap justify-between items-center gap-4">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-zinc-400" />
                <span className="text-xs font-bold text-zinc-500">Pick your visual Accent Color theme:</span>
              </div>
              <div className="flex gap-2">
                {(['pink', 'blue', 'green', 'yellow'] as const).map((accent) => {
                  const map = {
                    pink: 'bg-pink-400 focus:ring-pink-300',
                    blue: 'bg-sky-400 focus:ring-sky-300',
                    green: 'bg-emerald-400 focus:ring-emerald-300',
                    yellow: 'bg-amber-300 focus:ring-amber-250',
                  };
                  return (
                    <button
                      key={accent}
                      onClick={() => authService.updateThemeAccent(accent)}
                      className={`w-6 h-6 rounded-full ${map[accent]} focus:ring-2 ring-offset-2 transition-all ${
                        studentAccent === accent ? 'scale-125 border border-zinc-805 dark:border-white' : 'opacity-70'
                      }`}
                      title={`${accent} theme`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Bento Tab Layout */}
            <div className="flex gap-2 border-b border-zinc-250/50 dark:border-zinc-900/50 pb-px">
              <button
                onClick={() => setActiveTab('learn')}
                className={`pb-3.5 px-4 font-bold text-xs tracking-wider uppercase transition-all select-none border-b-2 ${
                  activeTab === 'learn' 
                    ? `border-b-[3px] border-b-zinc-900 dark:border-b-white text-zinc-950 dark:text-white` 
                    : 'border-b-transparent text-zinc-400 hover:text-zinc-600'
                }`}
              >
                📖 Class Vocabulary Lections
              </button>
              {homework.length > 0 && (
                <button
                  onClick={() => setActiveTab('homework')}
                  className={`pb-3.5 px-4 font-bold text-xs tracking-wider uppercase transition-all select-none border-b-2 relative ${
                    activeTab === 'homework' 
                      ? `border-b-[3px] border-b-zinc-900 dark:border-b-white text-zinc-950 dark:text-white` 
                      : 'border-b-transparent text-zinc-400 hover:text-zinc-650'
                  }`}
                >
                  ✍️ Homework Tasks
                  {homework.some(h => h.status === 'pending') && (
                    <span className={`absolute top-0 right-1 w-2 h-2 rounded-full ${sc.bg} animate-ping`} />
                  )}
                </button>
              )}
              <button
                onClick={() => setActiveTab('badges')}
                className={`pb-3.5 px-4 font-bold text-xs tracking-wider uppercase transition-all select-none border-b-2 ${
                  activeTab === 'badges' 
                    ? `border-b-[3px] border-b-zinc-900 dark:border-b-white text-zinc-950 dark:text-white` 
                    : 'border-b-transparent text-zinc-400 hover:text-zinc-650'
                }`}
              >
                🏆 Badges & Achievements
              </button>
              <button
                onClick={() => setActiveTab('quests')}
                className={`pb-3.5 px-4 font-bold text-xs tracking-wider uppercase transition-all select-none border-b-2 ${
                  activeTab === 'quests' 
                    ? `border-b-[3px] border-b-zinc-900 dark:border-b-white text-zinc-950 dark:text-white` 
                    : 'border-b-transparent text-zinc-400 hover:text-zinc-650'
                }`}
              >
                🎨 Creative Quests
              </button>
            </div>

            {/* ======================= */}
            {/* TAB: LEARN */}
            {/* ======================= */}
            {activeTab === 'learn' && (() => {
              const lessonVocabulary = studentVocabulary.filter(item => activeLesson === 'all' || item.lessonId === activeLesson);
              const activeFocusWord = lessonVocabulary.length > 0 ? lessonVocabulary[focusWordIndex % lessonVocabulary.length] : null;

              return (
                <div className="flex flex-col gap-8 w-full animate-fade-in font-sans">
                  
                  {/* TODAY'S FOCUS: BLACKBOARD STYLE WORD CARD */}
                  {activeFocusWord ? (
                    <div className="w-full relative rounded-3xl bg-[#2D2A26] p-1.5 border-4 border-amber-900/40 shadow-xl overflow-hidden group">
                      {/* String hangers simulating a hanging menu board */}
                      <div className="absolute top-0 left-1/4 w-1.5 h-6 bg-amber-900 border-l border-amber-955" />
                      <div className="absolute top-0 right-1/4 w-1.5 h-6 bg-amber-900 border-r border-amber-955" />
                      
                      {/* Chalkboard container with board texture and wooden framing */}
                      <div className="rounded-2xl border-[12px] border-amber-950 border-double bg-[#14311B] text-amber-50 p-6 sm:p-8 flex flex-col md:flex-row gap-6 relative min-h-[300px] justify-between shadow-inner">
                        
                        <div className="absolute top-3 left-4 text-white/10 select-none pointer-events-none font-mono text-[9px] uppercase tracking-widest">
                          ✎ Teacher Chloe's Chalkboard v1.0
                        </div>
                        <div className="absolute bottom-3 right-4 text-white/15 select-none pointer-events-none text-3xl font-black">
                          🎀 🪐 🦊 🐇 🐮
                        </div>
                        <div className="absolute bottom-4 left-6 text-white/10 text-xs hidden md:block select-none">
                          ★ Study daily to unlock badges!
                        </div>
                        
                        {/* Word content with hand-written chalk effect */}
                        <div className="flex-1 space-y-4 text-left">
                          <div className="flex items-center gap-2">
                            <span className="text-yellow-300 text-lg animate-pulse">★</span>
                            <span className="text-xs uppercase tracking-widest font-black text-amber-305">TODAY'S CHALKBOARD FOCUS WORDS</span>
                            <span className="text-yellow-300 text-lg animate-pulse">★</span>
                          </div>
                          
                          <div className="space-y-1">
                            <h2 className="text-4xl sm:text-5xl font-extrabold tracking-wide text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
                              {activeFocusWord.word}
                            </h2>
                            <p className="text-amber-250 font-mono font-bold text-base tracking-widest">
                              {activeFocusWord.ipa || '/.../'}
                            </p>
                          </div>
                          
                          <div className="pt-2.5 border-t border-dashed border-stone-100/20 space-y-3">
                            <p className="text-sm font-semibold text-stone-100 leading-relaxed max-w-xl">
                              <span className="text-xs text-amber-200/80 block uppercase font-black tracking-wider leading-none mb-1">English Meaning:</span>
                              {activeFocusWord.meaning}
                            </p>
                            
                            {activeFocusWord.translation && (
                              <p className="text-sm italic text-stone-200 leading-relaxed max-w-xl">
                                <span className="text-xs text-amber-200/80 block uppercase font-black tracking-wider leading-none mb-1">Vietnamese Meaning:</span>
                                {activeFocusWord.translation}
                              </p>
                            )}
                          </div>
                          
                          {activeFocusWord.example && (
                            <div className="p-3 bg-white/5 dark:bg-black/20 rounded-xl border border-stone-100/10 italic text-stone-100 text-xs max-w-xl text-left">
                              <span className="text-yellow-300 font-bold block mb-1 text-[10px] uppercase tracking-wider">Example Usage Session:</span>
                              "{activeFocusWord.example}"
                            </div>
                          )}
                        </div>
                        
                        {/* Action buttons and board selector controls */}
                        <div className="md:w-64 flex flex-col justify-between items-center bg-black/20 p-4 rounded-xl border border-white/5 text-center gap-4 relative">
                          <div className="space-y-1 w-full scale-95">
                            <span className="text-[10px] text-stone-400 block uppercase font-black tracking-widest">Interactive Board</span>
                            <div className="h-px bg-stone-100/10 w-full" />
                          </div>
                          
                          <div className="text-4xl select-none py-2 my-1 animate-sticker text-center">
                            🧑‍🏫🐮🎀
                          </div>
                          
                          <div className="space-y-2 w-full">
                            <Button
                              theme={studentAccent}
                              variant="primary"
                              onClick={() => {
                                setPracticeWord(activeFocusWord);
                                setPronunciationResult(null);
                                setMicStatus('idle');
                              }}
                              className="w-full bg-[#E75A7C] hover:bg-[#D63E63] text-white border-none font-bold text-xs uppercase shadow-md select-none"
                            >
                              <Mic className="w-3.5 h-3.5 mr-1" />
                              Practice Speaking
                            </Button>
                            
                            <Button
                              theme={studentAccent}
                              variant="outline"
                              onClick={() => handleSoundPlayback(activeFocusWord.word)}
                              className="w-full text-stone-200 border-stone-600 hover:bg-white/10 text-xs"
                            >
                              <Volume2 className="w-3.5 h-3.5 mr-1 text-yellow-400" />
                              Hear Audio
                            </Button>
                          </div>
                          
                          {/* Board cycle slide selectors */}
                          <div className="flex justify-between items-center w-full gap-2 mt-2 pt-2 border-t border-white/10">
                            <button
                              onClick={() => {
                                const prevIdx = (focusWordIndex - 1 + lessonVocabulary.length) % lessonVocabulary.length;
                                setFocusWordIndex(prevIdx);
                              }}
                              className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-stone-300 text-[10px] font-extrabold border border-white/10 transition active:scale-95"
                            >
                              ◀ Back
                            </button>
                            <span className="text-[10px] font-mono text-zinc-400 font-bold select-none">
                              { lessonVocabulary.length > 0 ? (focusWordIndex % lessonVocabulary.length) + 1 : 0 } / { lessonVocabulary.length }
                            </span>
                            <button
                              onClick={() => {
                                const nextIdx = (focusWordIndex + 1) % lessonVocabulary.length;
                                setFocusWordIndex(nextIdx);
                              }}
                              className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-stone-300 text-[10px] font-extrabold border border-white/10 transition active:scale-95"
                            >
                              Next ▶
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full rounded-2xl bg-[#14311B] text-stone-300 border-[10px] border-amber-950 p-8 text-center text-left">
                      <p className="text-sm font-semibold select-none">Chalkboard has no focus card loaded yet.</p>
                    </div>
                  )}

                  {/* Primary interactive vocabulary split layout */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    
                    {/* Left Lessons selection Sidebar */}
                    <div className="md:col-span-1 flex flex-col gap-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#E75A7C] px-3">Available Syllabus</span>
                      
                      <div className="flex flex-col gap-1.5">
                        {[
                          { id: 'all', title: '📚 All Vocabulary' },
                          { id: 'lesson-01', title: '🗣️ Lesson 1: Greetings' },
                          { id: 'lesson-02', title: '☕ Lesson 2: Coffee/Food' },
                          { id: 'lesson-03', title: '💼 Lesson 3: Ambitions' }
                        ].filter(l => {
                          if (l.id === 'all') return studentVocabulary.length > 0;
                          return studentVocabulary.some(item => item.lessonId === l.id);
                        }).map((l) => (
                          <button
                            key={l.id}
                            onClick={() => {
                              setActiveLesson(l.id);
                              setFocusWordIndex(0); // reset board index
                            }}
                            className={`text-left px-4 py-3 rounded-xl font-semibold text-xs transition-all ${
                              activeLesson === l.id 
                                ? `${sc.bgPastel} text-stone-850 dark:text-white border-l-[3.5px] border-l-current font-extrabold ml-1 shadow-2xs` 
                                : 'hover:bg-zinc-150/50 dark:hover:bg-zinc-900/30 text-zinc-500 bg-white/40 dark:bg-zinc-900/10'
                            }`}
                          >
                            {l.title}
                          </button>
                        ))}
                      </div>

                      {/* 🎯 EASY-SCORE AUTOMATED CLINICAL FAST QUIZ ENGINE */}
                      <Card theme="pink" className="p-4 rounded-2xl relative overflow-hidden bg-white/90 dark:bg-zinc-950/90 shadow mt-2 border border-pink-100 dark:border-pink-900/40">
                        <div className="absolute top-2 right-2 animate-bounce">🎀</div>
                        <h4 className="font-extrabold text-xs uppercase tracking-wider text-pink-700 dark:text-pink-300 flex items-center gap-1.5 mb-2">
                          <Sparkles className="w-4 h-4 text-pink-500" />
                          Easy-Score Fast Quiz (Chọn đáp án)
                        </h4>
                        
                        {!quizQuestion ? (
                          <div className="text-center py-2">
                            <p className="text-[10px] text-zinc-500 mb-2 font-medium">Build confidence & earn <strong className="text-pink-600 font-extrabold">+15 EXP</strong> instantly!</p>
                            <Button 
                              theme="pink" 
                              size="xs" 
                              className="w-full text-[10px] font-black uppercase py-1.5 bg-[#E75A7C] hover:bg-[#D63E63] border-none text-white shadow-xs animate-pulse"
                              onClick={() => generateEasyQuiz(studentVocabulary.filter(item => activeLesson === 'all' || item.lessonId === activeLesson))}
                            >
                              Play Fast Quiz 🎮
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="p-2 rounded bg-pink-50/50 dark:bg-pink-950/20 text-[11px] font-semibold text-stone-800 dark:text-zinc-200 border border-pink-100/40 leading-snug">
                              {quizQuestion.prompt}
                            </div>
                            
                            {quizAnswered && quizFeedback && (
                              <div className={`p-2 rounded text-[10px] border font-bold leading-normal ${
                                quizFeedback.isCorrect 
                                  ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 text-emerald-800 dark:text-emerald-400' 
                                  : 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 text-amber-800 dark:text-amber-405'
                              }`}>
                                {quizFeedback.text}
                              </div>
                            )}

                            {!quizAnswered ? (
                              <div className="flex flex-col gap-1.5">
                                {quizQuestion.type === 'mc' && quizQuestion.choices.map((choice: string, idx: number) => (
                                  <button
                                    key={idx}
                                    onClick={() => handleQuizAnswer(choice)}
                                    className="w-full text-left p-1.5 px-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-pink-300 dark:hover:border-pink-800 rounded-lg text-[10.5px] font-medium transition text-zinc-700 dark:text-zinc-300 hover:bg-pink-50/20"
                                  >
                                    <strong className="text-pink-500">{String.fromCharCode(65 + idx)}.</strong> {choice}
                                  </button>
                                ))}
                                
                                {quizQuestion.type === 'tf' && (
                                  <div className="grid grid-cols-2 gap-2">
                                    <Button 
                                      theme="green" 
                                      className="w-full text-[10px] py-1 font-bold min-h-[30px]"
                                      onClick={() => handleQuizAnswer(quizQuestion.correctAnswer === 'true' ? 'true' : 'false')}
                                    >
                                      True (Đúng)
                                    </Button>
                                    <Button 
                                      theme="pink" 
                                      className="w-full text-[10px] py-1 font-bold min-h-[30px] bg-[#E75A7C] border-none text-white"
                                      onClick={() => handleQuizAnswer(quizQuestion.correctAnswer === 'false' ? 'false' : 'true')}
                                    >
                                      False (Sai)
                                    </Button>
                                  </div>
                                )}

                                {quizQuestion.type === 'fitb' && (
                                  <div className="flex flex-col gap-1.5 p-1 bg-zinc-50 dark:bg-zinc-900/40 rounded-lg">
                                    <span className="text-[9px] block w-full text-center text-zinc-400 font-bold uppercase tracking-wider mb-0.5">Word Bank:</span>
                                    <div className="flex flex-wrap gap-1.5 justify-center">
                                      {quizQuestion.wordBank.map((word: string, idx: number) => (
                                        <button
                                          key={idx}
                                          onClick={() => handleQuizAnswer(word)}
                                          className="px-2 py-1 bg-white dark:bg-zinc-900 shadow-xs border border-zinc-200 dark:border-zinc-800 rounded font-bold text-[10px] hover:bg-pink-100/50 dark:hover:bg-pink-950/30 text-[#E75A7C] hover:scale-105 transition"
                                        >
                                          {word}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <Button 
                                theme="pink" 
                                size="xs" 
                                className="w-full text-[10px] font-black uppercase py-1.5 bg-[#E75A7C] hover:bg-[#D63E63] border-none text-white shadow-xs"
                                onClick={() => generateEasyQuiz(studentVocabulary.filter(item => activeLesson === 'all' || item.lessonId === activeLesson))}
                              >
                                Next Question ➡️
                              </Button>
                            )}
                          </div>
                        )}
                      </Card>

                      {/* Display weak words below lesson selector */}

                  {/* 💥 Weak words summary panel */}
                  {Object.keys(weakWords).length > 0 && (
                    <div className="mt-4 p-4 rounded-xl border border-rose-200 bg-rose-50/20 text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/10 dark:text-rose-400">
                      <div className="flex items-center gap-2 mb-2 font-black text-xs uppercase tracking-wide">
                        <AlertTriangle className="w-4 h-4 text-rose-500" />
                        Weak Pronunciation Words
                      </div>
                      <p className="text-[10px] leading-relaxed mb-3">These words scored under 75% accuracy during practice. Tap them to review!</p>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(weakWords).map(([word, score]) => (
                          <button
                            key={word}
                            onClick={() => {
                              const item = vocabulary.find(v => v.word.toLowerCase() === word.toLowerCase());
                              if (item) setPracticeWord(item);
                            }}
                            className="bg-white/95 dark:bg-zinc-905 px-2 py-0.5 rounded border border-rose-250 text-[10px] font-bold flex items-center gap-1 hover:bg-rose-100 dark:hover:bg-rose-900/30 font-semibold"
                          >
                            <span>{word}</span>
                            <span className="text-[9px] font-mono opacity-80">({score}%)</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Cards List */}
                <div className="md:col-span-3 flex flex-col gap-4">
                  
                  {/* Current Active Lesson Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2 pb-3 border-b border-zinc-200/50 dark:border-zinc-900/50">
                    <div>
                      <h3 className="font-extrabold text-base capitalize">
                        {activeLesson === 'all' ? "Full Word List" : `Lesson ${activeLesson.split('-')[1]} Module`}
                      </h3>
                      <p className="text-xs text-zinc-400">Click word cards to pronunce, or tap microphone to test speak accuracy.</p>
                    </div>
                  </div>

                  {/* Cards Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {studentVocabulary
                       .filter(item => activeLesson === 'all' || item.lessonId === activeLesson)
                       .map((item) => (
                        <Card 
                          key={item.id || item.word} 
                          theme={studentAccent} 
                          className="flex flex-col justify-between p-5 min-h-[220px]"
                        >
                          <div>
                            <div className="flex justify-between items-start mb-2">
                              <Badge theme={item.difficulty === 'easy' ? 'green' : item.difficulty === 'hard' ? 'pink' : 'yellow'}>
                                {item.difficulty}
                              </Badge>
                              <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider font-mono">
                                Lesson {item.lessonId?.split('-')[1] || "1"}
                              </span>
                            </div>

                            <h4 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-neutral-50 flex items-center gap-2">
                              {item.word}
                            </h4>
                            
                            <p className="font-mono text-zinc-400 text-xs mt-1 font-semibold">{item.ipa || '/.../'}</p>
                            
                            <div className="mt-3.5 pt-3.5 border-t border-zinc-200/40 dark:border-zinc-800/40 space-y-2">
                              <p className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">
                                <strong className="text-zinc-600 block text-[9px] uppercase tracking-wider mb-0.5">Meaning:</strong>
                                {item.meaning}
                              </p>
                              {item.translation && (
                                <p className="text-xs italic text-zinc-500 dark:text-zinc-405">
                                  <strong className="text-zinc-650 block text-[9px] uppercase tracking-wider mb-0.5 font-bold">Meaning VN:</strong>
                                  {item.translation}
                                </p>
                              )}
                              {item.example && (
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 py-1 px-2 rounded bg-neutral-100/60 dark:bg-zinc-900/50 italic border-l-2 border-zinc-300 mt-2">
                                  "{item.example}"
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Trigger Audio / Speaking analysis */}
                          <div className="mt-4 pt-3 flex gap-2 border-t border-zinc-100 dark:border-zinc-900">
                            <Button 
                              variant="outline" 
                              theme={studentAccent}
                              className="flex-1 py-1 px-3 min-h-[38px] transition"
                              onClick={() => handleSoundPlayback(item.word)}
                            >
                              <Volume2 className="w-4 h-4" />
                              <span className="text-xs font-bold">Listen</span>
                            </Button>
                            
                            <Button 
                              variant="primary" 
                              theme={studentAccent}
                              className="flex-1 py-1 px-3 min-h-[38px] transition"
                              onClick={() => {
                                setPracticeWord(item);
                                setPronunciationResult(null);
                                setMicStatus('idle');
                              }}
                            >
                              <Mic className="w-4 h-4" />
                              <span className="text-xs font-bold">Practice</span>
                            </Button>
                          </div>
                        </Card>
                    ))}

                    {vocabulary.filter(item => activeLesson === 'all' || item.lessonId === activeLesson).length === 0 && (
                      <div className="col-span-2 text-center py-12">
                        <User className="w-10 h-10 text-zinc-400 mx-auto opacity-50 mb-3" />
                        <p className="text-sm text-zinc-500 font-semibold mb-2">No synchronized cards found</p>
                        <p className="text-xs text-zinc-400 max-w-sm mx-auto">This lesson module is currently vacant. Tell your coach Mr. Arthur to synchronize vocabulary cards using Google Sheets Sync widget!</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

            {/* ======================= */}
            {/* TAB: CREATIVE QUESTS */}
            {/* ======================= */}
            {activeTab === 'quests' && (() => {
              const questsList = [
                {
                  id: 'quest-01',
                  title: '👋 The Friendly Greeting',
                  task: "Write a short 2-sentence greeting to your English classmates. You must use the word 'excellent' or 'happy' to pass!",
                  icon: '🐰',
                  difficulty: 'easy',
                  xpReward: 120,
                  requiredWords: ['excellent', 'happy'],
                },
                {
                  id: 'quest-02',
                  title: '☕ My Secret Blend Cafe',
                  task: "Imagine you are running a cozy coffee house. Write 2-3 sentences describing your secret morning cup, using the words 'coffee' or 'delicious'!",
                  icon: '☕🦊',
                  difficulty: 'medium',
                  xpReward: 250,
                  requiredWords: ['coffee', 'delicious'],
                },
                {
                  id: 'quest-03',
                  title: '💼 Ambitions of the Universe',
                  task: "Draft a short paragraph describing your future dream job. Use words like 'ambition', 'career', or 'create' to express your passion!",
                  icon: '🪐🚀',
                  difficulty: 'hard',
                  xpReward: 400,
                  requiredWords: ['ambition', 'career', 'create'],
                }
              ];

              const [selectedQuestId, setSelectedQuestId] = useState(questsList[0].id);
              const [questDraft, setQuestDraft] = useState('');
              const [questFeedback, setQuestFeedback] = useState<any | null>(null);
              const [evaluating, setEvaluating] = useState(false);

              const activeQuest = questsList.find(q => q.id === selectedQuestId) || questsList[0];

              const handleEvaluateQuest = () => {
                if (!questDraft.trim()) return;
                setEvaluating(true);
                
                setTimeout(() => {
                  const draftLower = questDraft.toLowerCase();
                  const foundRequired = activeQuest.requiredWords.filter(w => draftLower.includes(w));
                  const passCondition = foundRequired.length > 0;
                  
                  let score = 60;
                  let remarks = "";
                  let improvements = "";
                  
                  if (passCondition) {
                    score = Math.floor(Math.random() * 16) + 85; // 85 to 100
                    remarks = `Outstanding work! You successfully integrated vocabulary keywords like "${foundRequired.join(', ')}". Your sentence structures are extremely native and charming! ⭐`;
                    improvements = "Try to use more advanced adjectives (e.g. 'splendid', 'flawless') in your next draft to earn extra golden stars!";
                    
                    // Increment XP and badges dynamically if they passed
                    setStudentProgress((prev: any) => {
                      if (!prev) return prev;
                      const addedXp = activeQuest.xpReward;
                      const newXp = prev.xp + addedXp;
                      const newLevel = Math.floor(newXp / 1000) + 1;
                      return {
                        ...prev,
                        xp: newXp,
                        level: newLevel > prev.level ? newLevel : prev.level,
                      };
                    });
                  } else {
                    score = Math.floor(Math.random() * 15) + 65; // 65 to 80
                    remarks = `You did a great job drafting your ideas, but you didn't quite include any of the specified required words: "${activeQuest.requiredWords.join(' and ')}". Give it another try! 🎀`;
                    improvements = `Make sure to incorporate either "${activeQuest.requiredWords[0]}" or "${activeQuest.requiredWords[1] || activeQuest.requiredWords[0]}" to complete the quest challenges!`;
                  }

                  setQuestFeedback({
                    score,
                    passed: passCondition,
                    remarks,
                    improvements,
                    wordCount: questDraft.trim().split(/\s+/).length,
                    charCount: questDraft.length,
                    stickerReward: passCondition ? (activeQuest.id === 'quest-01' ? 'rabbit' : activeQuest.id === 'quest-02' ? 'fox' : 'cow') : null
                  });
                  setEvaluating(false);
                }, 1500);
              };

              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full animate-fade-in font-sans text-left">
                  
                  {/* Left sidebar listing Quests */}
                  <div className="md:col-span-1 flex flex-col gap-4">
                    <div className="p-1">
                      <h4 className="text-xs font-black uppercase text-[#E75A7C] tracking-widest px-1 mb-2">Select Your Active Quest</h4>
                      <p className="text-[11px] text-zinc-455 mb-4">Complete writing tasks to train grammar and earn juicy level XP scores!</p>
                    </div>

                    <div className="flex flex-col gap-3">
                      {questsList.map((q) => {
                        const isSelected = q.id === selectedQuestId;
                        return (
                          <button
                            key={q.id}
                            onClick={() => {
                              setSelectedQuestId(q.id);
                              setQuestDraft('');
                              setQuestFeedback(null);
                            }}
                            className={`text-left p-4 rounded-2xl border transition-all relative overflow-hidden group select-none active:scale-98 ${
                              isSelected 
                                ? 'bg-white dark:bg-zinc-950 border-[#E75A7C] ring-4 ring-pink-100 dark:ring-pink-950 shadow-md scale-[1.01]' 
                                : 'bg-white/60 hover:bg-white border-zinc-200/60 dark:border-zinc-900 text-zinc-650'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-3xl select-none">{q.icon.split('')[0]}</span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-0.5">
                                  <span className="text-xs font-sans font-black tracking-tight">{q.title}</span>
                                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-extrabold uppercase ${
                                    q.difficulty === 'easy' ? 'bg-emerald-50 text-emerald-600' : q.difficulty === 'medium' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50/80 text-rose-600'
                                  }`}>
                                    {q.difficulty}
                                  </span>
                                </div>
                                <p className="text-[10px] text-zinc-400 font-semibold uppercase font-mono">🎁 XP REWARD: +{q.xpReward}</p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Fun decorative cow graduate cap bubble card */}
                    <Card theme="yellow" className="p-4 rounded-2xl relative overflow-hidden mt-2">
                      <div className="absolute top-1 right-2 opacity-15 text-4xl select-none">🎓</div>
                      <h5 className="font-sans font-black text-xs text-amber-800 uppercase tracking-wider mb-2">Leveling Tip</h5>
                      <p className="text-[11px] leading-relaxed text-amber-900/90 font-medium">
                        Each level up triggers fresh reward stickers! Complete writing tasks with Teacher Chloe to grow your stickers bag. 🐰
                      </p>
                    </Card>
                  </div>

                  {/* Main Quest work area */}
                  <div className="md:col-span-2 flex flex-col gap-4">
                    <Card theme={studentAccent} className="p-6 rounded-3xl flex flex-col gap-4 relative overflow-hidden bg-white/70">
                      
                      {/* Ribbons / stickers overlaying the board */}
                      <div className="absolute top-2 right-4 text-xs select-none">🎀⭐</div>
                      
                      <div className="pb-3 border-b border-zinc-200/50 dark:border-zinc-800/40 text-left">
                        <span className="text-[9px] font-mono tracking-widest font-black uppercase text-[#E75A7C] block mb-1">Active Quest Goal</span>
                        <h3 className="font-extrabold text-lg text-zinc-900 dark:text-neutral-100 flex items-center gap-2">
                          <span>{activeQuest.icon}</span>
                          <span>{activeQuest.title}</span>
                        </h3>
                        <p className="text-xs text-zinc-550 dark:text-zinc-400 mt-2 leading-relaxed bg-[#FFF8F0] dark:bg-zinc-950 p-3 rounded-xl border border-amber-100/50">
                          {activeQuest.task}
                        </p>
                      </div>

                      {/* Floating animal stickers */}
                      <div className="flex gap-2 items-center bg-white/40 dark:bg-zinc-950/40 p-3 rounded-2xl border border-zinc-100 text-xs">
                        <span className="font-black text-rose-500 uppercase text-[9px] font-sans tracking-wide">REQUIRED KEYWORD POOL:</span>
                        {activeQuest.requiredWords.map(w => (
                          <span key={w} className="bg-pink-100/60 dark:bg-pink-955 text-pink-600 dark:text-pink-300 font-bold px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wide border border-pink-200/20">
                            🔑 {w}
                          </span>
                        ))}
                      </div>

                      {/* Text Draft Notebook */}
                      <div className="flex flex-col gap-1.5 text-left text-xs text-zinc-650 font-bold">
                        <div className="flex justify-between items-center px-1">
                          <label htmlFor="quest-draft">My Notebook Entry:</label>
                          <span className="font-mono text-[10px] text-zinc-400">
                            Words: {questDraft ? questDraft.trim().split(/\s+/).filter(Boolean).length : 0} | Chars: {questDraft.length}
                          </span>
                        </div>
                        
                        <textarea
                          id="quest-draft"
                          rows={5}
                          value={questDraft}
                          onChange={(e) => {
                            setQuestDraft(e.target.value);
                            if (questFeedback) setQuestFeedback(null);
                          }}
                          placeholder="Write your story/greeting here... (Example: I am extremely happy to study with my classmates today! The lesson was excellent.)"
                          className="w-full text-xs p-4 rounded-2xl bg-white dark:bg-zinc-905 border border-zinc-200/80 dark:border-zinc-800 focus:border-[#E75A7C] dark:focus:border-pink-500 focus:outline-none focus:ring-4 focus:ring-pink-100/50 dark:focus:ring-pink-950/50 shadow-inner leading-relaxed transition-all resize-none text-zinc-800 dark:text-neutral-50"
                        />
                      </div>

                      {/* Evaluate and clear */}
                      <div className="flex gap-3 justify-end">
                        {questDraft && (
                          <Button
                            variant="outline"
                            theme={studentAccent}
                            onClick={() => {
                              setQuestDraft('');
                              setQuestFeedback(null);
                            }}
                            className="text-xs px-4"
                          >
                            Clear
                          </Button>
                        )}
                        
                        <Button
                          variant="primary"
                          theme={studentAccent}
                          disabled={evaluating || !questDraft.trim()}
                          onClick={handleEvaluateQuest}
                          className="bg-[#E75A7C] hover:bg-[#D63E63] text-white border-none text-xs font-sans font-black shadow-md uppercase min-h-[40px] px-6"
                        >
                          {evaluating ? (
                            <span className="flex items-center gap-2">
                              <span className="animate-spin w-4 h-4 rounded-full border-2 border-white border-t-transparent" />
                              Evaluating Draft...
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5">
                              🚀 Submit to Teacher Chloe
                            </span>
                          )}
                        </Button>
                      </div>

                      {/* Display grading results and rewards sticker */}
                      {questFeedback && (
                        <div className={`p-5 rounded-2xl border text-left mt-3 animate-fade-in ${
                          questFeedback.passed 
                            ? 'bg-emerald-50/40 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-400 glow-green' 
                            : 'bg-rose-50/40 dark:bg-rose-950/10 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-400'
                        }`}>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-zinc-200/55 dark:border-zinc-800/40 mb-3">
                            <div className="flex items-center gap-2">
                              <span className="text-2xl">{questFeedback.passed ? '🏆' : '✏️'}</span>
                              <div>
                                <h4 className="font-extrabold text-sm uppercase tracking-wider">Evaluation Grade Sheet</h4>
                                <p className="text-[10px] text-zinc-400 font-semibold uppercase">graded by teacher chloe</p>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-1 bg-white/70 dark:bg-zinc-950 px-3.5 py-1.5 rounded-full border border-current shadow-3xs font-mono font-black text-sm">
                              <span>Grade Score:</span>
                              <span className={questFeedback.passed ? 'text-emerald-600' : 'text-rose-600'}>
                                {questFeedback.score}/100
                              </span>
                            </div>
                          </div>

                          <div className="space-y-3">
                            <p className="text-xs font-semibold leading-relaxed">
                              <strong className="block text-[9px] uppercase tracking-wide opacity-80 mb-0.5">Teacher's Observations:</strong>
                              "{questFeedback.remarks}"
                            </p>
                            
                            {questFeedback.improvements && (
                              <p className="text-xs italic leading-relaxed text-zinc-550 dark:text-zinc-400">
                                <strong className="block text-[9px] uppercase tracking-wide opacity-80 mb-0.5 font-bold">Suggested Actions:</strong>
                                "{questFeedback.improvements}"
                              </p>
                            )}
                            
                            {/* Congratulations sticker reward */}
                            {questFeedback.passed && (
                              <div className="mt-3.5 p-3.5 bg-white/60 dark:bg-zinc-950 rounded-xl border border-emerald-100 flex items-center justify-between gap-4">
                                <div>
                                  <span className="text-[10px] uppercase font-black tracking-widest text-[#E75A7C] block mb-0.5">Bonus sticker unlocked!</span>
                                  <p className="text-[10px] text-zinc-455">A cute quest sticker was awarded, adding to your points total!</p>
                                </div>
                                <div className="scale-110 animate-pulse">
                                  <CuteSticker type={questFeedback.stickerReward} size="md" />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </Card>
                  </div>
                </div>
              );
            })()}

            {/* ======================= */}
            {/* TAB: SUBMIT HOMEWORK */}
            {/* ======================= */}
            {activeTab === 'homework' && (
              <div className="max-w-3xl w-full mx-auto flex flex-col gap-6">
                
                <div className="pb-3 border-b border-zinc-200 dark:border-zinc-900">
                  <h3 className="font-extrabold text-lg">Homework Submissions</h3>
                  <p className="text-xs text-zinc-450 dark:text-zinc-400">Complete tasks designated by your teacher to earn core XP rewards.</p>
                </div>

                <div className="flex flex-col gap-6">
                  {homework.map((task) => {
                    const statusColors = {
                      pending: 'bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900',
                      submitted: 'bg-sky-50 dark:bg-sky-950/20 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-900',
                      reviewed: 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-250 dark:border-emerald-900'
                    };

                    return (
                      <Card key={task.id} theme={studentAccent} className="p-6 border border-zinc-200 dark:border-zinc-800">
                        <div className="flex justify-between items-start gap-4 flex-wrap pb-4 border-b border-zinc-100 dark:border-zinc-900">
                          <div>
                            <span className="text-[10px] text-zinc-450 dark:text-zinc-400 uppercase tracking-wider font-extrabold block">
                              Assignment • {task.type}
                            </span>
                            <h4 className="text-lg font-extrabold mt-1">{task.title}</h4>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] px-2.5 py-0.5 rounded-full border tracking-wide uppercase font-black ${statusColors[task.status as keyof typeof statusColors]}`}>
                              {task.status}
                            </span>
                          </div>
                        </div>

                        {/* Assignment Details */}
                        <div className="py-4 space-y-4">
                          <span className="text-[11px] font-black uppercase text-zinc-400 block tracking-wider">Exercise Prompts:</span>
                          
                          <div className="space-y-3">
                            {task.questions.map((q: string, qIdx: number) => {
                              return (
                                <div key={qIdx} className="p-3 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-zinc-200/40 dark:border-zinc-800/45 text-xs">
                                  <p className="font-semibold text-zinc-800 dark:text-zinc-200 mb-2">Q{qIdx + 1}: {q}</p>
                                  
                                  {task.status === 'pending' ? (
                                    <textarea
                                      id={`ans-${task.id}-${qIdx}`}
                                      rows={2}
                                      placeholder="Submit your answer in correct English sentences..."
                                      className="w-full mt-2 p-2.5 rounded-lg border border-neutral-250 bg-white placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-800 dark:bg-zinc-950 text-xs"
                                    />
                                  ) : (
                                    <div className="mt-2.5 pt-2.5 border-t border-zinc-150 p-2 italic text-zinc-600 dark:text-zinc-400 border-l-2 border-zinc-300">
                                      "{task.answers?.[qIdx] || "(No submission)"}"
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Review / Graded Feedback */}
                        {task.status === 'reviewed' && (
                          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
                            <div className="flex justify-between font-bold text-emerald-600 dark:text-emerald-400">
                              <span>Grading Results: Received Score: {task.score}/100</span>
                              <span>+ {task.score} XP granted!</span>
                            </div>
                            {task.feedback && (
                              <p className="text-zinc-650 dark:text-zinc-350 italic mt-1 font-medium">"Comment: {task.feedback}"</p>
                            )}
                          </div>
                        )}

                        {/* Interactive trigger if pending */}
                        {task.status === 'pending' && (
                          <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-900 flex justify-end">
                            <Button
                              theme={studentAccent}
                              className="px-6 py-2"
                              onClick={() => {
                                const submittedAnswers: string[] = [];
                                let isValid = true;
                                task.questions.forEach((_: any, qIdx: number) => {
                                  const textVal = (document.getElementById(`ans-${task.id}-${qIdx}`) as HTMLTextAreaElement)?.value || '';
                                  if (!textVal.trim()) {
                                    isValid = false;
                                  }
                                  submittedAnswers.push(textVal);
                                });

                                if (!isValid) {
                                  alert("Please answer all exercise prompts before submitting!");
                                  return;
                                }

                                handleStudentSubmitHomework(task.id, submittedAnswers);
                              }}
                            >
                              <Send className="w-4 h-4" />
                              <span className="text-xs font-bold">Submit Assignment</span>
                            </Button>
                          </div>
                        )}
                      </Card>
                    );
                  })}

                  {homework.length === 0 && (
                    <div className="text-center py-12">
                      <FileText className="w-10 h-10 text-zinc-450 mx-auto opacity-50 mb-3" />
                      <p className="text-sm text-zinc-500 font-semibold">Vacant Homework list</p>
                      <p className="text-xs text-zinc-400 mt-1">Excellent! No assigned homework awaits submission.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ======================= */}
            {/* TAB: BADGES */}
            {/* ======================= */}
            {activeTab === 'badges' && (
              <div className="max-w-3xl w-full mx-auto flex flex-col gap-6">
                
                <div className="pb-3 border-b border-zinc-200 dark:border-zinc-900">
                  <h3 className="font-extrabold text-lg">Your Badges Overview</h3>
                  <p className="text-xs text-zinc-500">Milestone badges earned through consistent effort and correct pronunciation scoring.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                  {PLATFORM_BADGES.map((badge) => {
                    const isUnlocked = studentProgress.unlockedBadges.includes(badge.id);
                    return (
                      <Card 
                        key={badge.id} 
                        theme={isUnlocked ? studentAccent : 'neutral'} 
                        className={`p-6 flex flex-col items-center justify-center text-center border transition-all ${
                          isUnlocked ? 'border-zinc-300 dark:border-zinc-800' : 'opacity-40 grayscale border-neutral-200'
                        }`}
                      >
                        <span className="text-4xl mb-3 block">{badge.icon}</span>
                        <h4 className="text-sm font-black text-zinc-800 dark:text-zinc-100">{badge.name}</h4>
                        <p className="text-[10px] text-zinc-400 mt-1 leading-normal">{badge.description}</p>
                        
                        <div className="mt-4 pt-3 w-full border-t border-zinc-100 dark:border-zinc-900/40 text-[9px] uppercase tracking-wide font-black">
                          {isUnlocked ? (
                            <span className="text-emerald-500 flex items-center justify-center gap-1">Unlocks Completed</span>
                          ) : (
                            <span className="text-zinc-400">Locked</span>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* SPEAK PRACTICE MODAL DIALOG (MOUNTED DYNAMICALLY) */}
        {/* ============================================================== */}
        {practiceWord && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <Card theme={studentAccent} className="w-full max-w-md p-6 relative">
              <div className="flex justify-between items-start mb-4">
                <span className="text-[10px] uppercase font-black text-zinc-400 tracking-wider">Pronunciation Lab</span>
                <button 
                  onClick={() => setPracticeWord(null)} 
                  className="p-1 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-lg text-zinc-455 hover:text-zinc-800 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <div className="text-center py-6">
                <h3 className="text-3xl font-black tracking-tight">{practiceWord.word}</h3>
                <p className="text-xs font-mono text-zinc-400 mt-1 font-semibold">{practiceWord.ipa || '/.../'}</p>
                <p className="text-xs font-medium text-zinc-500 italic mt-2">"{practiceWord.meaning}"</p>
              </div>

              {/* MIC TESTING CONTROLS */}
              <div className="bg-zinc-50 dark:bg-zinc-900 p-5 rounded-xl border border-zinc-200/50 dark:border-zinc-800/60 flex flex-col items-center justify-center text-center gap-3">
                
                {isListening ? (
                  <div className="w-16 h-16 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500 border border-rose-500 border-dashed animate-pulse">
                    <Mic className="w-8 h-8 animate-bounce" />
                  </div>
                ) : (
                  <button
                    onClick={handleListenPractice}
                    className={`w-16 h-16 rounded-full ${sc.bg} hover:brightness-105 flex items-center justify-center text-white shadow-md active:scale-95 transition`}
                  >
                    <Mic className="w-8 h-8" />
                  </button>
                )}

                <div className="text-xs">
                  <p className="font-bold">
                    {isListening ? "Listening... Speak the word!" : "Tap microphone to test pronunciation"}
                  </p>
                  <p className="text-[10px] text-zinc-400 mt-0.5">Make sure to authorize microphone credentials</p>
                </div>

                {/* Score results */}
                {pronunciationResult && (
                  <div className="w-full mt-4 pt-4 border-t border-zinc-200/50 dark:border-zinc-850">
                    <p className="text-[10px] text-zinc-400 uppercase font-black tracking-wide mb-1">Your Speech analysis:</p>
                    <p className="text-sm font-semibold text-zinc-855 dark:text-zinc-205">"Detected: {pronunciationResult.transcript}"</p>
                    
                    {/* Ring XP badge scorer */}
                    <div className="flex justify-between items-center mt-3 pt-2 bg-white dark:bg-zinc-950 p-2.5 rounded-lg border border-zinc-150">
                      <div className="text-left">
                        <span className="text-[9px] uppercase font-black tracking-wide text-zinc-400 block">System Score</span>
                        <span className={`text-base font-black ${
                          pronunciationResult.score >= 90 ? 'text-emerald-500' : pronunciationResult.score >= 70 ? 'text-sky-500' : 'text-rose-500'
                        }`}>
                          {pronunciationResult.score}% Accuracy
                        </span>
                      </div>
                      <Badge theme={pronunciationResult.score >= 90 ? 'green' : pronunciationResult.score >= 70 ? 'blue' : 'pink'}>
                        {pronunciationResult.feedback}
                      </Badge>
                    </div>

                    {pronunciationResult.isMatch && (
                      <p className="text-[10px] text-emerald-500 font-bold mt-2 flex items-center justify-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Nice pronunciations! XP award assigned.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Close triggers */}
              <div className="mt-6 flex gap-2">
                <Button variant="outline" theme={studentAccent} className="flex-1" onClick={() => handleSoundPlayback(practiceWord.word)}>
                  <Volume2 className="w-4 h-4" /> Speak Tutor Voice
                </Button>
                <Button variant="secondary" className="flex-1" onClick={() => setPracticeWord(null)}>
                  Close lab
                </Button>
              </div>
            </Card>
          </div>
        )}


        {/* ============================================================== */}
        {/* TEACHER DASHBOARD PORTAL */}
        {/* ============================================================== */}
        {currentUser && currentUser.role === 'teacher' && (
          <div className="w-full flex flex-col gap-8 text-left">
            
            <div className="pb-4 border-b border-zinc-200/60 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <div className="scale-90 animate-wiggle"><CowGraduationCap /></div>
                  <h2 className="text-3xl font-black text-pink-700 dark:text-pink-400 font-sans tracking-tight">Teacher Workspace Hub</h2>
                </div>
                <p className="text-xs text-zinc-400 mt-1">Easily sync and customize vocabulary worksheets from Google Sheets v4 or review individual student submissions. 🪐🌸</p>
              </div>
              
              <div className="flex items-center gap-2 bg-white/60 dark:bg-zinc-900/40 px-4 py-2.5 rounded-2xl border border-pink-150/40 shadow-3xs text-xs font-bold text-zinc-500">
                <span>Classroom Helpers:</span>
                <CuteSticker type="cow" size="sm" />
                <CuteSticker type="rabbit" size="sm" />
              </div>
            </div>

            {/* Bento blocks: Sheets synchronization vs Manual append card */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card theme="blue" className="p-6 rounded-3xl relative overflow-hidden bg-white/85 dark:bg-zinc-950/80 shadow-md">
                <div className="absolute top-2 right-3 z-10 animate-sticker"><CuteSticker type="planet" size="sm" /></div>
                
                <div className="flex items-center gap-2 mb-4">
                  <RefreshCw className="w-5 h-5 text-sky-500 animate-spin-slow" />
                  <h3 className="font-extrabold text-base text-sky-850 dark:text-sky-305">Google Sheets API Real Sync</h3>
                </div>

                <p className="text-xs text-zinc-550 dark:text-zinc-400 leading-relaxed mb-4">
                  Synchronize lessons instantly. Paste a public Google Spreadsheet ID. Columns must map to:
                  <span className="font-semibold block mt-1 text-sky-600 dark:text-sky-400 text-[10px] font-mono bg-sky-50 dark:bg-zinc-900 border border-sky-100 p-1 rounded">word, ipa, meaning, example, translation, audioURL, imageURL, lessonId, difficulty</span>
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">Vocabulary Spreadsheet ID</label>
                    <input
                      type="text"
                      placeholder="Paste google sheet ID here"
                      value={customSheetId}
                      onChange={(e) => setCustomSheetId(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-sky-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono tracking-tight text-zinc-805 dark:text-zinc-105 focus:ring-4 focus:ring-sky-100/50 outline-none"
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button
                      theme="blue"
                      className="flex-1 font-bold text-xs bg-[#E75A7C] hover:bg-[#D63E63] border-none text-white shadow-xs"
                      onClick={triggerOpenSyncModal}
                      disabled={syncLoading}
                    >
                      <CheckCircle className="w-4 h-4 text-white" />
                      <span className="text-xs font-black uppercase">Open Sync Panel 🚀</span>
                    </Button>
                    
                    <Button
                      variant="outline"
                      theme="blue"
                      className="px-4 text-sky-500"
                      onClick={handleWipeVocabulary}
                      title="Reset default vocabulary cards"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-sky-100/30 text-[10px] text-zinc-400 space-y-1">
                  <div className="flex justify-between">
                    <span>Configured Range:</span>
                    <span className="font-semibold text-sky-600">{appConfig.googleSheets.sheetName}!{appConfig.googleSheets.range}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Default Sync ID:</span>
                    <span className="font-mono text-[9px]">{appConfig.googleSheets.sheetId.slice(0, 15)}...</span>
                  </div>
                </div>
              </Card>

              {/* MANUAL CARD FORM */}
              <Card theme="pink" className="p-6 rounded-3xl relative overflow-hidden bg-white/85 dark:bg-zinc-950/80 shadow-md">
                <div className="absolute top-2 right-3 z-10 animate-sticker"><CuteSticker type="rabbit" size="sm" /></div>
                
                <div className="flex items-center gap-2 mb-4">
                  <Plus className="w-5 h-5 text-pink-500 font-black" />
                  <h3 className="font-extrabold text-base text-pink-850 dark:text-pink-305">Create Individual Word Card</h3>
                </div>

                <form onSubmit={handleCreateWord} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-left">
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-450 dark:text-zinc-450 uppercase tracking-wider mb-1">English Word</label>
                      <input
                        type="text"
                        required
                        placeholder="Eloquent"
                        value={newWord.word}
                        onChange={(e) => setNewWord({ ...newWord, word: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-pink-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-808 dark:text-neutral-50 focus:ring-4 focus:ring-pink-100/50 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-450 dark:text-zinc-455 uppercase tracking-wider mb-1">IPA Symbols</label>
                      <input
                        type="text"
                        placeholder="/ˈel.ə.kwənt/"
                        value={newWord.ipa}
                        onChange={(e) => setNewWord({ ...newWord, ipa: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-pink-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-808 dark:text-neutral-50 focus:ring-4 focus:ring-pink-100/50 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-left">
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-455 dark:text-zinc-455 uppercase tracking-wider mb-1">Definition/Meaning</label>
                      <input
                        type="text"
                        required
                        placeholder="Fluent in speaking"
                        value={newWord.meaning}
                        onChange={(e) => setNewWord({ ...newWord, meaning: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-pink-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-808 dark:text-neutral-50 focus:ring-4 focus:ring-pink-100/50 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-455 dark:text-zinc-455 uppercase tracking-wider mb-1">Vietnamese Translation</label>
                      <input
                        type="text"
                        placeholder="Hùng biện"
                        value={newWord.translation}
                        onChange={(e) => setNewWord({ ...newWord, translation: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-pink-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-808 dark:text-neutral-50 focus:ring-4 focus:ring-pink-100/50 outline-none"
                      />
                    </div>
                  </div>

                  <div className="text-left">
                    <label className="block text-[10px] font-bold text-zinc-455 dark:text-zinc-455 uppercase tracking-wider mb-1">Sentence Example</label>
                    <input
                      type="text"
                      placeholder="His eloquent speech was delightful."
                      value={newWord.example}
                      onChange={(e) => setNewWord({ ...newWord, example: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pink-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-808 dark:text-neutral-50 focus:ring-4 focus:ring-pink-100/50 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-left">
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-455 dark:text-zinc-455 uppercase tracking-wider mb-1">Lesson Parent</label>
                      <select
                        value={newWord.lessonId}
                        onChange={(e) => setNewWord({ ...newWord, lessonId: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-pink-100 dark:border-zinc-800 bg-white dark:bg-zinc-905 text-xs text-zinc-808 dark:text-neutral-50 focus:ring-4 focus:ring-pink-100/50 outline-none font-bold"
                      >
                        <option value="lesson-01">Lesson 1: Greetings</option>
                        <option value="lesson-02">Lesson 2: Fine Dine</option>
                        <option value="lesson-03">Lesson 3: Career paths</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-zinc-455 dark:text-zinc-455 uppercase tracking-wider mb-1">Difficulty Metric</label>
                      <select
                        value={newWord.difficulty}
                        onChange={(e) => setNewWord({ ...newWord, difficulty: e.target.value as any })}
                        className="w-full px-3 py-2 rounded-xl border border-pink-100 dark:border-zinc-800 bg-white dark:bg-zinc-905 text-xs text-zinc-808 dark:text-neutral-50 focus:ring-4 focus:ring-pink-100/50 outline-none font-bold"
                      >
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                    </div>
                  </div>

                  <Button type="submit" className="w-full min-h-[40px] bg-[#E75A7C] hover:bg-[#D63E63] text-white border-none font-sans font-black shadow-md uppercase select-none" theme="pink">
                    Publish Individual Vocabulary Word
                  </Button>
                </form>
              </Card>
            </div>

             {/* ============================================================== */}
            {/* TASK 3: CENTRALIZED SUBMISSION DASHBOARD (BẢNG TỔNG HỢP BÀI TẬP ĐÃ NỘP) */}
            {/* ============================================================== */}
            <Card theme="blue" className="p-6 rounded-3xl relative overflow-hidden bg-white/85 dark:bg-zinc-950/80 shadow-md">
              <div className="absolute top-2 right-3 z-10 animate-sticker"><CuteSticker type="unicorn" size="sm" /></div>
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-zinc-200/50 dark:border-zinc-900/50 text-left">
                <div>
                  <h3 className="font-extrabold text-lg text-[#E75A7C] dark:text-pink-400 font-sans tracking-tight flex items-center gap-2">
                    <Layers className="w-5 h-5 text-[#E75A7C]" />
                    Centralized Submission Dashboard (Bảng tổng hợp bài tập đã nộp)
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">Monitor, filter, and grade all assigned homework workflows across different learning tracks.</p>
                </div>
              </div>

              {/* Filtering & Sorting Controls Panel */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6 text-left">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">Search student / lesson</label>
                  <input 
                    type="text"
                    placeholder="Search query..."
                    value={subSearchQuery}
                    onChange={(e) => setSubSearchQuery(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-808 dark:text-neutral-50 outline-none font-bold"
                  />
                </div>
                
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">Target Learner</label>
                  <select
                    value={subFilterStudent}
                    onChange={(e) => setSubFilterStudent(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-bold text-zinc-700 dark:text-zinc-300 outline-none"
                  >
                    <option value="all">👥 All Classroom Pupils</option>
                    {allStudents.map(std => (
                      <option key={std.id} value={std.id}>{std.avatar} {std.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">Status Level</label>
                  <select
                    value={subFilterStatus}
                    onChange={(e) => setSubFilterStatus(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-bold text-zinc-700 dark:text-zinc-300 outline-none"
                  >
                    <option value="all">🏷️ All Submissions</option>
                    <option value="pending">⚪ Assigned / Incomplete</option>
                    <option value="submitted">🟡 Submitted (Pending Review)</option>
                    <option value="reviewed">🟢 Reviewed / Graded</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">Sort sequence</label>
                  <select
                    value={subSortBy}
                    onChange={(e) => setSubSortBy(e.target.value as any)}
                    className="w-full px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-bold text-zinc-700 dark:text-zinc-300 outline-none"
                  >
                    <option value="date-desc">🕒 Date: Most Recent First</option>
                    <option value="date-asc">🕒 Date: Oldest First</option>
                    <option value="score-desc">💯 High Score Order</option>
                  </select>
                </div>
              </div>

              {/* TABULAR DATAGRID MATRIX */}
              <div className="overflow-x-auto rounded-2xl border border-zinc-200 dark:border-zinc-800">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#E75A7C]/5 dark:bg-zinc-900/60 uppercase text-[10px] font-extrabold tracking-wider text-pink-700 dark:text-pink-300 border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="py-3 px-4">Student Profile</th>
                      <th className="py-3 px-4">Lesson Task Title</th>
                      <th className="py-3 px-4">Submit Date</th>
                      <th className="py-3 px-4 text-center">Status Badge</th>
                      <th className="py-3 px-4 text-center">Assigned Score</th>
                      <th className="py-3 px-4 text-right">Activity Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-150 dark:divide-zinc-850 bg-white/40 dark:bg-zinc-950/20 font-medium">
                    {getFilteredSubmissions().map((task) => {
                      const student = MOCK_USERS.find(u => u.id === task.studentId);
                      return (
                        <tr key={task.id} className="hover:bg-pink-50/20 dark:hover:bg-zinc-900/20 transition-all">
                          <td className="py-3.5 px-4 font-bold text-zinc-800 dark:text-zinc-100">
                            <div className="flex items-center gap-1.5">
                              <span className="text-base">{student?.avatar || "🌸"}</span>
                              <span>{student?.name || "Student"}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-col">
                              <span className="font-extrabold text-[#E75A7C] dark:text-pink-400">{task.title}</span>
                              <span className="text-[9px] uppercase tracking-wider text-zinc-400 font-black">{task.type}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[10px] text-zinc-400">
                            {new Date(task.createdAt).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider ${
                              task.status === 'pending'
                                ? 'bg-amber-100/50 text-amber-805 dark:bg-amber-950/20'
                                : task.status === 'submitted'
                                ? 'bg-sky-100/60 text-sky-800 dark:bg-sky-950/20 animate-pulse'
                                : 'bg-emerald-100/60 text-emerald-800 dark:bg-emerald-950/20'
                            }`}>
                              {task.status === 'pending' ? 'Assigned' : task.status === 'submitted' ? 'Submitted' : 'Graded'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {task.status === 'reviewed' ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-extrabold font-mono text-sm">{task.score}/100</span>
                            ) : task.status === 'submitted' ? (
                              <span className="text-sky-505 dark:text-sky-450 italic font-bold">Needs Review</span>
                            ) : (
                              <span className="text-zinc-400 font-mono">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {task.status === 'submitted' ? (
                              <Button 
                                theme="pink" 
                                size="xs" 
                                className="py-1 min-h-[28px] font-sans font-black shadow-xs bg-[#E75A7C] border-none text-white hover:bg-[#D63E63]"
                                onClick={() => {
                                  setSelectedReviewTask(task);
                                  setTeacherScoreInput(90);
                                  setTeacherFeedbackInput('');
                                }}
                              >
                                Grade Sub 📝
                              </Button>
                            ) : task.status === 'reviewed' ? (
                              <Button 
                                theme="neutral" 
                                size="xs" 
                                variant="outline"
                                className="py-1 min-h-[28px] font-sans font-bold"
                                onClick={() => {
                                  setSelectedReviewTask(task);
                                  setTeacherScoreInput(task.score || 90);
                                  setTeacherFeedbackInput(task.feedback || '');
                                }}
                              >
                                Edit Score ✏️
                              </Button>
                            ) : (
                              <span className="text-[10px] text-zinc-400 italic font-semibold">Under Working</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {getFilteredSubmissions().length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center py-8 text-zinc-400 font-bold italic">
                          No submission logs found matching the filter query.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* STUDENTS OVERVIEW PANE AND GRADING SUBMISSIONS */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* STUDENT LIST */}
              <Card theme="neutral" className="p-6 lg:col-span-1">
                <div className="flex justify-between items-center mb-4 pb-2 border-b">
                  <h3 className="font-extrabold text-base">Assigned Students</h3>
                  <Badge theme="green">1-on-1 Class</Badge>
                </div>

                <div className="space-y-4">
                  {allStudents.map((std) => {
                    const mappedProgress = MOCK_PROGRESS[std.id as keyof typeof MOCK_PROGRESS] || { xp: 0, streak: 1, unlockedBadges: [] };
                    return (
                      <div key={std.id} className="p-3 bg-zinc-50 dark:bg-zinc-900 rounded-xl border flex justify-between items-center">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{std.avatar}</span>
                          <div>
                            <span className="font-bold text-xs block text-zinc-805">{std.name}</span>
                            <span className="text-[10px] text-zinc-400 block">Level {calculateLevel(mappedProgress.xp)} • {mappedProgress.xp} XP</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-xs text-orange-500 font-bold block">🔥 {mappedProgress.streak} Days</span>
                          <span className="text-[9px] text-zinc-400 block uppercase font-mono tracking-wider">{std.themeAccent || 'neutral'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* GRADING INBOX */}
              <Card theme="neutral" className="p-6 lg:col-span-2">
                <div className="flex justify-between items-center mb-4 pb-2 border-b">
                  <h3 className="font-extrabold text-base">Homework Inbox</h3>
                  <span className="text-xs text-zinc-400">{homework.filter(h => h.status === 'submitted').length} submissions waiting</span>
                </div>

                <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2">
                  {homework.map((task) => {
                    const student = MOCK_USERS.find(u => u.id === task.studentId);
                    
                    return (
                      <div 
                        key={task.id} 
                        className={`p-4 rounded-xl border text-xs transition-all ${
                          selectedReviewTask?.id === task.id 
                            ? 'border-zinc-900 bg-zinc-50 dark:border-white' 
                            : 'bg-white/40 border-zinc-200/50'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-3">
                          <div>
                            <span className="text-[9px] text-zinc-400 uppercase block tracking-wider font-bold">
                              {student?.name || "Student"} • {task.type}
                            </span>
                            <h4 className="font-bold text-sm mt-0.5">{task.title}</h4>
                          </div>

                          <span className={`text-[9px] px-2 py-0.5 rounded uppercase font-bold tracking-wider ${
                            task.status === 'pending' 
                              ? 'bg-amber-100 text-amber-800' 
                              : task.status === 'submitted'
                              ? 'bg-sky-100 text-sky-800 animate-pulse'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {task.status}
                          </span>
                        </div>

                        {/* Answers review list */}
                        {task.status !== 'pending' && (
                          <div className="mt-3 space-y-2 bg-zinc-50 dark:bg-zinc-900 p-2.5 rounded-lg border border-dashed text-[11px]">
                            {task.questions.map((q: string, qIdx: number) => (
                              <div key={qIdx}>
                                <p className="font-bold text-zinc-500">Prompt: "{q}"</p>
                                <p className="text-zinc-800 dark:text-zinc-205 mt-0.5 italic">Ans: "{task.answers?.[qIdx] || "(Missing answer)"}"</p>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="mt-4 flex justify-between items-center flex-wrap gap-2">
                          {task.status === 'reviewed' ? (
                            <span className="text-emerald-600 font-extrabold font-mono">Graded: Score {task.score}/100</span>
                          ) : (
                            <span className="text-zinc-400 font-medium">Pending grading review</span>
                          )}

                          {task.status === 'submitted' && (
                            <Button
                              variant="outline"
                              theme="neutral"
                              className="py-1 px-3 min-h-[30px]"
                              onClick={() => {
                                setSelectedReviewTask(task);
                                setTeacherScoreInput(90);
                              }}
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span className="text-xs font-bold">Grade Task</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {homework.length === 0 && (
                    <p className="text-center text-xs text-zinc-400 py-8">Inbox clean! Assign some homework first.</p>
                  )}
                </div>
              </Card>

            </div>

            {/* GRADING COMPOSER OVERLAY DOCK */}
            {selectedReviewTask && (
              <Card theme="neutral" className="p-6 border-2 border-zinc-900 dark:border-white">
                <div className="flex justify-between items-center mb-4">
                  <h4 className="font-extrabold text-sm">Grading Panel for: {selectedReviewTask.title}</h4>
                  <button onClick={() => setSelectedReviewTask(null)} className="font-bold text-neutral-400">Cancel</button>
                </div>

                <form onSubmit={handleTeacherSubmitGrade} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-1">
                      <label className="block font-bold text-zinc-400 uppercase tracking-widest text-[9px] mb-1.5">Score (0-100)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        required
                        value={teacherScoreInput}
                        onChange={(e) => setTeacherScoreInput(Number(e.target.value))}
                        className="w-full p-2.5 rounded-lg border bg-transparent font-bold text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-zinc-400 uppercase tracking-widest text-[9px] mb-1.5">Feedback comments</label>
                      <input
                        type="text"
                        required
                        placeholder="Excellent phrasing and pronunciation Linh!"
                        value={teacherFeedbackInput}
                        onChange={(e) => setTeacherFeedbackInput(e.target.value)}
                        className="w-full p-2.5 rounded-lg border bg-transparent"
                      />
                    </div>
                  </div>

                  <Button type="submit" className="w-full" theme="neutral">
                    Submit grade & Award XP
                  </Button>
                </form>
              </Card>
            )}

            {/* FULL LEXICON CARD VIEWER (TEACHER VIEW) */}
            <div className="mt-4">
              <div className="flex justify-between items-center mb-4">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Active Lexicon list ({vocabulary.length} total)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {vocabulary.map((v) => (
                  <Card key={v.id || v.word} theme="neutral" className="p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between select-none">
                        <Badge theme={v.difficulty === 'easy' ? 'green' : v.difficulty === 'hard' ? 'pink' : 'yellow'}>
                          {v.difficulty}
                        </Badge>
                        <span className="text-[9px] text-zinc-400 tracking-wider">Lesson {v.lessonId?.split('-')[1]}</span>
                      </div>
                      <h4 className="text-lg font-black text-zinc-800 dark:text-zinc-100 mt-2">{v.word}</h4>
                      <p className="font-mono text-zinc-400 text-[10px] font-semibold mt-0.5">{v.ipa}</p>
                      
                      <div className="mt-3 text-[11px] space-y-1 text-zinc-650 dark:text-zinc-350 leading-relaxed border-t pt-2 border-zinc-105">
                        <p><strong>Definition:</strong> {v.meaning}</p>
                        {v.translation && <p><strong>VN:</strong> {v.translation}</p>}
                        {v.example && <p className="italic text-zinc-400">"{v.example}"</p>}
                      </div>
                    </div>
                    
                    <div className="mt-4 pt-2 border-t flex justify-end">
                      <Button variant="ghost" className="p-1 min-h-[30px]" onClick={() => handleSoundPlayback(v.word)}>
                        <Volume2 className="w-4.5 h-4.5 text-zinc-400 hover:text-zinc-800" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>

          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="py-8 bg-white/40 dark:bg-zinc-950/20 border-t border-pink-100/60 dark:border-zinc-900 mt-12 text-center text-xs text-zinc-400 space-y-1">
        <p className="font-semibold text-zinc-500">© 2026 Teacher Chloe English. Handcrafted with cute pastel aesthetics, animal stickers, and bows 🎀</p>
        <p className="text-[10px] text-zinc-450 dark:text-zinc-510 font-black uppercase tracking-wider">A highly polished interactive playground for children & student growth</p>
      </footer>

      {/* ============================================================== */}
      {/* GOOGLE SHEETS DYNAMIC TARGET ROUTING & SYNC MODAL */}
      {/* ============================================================== */}
      {showSyncModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <Card theme="blue" className="w-full max-w-lg p-6 relative border-2 border-indigo-900 bg-white dark:bg-zinc-950 overflow-hidden rounded-3xl text-left">
            <div className="absolute top-2 right-2 animate-pulse text-xl">🎀</div>
            
            <div className="flex justify-between items-start mb-4 pb-2 border-b">
              <div>
                <h3 className="font-extrabold text-sm text-zinc-950 dark:text-white flex items-center gap-1.5">
                  <Layers className="w-4.5 h-4.5 text-indigo-500" />
                  Google Sheets Migration & Target Routing (Tùy chọn đồng bộ)
                </h3>
                <p className="text-[10px] text-zinc-500 font-bold mt-0.5">Synchronize spreadsheet vocabulary blocks directly into target students class logs.</p>
              </div>
              <button 
                onClick={() => setShowSyncModal(false)} 
                className="font-black text-xs text-zinc-450 hover:text-rose-600 dark:hover:text-white border px-2 py-0.5 rounded-lg border-zinc-200"
              >
                ✕
              </button>
            </div>

            {/* Targets routing checkboxes */}
            <div className="space-y-4">
              <div>
                <span className="block text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1.5">
                  1. Select Target Students (Chọn Học Viên Trúng Tuyển)
                </span>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {allStudents.map((std) => {
                    const isSelected = selectedSyncTargets.includes(std.id);
                    return (
                      <button
                        key={std.id}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setSelectedSyncTargets(prev => prev.filter(id => id !== std.id));
                          } else {
                            setSelectedSyncTargets(prev => [...prev, std.id]);
                          }
                        }}
                        className={`p-3 border rounded-xl font-bold text-xs text-left transition flex items-center gap-2 ${
                          isSelected
                            ? 'bg-sky-50/70 border-sky-400 text-sky-850 dark:bg-sky-950/30'
                            : 'bg-zinc-50/30 border-zinc-200 text-zinc-550 hover:bg-zinc-100/30'
                        }`}
                      >
                        <span className={`w-4 h-4 rounded flex items-center justify-center border font-sans text-[9px] ${
                          isSelected ? 'bg-indigo-500 border-indigo-600 text-white font-black' : 'border-zinc-300'
                        }`}>
                          {isSelected ? '✓' : ''}
                        </span>
                        <span className="text-sm">{std.avatar}</span>
                        <span>{std.name}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedSyncTargets.length === 0 && (
                  <p className="text-[10px] text-rose-500 font-medium mt-1">⚠️ Warning: Must select at least 1 target learner to route sheet data!</p>
                )}
              </div>

              {/* Progress bar and text */}
              <div className="pt-2 border-t border-zinc-200/50">
                <span className="block text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1.5">
                  2. Integration Tunnel status (Mức độ đồng bộ)
                </span>
                
                <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-2xl border min-h-[75px] flex flex-col justify-center">
                  {syncLoading ? (
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-[10px] font-bold">
                        <span className="text-zinc-650 dark:text-zinc-305 animate-pulse">{syncProgressText}</span>
                        <span className="font-mono text-zinc-700 dark:text-zinc-250">{syncPercentage}%</span>
                      </div>
                      {/* Progress Meter bar */}
                      <div className="w-full h-2 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-teal-400 to-indigo-500 rounded-full transition-all duration-300" 
                          style={{ width: `${syncPercentage}%` }} 
                        />
                      </div>
                    </div>
                  ) : syncStatus.text ? (
                    <div className="space-y-1">
                      <span className={`text-[11px] font-black block ${syncStatus.type === 'success' ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {syncStatus.type === 'success' ? '✓ Deploy successful!' : '✗ Deploy failed!'}
                      </span>
                      <p className="text-[10px] text-stone-650 dark:text-zinc-400 leading-normal">{syncStatus.text}</p>
                    </div>
                  ) : (
                    <p className="text-[10.5px] italic text-zinc-400 text-center">Ready to connect to sheet pipeline. Ready with {selectedSyncTargets.length} recipients.</p>
                  )}
                </div>
              </div>

              {/* Submit Actions */}
              <div className="flex gap-2 pt-2 border-t">
                <Button
                  theme="neutral"
                  variant="outline"
                  className="flex-1 font-bold text-xs"
                  onClick={() => setShowSyncModal(false)}
                >
                  Cancel
                </Button>
                
                <Button
                  theme="blue"
                  className="flex-1 font-black text-xs min-h-[35px] bg-[#E75A7C] hover:bg-[#D63E63] border-none text-white shadow-xs"
                  disabled={syncLoading || selectedSyncTargets.length === 0}
                  onClick={handleStartSheetSync}
                >
                  {syncLoading ? 'Syncing...' : 'Deploy Data Now 🚀'}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
