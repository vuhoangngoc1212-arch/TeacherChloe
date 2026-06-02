/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { VocabularyItem, StudentProgress } from '../types/database';
import { appConfig } from '../config/appConfig';
import { db, isFirebaseSupported, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, getDocs, doc, setDoc, query, where, addDoc } from 'firebase/firestore';
import { MOCK_PROGRESS, MOCK_USERS } from './authService';

export const MOCK_VOCABULARY: VocabularyItem[] = [
  // Lesson 1: Everyday Conversation (Easy)
  {
    id: "vocab-01",
    word: "Warm-hearted",
    ipa: "/ˌwɔːrm ˈhɑːr.tɪd/",
    meaning: "Kind, friendly, and sympathetic.",
    example: "Linh is a warm-hearted teacher who always helps her student feel comfortable.",
    translation: "Ấm áp, nhân hậu, tốt bụng",
    audioURL: "",
    imageURL: "https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=400&q=80",
    lessonId: "lesson-01",
    difficulty: "easy"
  },
  {
    id: "vocab-02",
    word: "Sincere",
    ipa: "/sɪnˈsɪr/",
    meaning: "Honest, genuine, and free from pretense.",
    example: "Please accept our sincere apologies for the inconvenience caused.",
    translation: "Chân thành, chân thật",
    audioURL: "",
    imageURL: "https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=400&q=80",
    lessonId: "lesson-01",
    difficulty: "easy"
  },
  {
    id: "vocab-03",
    word: "Enthusiastic",
    ipa: "/ɪnˌθuː.ziˈæs.tɪk/",
    meaning: "Showing intense and eager enjoyment, interest, or approval.",
    example: "The class was enthusiastic about starting the new creative design lesson.",
    translation: "Hăng hái, nhiệt huyết, nhiệt tình",
    audioURL: "",
    imageURL: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=400&q=80",
    lessonId: "lesson-01",
    difficulty: "medium"
  },

  // Lesson 2: Food & Coffee (Medium)
  {
    id: "vocab-04",
    word: "Aroma",
    ipa: "/əˈroʊ.mə/",
    meaning: "A distinctive, typically pleasant smell.",
    example: "The mouth-watering aroma of fresh coffee filled the cozy cafe.",
    translation: "Mùi hương, hương thơm ngào ngạt",
    audioURL: "",
    imageURL: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400&q=80",
    lessonId: "lesson-02",
    difficulty: "easy"
  },
  {
    id: "vocab-05",
    word: "Delicious",
    ipa: "/dɪˈlɪʃ.əs/",
    meaning: "Highly pleasant to the taste buds.",
    example: "This bakery is famous for its delicious milk-cream croissants.",
    translation: "Thơm ngon, vị ngon miệng",
    audioURL: "",
    imageURL: "https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=400&q=80",
    lessonId: "lesson-02",
    difficulty: "easy"
  },
  {
    id: "vocab-06",
    word: "Delectable",
    ipa: "/dɪˈlek.tə.bəl/",
    meaning: "Extremely pleasing, exquisite or delicious (high-end alternative).",
    example: "She baked a delectable chocolate fudge cake for the student's graduation.",
    translation: "Thơm ngon hảo hạng, tinh tế",
    audioURL: "",
    imageURL: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&q=80",
    lessonId: "lesson-02",
    difficulty: "hard"
  },

  // Lesson 3: Work & Ambitions (Hard)
  {
    id: "vocab-07",
    word: "Ubiquitous",
    ipa: "/juːˈbɪk.wə.t̬əs/",
    meaning: "Present, appearing, or found everywhere.",
    example: "English has become ubiquitous, spoken in corporate boardrooms worldwide.",
    translation: "Khắp nơi, phổ biến rộng rãi",
    audioURL: "",
    imageURL: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400&q=80",
    lessonId: "lesson-03",
    difficulty: "hard"
  },
  {
    id: "vocab-08",
    word: "Eloquent",
    ipa: "/ˈel.ə.kwənt/",
    meaning: "Fluent, forceful, and persuasive in speaking or writing.",
    example: "His eloquent speech about lifelong learning moved many people to tears.",
    translation: "Hùng biện, có tài ăn nói lưu loát",
    audioURL: "",
    imageURL: "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=400&q=80",
    lessonId: "lesson-03",
    difficulty: "hard"
  },
  {
    id: "vocab-09",
    word: "Alleviate",
    ipa: "/əˈliː.vi.eɪt/",
    meaning: "To make suffering, deficiency, or a problem less severe.",
    example: "Interactive tutoring apps greatly alleviate a learner's test anxiety.",
    translation: "Làm giảm bớt, xoa dịu (nỗi lo, nỗi đau)",
    audioURL: "",
    imageURL: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=400&q=80",
    lessonId: "lesson-03",
    difficulty: "medium"
  }
];

