import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  Timestamp
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `doc_${Date.now()}`;
}

export function truncateStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

export function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeStringList(arr: unknown, maxItems: number, maxItemLen = 240): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxItemLen));
}

export interface UserProfileData {
  fullName: string;
  email: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: string;
  emergencyContact: string;
  preExistingConditions: string;
  pregnancyLmpDate: string;
  location: string;
}

export interface CloudDiagnosisRecord {
  id: string;
  sourceType: 'anatomical' | 'department' | 'maternal';
  title: string;
  subtitle: string;
  triageTier: string;
  triageTitle: string;
  score: number;
  symptomsSummary: string;
  icd11Codes: string[];
  recommendedSpecialist: string;
  clinicalSummary: string;
  recommendedTests: string[];
  createdAtLabel: string;
}

export function sanitizeUserProfileForFirestore(
  uid: string,
  profile: UserProfileData,
  existingCreatedAt?: Timestamp
) {
  const validGender =
    profile.gender === 'Male' || profile.gender === 'Female' || profile.gender === 'Other'
      ? profile.gender
      : 'Male';

  return {
    uid: sanitizeDocId(uid),
    fullName: truncateStr(profile.fullName, 120, 'Patient'),
    email: truncateStr(profile.email, 180, ''),
    age: clampNum(profile.age, 1, 120, 34),
    gender: validGender,
    bloodGroup: truncateStr(profile.bloodGroup, 12, ''),
    emergencyContact: truncateStr(profile.emergencyContact, 40, ''),
    preExistingConditions: truncateStr(profile.preExistingConditions, 500, ''),
    pregnancyLmpDate: truncateStr(profile.pregnancyLmpDate, 20, ''),
    location: truncateStr(profile.location, 140, 'Noakhali, Bangladesh'),
    ...(existingCreatedAt ? { createdAt: existingCreatedAt } : {}),
  };
}

export { firebaseConfig };
