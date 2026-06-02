/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UserProfile, StudentProgress } from '../types/database';
import { appConfig } from '../config/appConfig';
import { db, auth, isFirebaseSupported } from '../lib/firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

// Default static mocks to make the platform beautiful out-of-the-box
export const MOCK_USERS: UserProfile[] = [
  {
    id: "teacher-arthur",
    role: "teacher",
    name: "Mr. Arthur Pendragon",
    avatar: "👨‍🏫",
    xp: 0,
    level: 1,
    createdAt: "2026-01-01T08:00:00Z"
  },
  {
    id: "student-linh",
    role: "student",
    name: "Linh Nguyen",
    avatar: "🌸",
    xp: 340,
    level: 2,
    createdAt: "2026-02-15T09:30:00Z",
    themeAccent: "pink"
  },
  {
    id: "student-minh",
    role: "student",
    name: "Minh Tran",
    avatar: "🦊",
    xp: 120,
    level: 1,
    createdAt: "2026-03-01T10:00:00Z",
    themeAccent: "blue"
  },
  {
    id: "student-alex",
    role: "student",
    name: "Alex Carter",
    avatar: "🦕",
    xp: 620,
    level: 3,
    createdAt: "2026-04-10T14:20:00Z",
    themeAccent: "green"
  }
];

export const MOCK_PROGRESS: Record<string, StudentProgress> = {
  "student-linh": {
    studentId: "student-linh",
    xp: 340,
    streak: 5,
    completedLessons: ["lesson-01", "lesson-02"],
    lastActiveDate: "2026-06-01",
    unlockedBadges: ["vocab_rookie", "streak_star"]
  },
  "student-minh": {
    studentId: "student-minh",
    xp: 120,
    streak: 2,
    completedLessons: ["lesson-01"],
    lastActiveDate: "2026-06-02",
    unlockedBadges: []
  },
  "student-alex": {
    studentId: "student-alex",
    xp: 620,
    streak: 0,
    completedLessons: ["lesson-01", "lesson-02", "lesson-03"],
    lastActiveDate: "2026-05-25",
    unlockedBadges: ["vocab_rookie", "vocab_knight"]
  }
};

class AuthService {
  private currentUser: UserProfile | null = null;
  private authListeners: ((user: UserProfile | null) => void)[] = [];

  constructor() {
    this.init();
  }

  private init() {
    // If we can use real Firebase, subscribe to user state changes
    if (isFirebaseSupported && auth && !appConfig.features.useMockData) {
      onAuthStateChanged(auth, async (fbUser: FirebaseUser | null) => {
        if (fbUser) {
          try {
            const profile = await this.fetchFirebaseUserProfile(fbUser.uid);
            if (profile) {
              this.setCurrentUser(profile);
            } else {
              // Self register missing profile safely
              const newProfile: UserProfile = {
                id: fbUser.uid,
                role: 'student', // default role
                name: fbUser.displayName || fbUser.email?.split('@')[0] || 'English Student',
                avatar: '🎓',
                xp: 0,
                level: 1,
                createdAt: new Date().toISOString(),
                themeAccent: 'blue'
              };
              if (db) {
                await setDoc(doc(db, 'users', fbUser.uid), newProfile);
              }
              this.setCurrentUser(newProfile);
            }
          } catch (err) {
            console.error("Error matching profile state:", err);
            this.setCurrentUser(null);
          }
        } else {
          this.setCurrentUser(null);
        }
      });
    } else {
      // Offline / LocalStorage session caching for superb developer test cycle
      const cached = localStorage.getItem("tutoring_current_user");
      if (cached) {
        try {
          this.currentUser = JSON.parse(cached);
        } catch (_) {
          this.currentUser = null;
        }
      }
    }
  }

