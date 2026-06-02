/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore, doc, getDocFromServer } from 'firebase/firestore';
import { appConfig } from '../config/appConfig';

let firebaseApp;
export let db: Firestore | null = null;
export let auth: Auth | null = null;
export let isFirebaseSupported = false;

// Attempt to load and initialize Firebase safely
try {
  // Try to use appConfig.firebase or fallback keys.
  // Since we also have standard environment variables, we can check those.
  const config = {
    apiKey: appConfig.firebase.apiKey || (import.meta as any).env.VITE_FIREBASE_API_KEY || "",
    authDomain: appConfig.firebase.authDomain || (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN || "",
    projectId: appConfig.firebase.projectId || (import.meta as any).env.VITE_FIREBASE_PROJECT_ID || "",
    storageBucket: appConfig.firebase.storageBucket || (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET || "",
  };

  if (config.apiKey && config.projectId) {
    if (!getApps().length) {
      firebaseApp = initializeApp(config);
    } else {
      firebaseApp = getApp();
    }
    db = getFirestore(firebaseApp);
    auth = getAuth(firebaseApp);
    isFirebaseSupported = true;

    // Test connection asynchronously to avoid startup blockage
    const testConnection = async () => {
      try {
        if (db) {
          await getDocFromServer(doc(db, 'test', 'connection'));
        }
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.warn("Please check your Firebase configuration: Client is offline.");
        }
      }
    };
    testConnection();
  } else {
    console.log("Firebase config not fully configured. Using featureFlags.useMockData logic.");
  }
} catch (e) {
  console.error("Firebase failed to initialize:", e);
}

// Error diagnostic helper to provide rich JSON context on security access declines (as required by Firestore guidelines)
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
      isAnonymous: auth?.currentUser?.isAnonymous || null,
      tenantId: auth?.currentUser?.tenantId || null,
    },
    operationType,
    path
  };
  console.error('Firestore Access Exception:', JSON.stringify(errInfo, null, 2));
  throw new Error(JSON.stringify(errInfo));
}
