/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HomeworkTask, HomeworkStatus } from '../types/database';
import { appConfig } from '../config/appConfig';
import { db, isFirebaseSupported, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, getDocs, doc, setDoc, query, where, addDoc } from 'firebase/firestore';

export const MOCK_HOMEWORK: HomeworkTask[] = [
  {
    id: "homework-01",
    studentId: "student-linh",
    title: "Lesson 1: Warm-hearted Connections",
    type: "vocabulary",
    status: "submitted",
    questions: [
      "Define 'Warm-hearted' and use it in an English sentence describing a friend.",
      "What is the difference between being 'Sincere' and being polite? Give brief answers."
    ],
    answers: [
      "Warm-hearted means kind. Example: My grandmother is a warm-hearted lady who cooks for the poor.",
      "Sincere means honest and real, while polite might just be holding public etiquette without true feelings."
    ],
    score: 80,
    feedback: "Excellent insights Linh! Your sentence was beautifully drafted. Keep it up!",
    createdAt: "2026-05-30T10:00:00Z"
  },
  {
    id: "homework-02",
    studentId: "student-linh",
    title: "Lesson 2: Pronunciation & Audio Cafe",
    type: "pronunciation",
    status: "pending",
    questions: [
      "Pronounce the word 'Delectable' with correct syllables and accent.",
      "Read out: 'The cozy aroma of freshly ground coffee makes me ecstatic.'"
    ],
    answers: [],
    createdAt: "2026-06-01T09:00:00Z"
  },
  {
    id: "homework-03",
    studentId: "student-minh",
    title: "Lesson 1: Everyday Greetings",
    type: "translation",
    status: "pending",
    questions: [
      "Translate to English: Sưu tập những từ vựng chân thành và nhiệt huyết nhất.",
      "Translate to Vietnamese: 'Linh is an enthusiastic teacher with a warm-hearted response direct to her students.'"
    ],
    answers: [],
    createdAt: "2026-06-01T15:00:00Z"
  }
];

class HomeworkService {
  private activeHomework: HomeworkTask[] = [...MOCK_HOMEWORK];

  /**
   * Fetch homework tasks for a specific student, or all tasks if teacher calls this.
   */
  public async getHomework(studentId?: string): Promise<HomeworkTask[]> {
    if (appConfig.features.useMockData || !isFirebaseSupported || !db) {
      if (studentId) {
        return this.activeHomework.filter(h => h.studentId === studentId);
      }
      return this.activeHomework;
    }

    try {
      const colRef = collection(db, 'homework');
      let snap;
      if (studentId) {
        snap = await getDocs(query(colRef, where('studentId', '==', studentId)));
      } else {
        snap = await getDocs(colRef);
      }
      const list: HomeworkTask[] = [];
      snap.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as HomeworkTask);
      });
      return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'homework');
      return this.activeHomework; // fallback
    }
  }

  /**
   * Assign a new task to custom students (from teacher portal)
   */
  public async assignHomework(task: Omit<HomeworkTask, 'id' | 'status' | 'createdAt'>): Promise<HomeworkTask> {
    const fresh: HomeworkTask = {
      ...task,
      id: `homework-${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    if (appConfig.features.useMockData || !isFirebaseSupported || !db) {
      this.activeHomework.unshift(fresh);
      return fresh;
    }

    try {
      const colRef = collection(db, 'homework');
      await setDoc(doc(colRef, fresh.id), fresh);
      return fresh;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `homework/${fresh.id}`);
      throw error;
    }
  }

  /**
   * Submit answers from student
   */
  public async submitHomework(homeworkId: string, answers: string[]): Promise<HomeworkTask> {
    if (appConfig.features.useMockData || !isFirebaseSupported || !db) {
      const idx = this.activeHomework.findIndex(h => h.id === homeworkId);
      if (idx !== -1) {
        this.activeHomework[idx] = {
          ...this.activeHomework[idx],
          answers,
          status: 'submitted'
        };
        return this.activeHomework[idx];
      }
      throw new Error("Homework task not found");
    }

    try {
      const docRef = doc(db, 'homework', homeworkId);
      const updates = {
        answers,
        status: 'submitted' as const
      };
      await setDoc(docRef, updates, { merge: true });
      
      // Get complete merged record
      const snap = await getDocs(query(collection(db, 'homework'), where('id', '==', homeworkId)));
      if (!snap.empty) {
        return { id: snap.docs[0].id, ...snap.docs[0].data() } as HomeworkTask;
      }
      throw new Error("Submitted but fetching updated record failed");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `homework/${homeworkId}`);
      throw error;
    }
  }

  /**
   * Teacher grades student's submission
   */
  public async gradeHomework(homeworkId: string, score: number, feedback: string): Promise<HomeworkTask> {
    if (appConfig.features.useMockData || !isFirebaseSupported || !db) {
      const idx = this.activeHomework.findIndex(h => h.id === homeworkId);
      if (idx !== -1) {
        this.activeHomework[idx] = {
          ...this.activeHomework[idx],
          score,
          feedback,
          status: 'reviewed'
        };
        return this.activeHomework[idx];
      }
      throw new Error("Homework task not found");
    }

    try {
      const docRef = doc(db, 'homework', homeworkId);
      const updates = {
        score,
        feedback,
        status: 'reviewed' as const
      };
      await setDoc(docRef, updates, { merge: true });
      
      // Return complete
      const snap = await getDocs(query(collection(db, 'homework'), where('id', '==', homeworkId)));
      if (!snap.empty) {
        return { id: snap.docs[0].id, ...snap.docs[0].data() } as HomeworkTask;
      }
      throw new Error("Graded but fetching updated record failed");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `homework/${homeworkId}`);
      throw error;
    }
  }
}

export const homeworkService = new HomeworkService();