  private setCurrentUser(user: UserProfile | null) {
    this.currentUser = user;
    if (user) {
      localStorage.setItem("tutoring_current_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("tutoring_current_user");
    }
    this.authListeners.forEach(listener => listener(user));
  }

  public subscribe(listener: (user: UserProfile | null) => void) {
    this.authListeners.push(listener);
    listener(this.currentUser); // immediate trigger
    return () => {
      this.authListeners = this.authListeners.filter(l => l !== listener);
    };
  }

  public getCurrentUser(): UserProfile | null {
    return this.currentUser;
  }

  private async fetchFirebaseUserProfile(uid: string): Promise<UserProfile | null> {
    if (!db) return null;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }
    } catch (e) {
      console.error("Failed to load custom profile from firestore:", e);
    }
    return null;
  }

  /**
   * Log in user
   */
  public async login(email: string, role: 'student' | 'teacher'): Promise<UserProfile> {
    const cleanEmail = email.toLowerCase().trim();

    if (appConfig.features.useMockData || !isFirebaseSupported || !auth) {
      // Find matching mock user
      let matched = MOCK_USERS.find(u => {
        if (role === 'teacher') return u.role === 'teacher';
        // For students, find specific match or fall back to any student
        if (cleanEmail.includes('linh')) return u.id === 'student-linh';
        if (cleanEmail.includes('minh')) return u.id === 'student-minh';
        if (cleanEmail.includes('alex')) return u.id === 'student-alex';
        return u.role === 'student';
      });

      if (!matched) {
        // Create custom user profile
        matched = {
          id: `student-custom-${Date.now()}`,
          role: role,
          name: email.split('@')[0],
          avatar: role === 'teacher' ? '👨‍🏫' : '🦊',
          xp: 0,
          level: 1,
          createdAt: new Date().toISOString(),
          themeAccent: 'blue'
        };
        MOCK_USERS.push(matched);
        if (role === 'student') {
          MOCK_PROGRESS[matched.id] = {
            studentId: matched.id,
            xp: 0,
            streak: 1,
            completedLessons: [],
            lastActiveDate: new Date().toISOString().split('T')[0],
            unlockedBadges: []
          };
        }
      }
      this.setCurrentUser(matched);
      return matched;
    }

    // Real Firebase Email Authenticator
    try {
      // Use standard default secret password or trigger login
      const credential = await signInWithEmailAndPassword(auth, cleanEmail, "Password123!");
      const profile = await this.fetchFirebaseUserProfile(credential.user.uid);
      if (profile) {
        if (profile.role !== role) {
          throw new Error(`Unauthorized role access! Your account is registered as a ${profile.role}.`);
        }
        this.setCurrentUser(profile);
        return profile;
      }
      throw new Error("User account valid but profile document missing in Firestore /users collection.");
    } catch (err: any) {
      console.error("Firebase auth login failure:", err);
      throw err;
    }
  }

  /**
   * Sign-up new student
   */
  public async signupStudent(name: string, email: string, accent: 'pink' | 'blue' | 'green' | 'yellow'): Promise<UserProfile> {
    const cleanEmail = email.toLowerCase().trim();

    if (appConfig.features.useMockData || !isFirebaseSupported || !auth || !db) {
      const newUser: UserProfile = {
        id: `student-sync-${Date.now()}`,
        role: 'student',
        name: name,
        avatar: "🎓",
        xp: 0,
        level: 1,
        createdAt: new Date().toISOString(),
        themeAccent: accent
      };
      MOCK_USERS.push(newUser);
      MOCK_PROGRESS[newUser.id] = {
        studentId: newUser.id,
        xp: 0,
        streak: 1,
        completedLessons: [],
        lastActiveDate: new Date().toISOString().split('T')[0],
        unlockedBadges: []
      };
      this.setCurrentUser(newUser);
      return newUser;
    }

    try {
      const credential = await createUserWithEmailAndPassword(auth, cleanEmail, "Password123!");
      const newUser: UserProfile = {
        id: credential.user.uid,
        role: 'student',
        name: name,
        avatar: "🎓",
        xp: 0,
        level: 1,
        createdAt: new Date().toISOString(),
        themeAccent: accent
      };
      
      // Save profile to Firestore
      await setDoc(doc(db, 'users', credential.user.uid), newUser);
      
      // Seed student progress too
      const progressDoc: StudentProgress = {
        studentId: credential.user.uid,
        xp: 0,
        streak: 1,
        completedLessons: [],
        lastActiveDate: new Date().toISOString().split('T')[0],
        unlockedBadges: []
      };
      await setDoc(doc(db, 'progress', credential.user.uid), progressDoc);

      this.setCurrentUser(newUser);
      return newUser;
    } catch (err: any) {
      console.error("Sign up failure in Firebase Auth:", err);
      throw err;
    }
  }

  /**
   * Logout session
   */
  public async logout(): Promise<void> {
    if (!appConfig.features.useMockData && isFirebaseSupported && auth) {
      await signOut(auth);
    }
    this.setCurrentUser(null);
  }

  /**
   * For student to change color accent theme preference dynamically
   */
  public async updateThemeAccent(accent: 'pink' | 'blue' | 'green' | 'yellow'): Promise<void> {
    if (!this.currentUser) return;
    const updated = { ...this.currentUser, themeAccent: accent };
    this.setCurrentUser(updated);

    // Save to Firestore if real backend is on
    if (!appConfig.features.useMockData && isFirebaseSupported && db) {
      try {
        await setDoc(doc(db, 'users', this.currentUser.id), { themeAccent: accent }, { merge: true });
      } catch (err) {
        console.error("Theme updates sync to Firestore blocked:", err);
      }
    }
  }
}

export const authService = new AuthService();