class VocabularyService {
  private activeVocabulary: VocabularyItem[] = [...MOCK_VOCABULARY];

  /**
   * Fetch vocabulary items based on current active configs
   */
  public async getVocabulary(): Promise<VocabularyItem[]> {
    if (appConfig.features.useMockData || !isFirebaseSupported || !db) {
      return this.activeVocabulary;
    }

    try {
      const colRef = collection(db, 'vocabulary');
      const snap = await getDocs(colRef);
      const items: VocabularyItem[] = [];
      snap.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as VocabularyItem);
      });
      
      if (items.length > 0) {
        this.activeVocabulary = items;
      }
      return this.activeVocabulary;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'vocabulary');
      return this.activeVocabulary;
    }
  }

  /**
   * Add a new vocabulary card directly (from teacher portal)
   */
  public async addVocabularyItem(item: Omit<VocabularyItem, 'id'>): Promise<VocabularyItem> {
    if (appConfig.features.useMockData || !isFirebaseSupported || !db) {
      const mockNew: VocabularyItem = {
        ...item,
        id: `vocab-${Date.now()}`
      };
      this.activeVocabulary.unshift(mockNew);
      return mockNew;
    }

    try {
      const colRef = collection(db, 'vocabulary');
      const docRef = await addDoc(colRef, item);
      const created: VocabularyItem = {
        id: docRef.id,
        ...item
      };
      // Insert in local cache
      this.activeVocabulary.unshift(created);
      return created;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'vocabulary');
      throw error;
    }
  }

  /**
   * Fetch particular student progress data (XP, Streaks, Badge, Completed lessons)
   */
  public async getStudentProgress(studentId: string): Promise<StudentProgress> {
    if (appConfig.features.useMockData || !isFirebaseSupported || !db) {
      if (!MOCK_PROGRESS[studentId]) {
        MOCK_PROGRESS[studentId] = {
          studentId,
          xp: 0,
          streak: 1,
          completedLessons: [],
          lastActiveDate: new Date().toISOString().split('T')[0],
          unlockedBadges: []
        };
      }
      return MOCK_PROGRESS[studentId];
    }

    try {
      const docRef = doc(db, 'progress', studentId);
      const snap = await getDocs(query(collection(db, 'progress'), where('studentId', '==', studentId)));
      
      if (!snap.empty) {
        return snap.docs[0].data() as StudentProgress;
      } else {
        // Create initial default progress document
        const initProgress: StudentProgress = {
          studentId,
          xp: 0,
          streak: 1,
          completedLessons: [],
          lastActiveDate: new Date().toISOString().split('T')[0],
          unlockedBadges: []
        };
        await setDoc(doc(db, 'progress', studentId), initProgress);
        return initProgress;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `progress/${studentId}`);
      throw error;
    }
  }

  /**
   * Update student progress XP, streak, badges
   */
  public async updateProgress(studentId: string, updates: Partial<StudentProgress>): Promise<void> {
    if (appConfig.features.useMockData || !isFirebaseSupported || !db) {
      const current = MOCK_PROGRESS[studentId] || {
        studentId,
        xp: 0,
        streak: 1,
        completedLessons: [],
        lastActiveDate: new Date().toISOString().split('T')[0],
        unlockedBadges: []
      };

      MOCK_PROGRESS[studentId] = {
        ...current,
        ...updates
      };
      
      // Keep main MOCK_USERS scores synchronized
      const userIdx = MOCK_USERS.findIndex((u: any) => u.id === studentId);
      if (userIdx !== -1) {
        const u = MOCK_USERS[userIdx];
        u.xp = updates.xp ?? u.xp;
        u.level = Math.floor((updates.xp ?? u.xp) / 250) + 1;
      }
      return;
    }

    try {
      await setDoc(doc(db, 'progress', studentId), updates, { merge: true });
      await setDoc(doc(db, 'users', studentId), {
        xp: updates.xp,
        level: updates.xp ? Math.floor(updates.xp / 250) + 1 : undefined
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `progress/${studentId}`);
    }
  }

  /**
   * Reset vocabulary list to original default mock vocabularies (to help teachers reset/delete custom tests easily)
   */
  public async resetToDefaultSample() {
    this.activeVocabulary = [...MOCK_VOCABULARY];
    return this.activeVocabulary;
  }
}

export const vocabularyService = new VocabularyService();
