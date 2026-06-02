/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface UserProfile {
  id: string;
  role: 'teacher' | 'student';
  name: string;
  avatar: string; // URL or emoji icon
  xp: number;
  level: number;
  createdAt: string;
  themeAccent?: 'pink' | 'blue' | 'green' | 'yellow';
}

export interface VocabularyItem {
  id?: string; // Firestore doc ID
  word: string;
  ipa: string;
  meaning: string;
  example: string;
  translation: string;
  audioURL: string;
  imageURL: string;
  lessonId: string;
  difficulty: 'easy' | 'medium' | 'hard';
  partOfSpeech?: string;
  studentIds?: string[];
}

export type HomeworkStatus = 'pending' | 'submitted' | 'reviewed';

export interface HomeworkTask {
  id: string;
  studentId: string;
  title: string;
  type: 'vocabulary' | 'pronunciation' | 'translation';
  status: HomeworkStatus;
  questions: string[]; // List of words or prompts
  answers?: string[];  // Submissions
  score?: number;      // e.g., XP or correct percentage
  feedback?: string;   // Review feedback from teacher
  createdAt: string;
}

export interface StudentProgress {
  studentId: string;
  xp: number;
  streak: number;
  completedLessons: string[]; // List of lessonIds
  lastActiveDate?: string;     // YYYY-MM-DD
  unlockedBadges: string[];   // list of badge ids
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  xpRequired: number;
}
