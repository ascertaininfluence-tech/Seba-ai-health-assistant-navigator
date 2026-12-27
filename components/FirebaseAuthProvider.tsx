'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
  useSyncExternalStore
} from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  signOut
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  testConnection,
  OperationType,
  handleFirestoreError,
  sanitizeDocId,
  truncateStr,
  clampNum,
  sanitizeStringList,
  sanitizeUserProfileForFirestore,
  UserProfileData,
  CloudDiagnosisRecord
} from '../lib/firebase';
import type {
  MonthlyVitalEntry,
  MaternalStorageState,
  LabBiomarker,
  KickSessionEntry
} from '../lib/healthTypes';
import type { PdfDownloadResult } from '../lib/pdfExport';

// LocalStorage keys (Guest / Demo Mode & offline fallback)
export const PROFILE_STORAGE_KEY = 'shn_user_profile_v1';
export const HISTORY_STORAGE_KEY = 'shn_diagnosis_history_v1';
export const MONTHLY_STORAGE_KEY = 'shn_monthly_health_records_v1';
export const MONTHLY_CLEARED_KEY = 'shn_monthly_sample_cleared_v1';
export const MATERNAL_STORAGE_KEY = 'shn_maternal_hub_state_v1';

function getPastMonthStr(monthsAgo: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  return d.toISOString().slice(0, 7);
}

function getDefaultLmpDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 140);
  return d.toISOString().slice(0, 10);
}

export const DEFAULT_USER_PROFILE: UserProfileData = {
  fullName: '',
  email: '',
  age: 34,
  gender: 'Male',
  bloodGroup: '',
  emergencyContact: '',
  preExistingConditions: '',
  pregnancyLmpDate: '',
  location: 'Noakhali, Bangladesh',
};

export const DEFAULT_MATERNAL_STATE: MaternalStorageState = {
  lmpDate: getDefaultLmpDate(),
  kickCount: 0,
  kickTimestamps: [],
  kickHistory: [],
  bagChecked: [],
  ancChecked: [],
};

export const DEFAULT_SAMPLE_MONTHLY_RECORDS: MonthlyVitalEntry[] = [
  {
    id: 'sample_m3',
    monthYear: getPastMonthStr(3),
    systolic: 138,
    diastolic: 88,
    fastingSugarMmol: 7.4,
    weightKg: 76.5,
    heightCm: 170,
    bmi: 26.5,
    heartRate: 84,
    spo2: 97,
    healthScore: 68,
    trendDirection: 'WARNING',
    aiSummary:
      'তিন মাস আগে রক্তের শর্করা ও রক্তচাপ কিছুটা বেশি ছিল এবং বিএমআই অতিরিক্ত ওজনের দিকে ছিল। নিয়মিত হাঁটা ও খাদ্যাভ্যাস নিয়ন্ত্রণের পরামর্শ দেওয়া হয়েছিল।',
    aiHighlights: ['SpO2 স্বাভাবিক (97%)'],
    aiWarnings: ['ফাস্টিং ব্লাড সুগার ৭.৪ mmol/L (বেশি)', 'রক্তচাপ ১৩৮/৮৮ mmHg (বর্ডারলাইন উচ্চ)'],
    biomarkers: [
      { name: 'HbA1c', loinc_code: '4548-4', value: '6.9', unit: '%', reference_range: '< 5.7%', status: 'HIGH' },
      { name: 'Total Cholesterol', loinc_code: '2093-3', value: '218', unit: 'mg/dL', reference_range: '< 200', status: 'HIGH' },
      { name: 'Hemoglobin', loinc_code: '718-7', value: '13.4', unit: 'g/dL', reference_range: '13.0-17.0', status: 'NORMAL' }
    ],
    isSample: true,
    createdAt: new Date(Date.now() - 90 * 86400000).toISOString()
  },
  {
    id: 'sample_m2',
    monthYear: getPastMonthStr(2),
    systolic: 130,
    diastolic: 84,
    fastingSugarMmol: 6.5,
    weightKg: 74.8,
    heightCm: 170,
    bmi: 25.9,
    heartRate: 79,
    spo2: 98,
    healthScore: 76,
    trendDirection: 'IMPROVING',
    aiSummary:
      'আগের মাসের তুলনায় রক্তের শর্করা ও রক্তচাপ উভয়ই কমে এসেছে। ওজন ১.৭ কেজি কমেছে এবং হৃদস্পন্দন স্থিতিশীল রয়েছে।',
    aiHighlights: ['সুগার ৭.৪ থেকে ৬.৫ mmol/L-এ নেমেছে', 'রক্তচাপ ১৩০/৮৪ mmHg-এ উন্নত হয়েছে'],
    aiWarnings: ['সুগার এখনো প্রি-ডায়াবেটিক পর্যায়ে'],
    biomarkers: [
      { name: 'Serum Creatinine', loinc_code: '2160-0', value: '1.0', unit: 'mg/dL', reference_range: '0.7-1.3', status: 'NORMAL' },
      { name: 'SGPT (ALT)', loinc_code: '1742-6', value: '46', unit: 'U/L', reference_range: '7-40', status: 'BORDERLINE' }
    ],
    isSample: true,
    createdAt: new Date(Date.now() - 60 * 86400000).toISOString()
  },
  {
    id: 'sample_m1',
    monthYear: getPastMonthStr(1),
    systolic: 122,
    diastolic: 80,
    fastingSugarMmol: 5.7,
    weightKg: 73.2,
    heightCm: 170,
    bmi: 25.3,
    heartRate: 74,
    spo2: 98,
    healthScore: 86,
    trendDirection: 'IMPROVING',
    aiSummary:
      'ধারাবাহিক উন্নতি দেখা যাচ্ছে! রক্তচাপ প্রায় স্বাভাবিক (১২২/৮০ mmHg) এবং ফাস্টিং সুগার ৫.৭ mmol/L-এ নেমেছে। এই রুটিন বজায় রাখুন।',
    aiHighlights: ['ওভারঅল হেলথ স্কোর ৮৬/১০০ (+১০ পয়েন্ট উন্নতি)', 'রক্তচাপ স্বাভাবিক সীমার কাছাকাছি', 'হিমোগ্লোবিন ও SGPT স্বাভাবিক'],
    aiWarnings: [],
    biomarkers: [
      { name: 'HbA1c', loinc_code: '4548-4', value: '6.1', unit: '%', reference_range: '< 5.7%', status: 'BORDERLINE' },
      { name: 'Hemoglobin', loinc_code: '718-7', value: '14.1', unit: 'g/dL', reference_range: '13.0-17.0', status: 'NORMAL' },
      { name: 'SGPT (ALT)', loinc_code: '1742-6', value: '34', unit: 'U/L', reference_range: '7-40', status: 'NORMAL' },
      { name: 'Total Cholesterol', loinc_code: '2093-3', value: '188', unit: 'mg/dL', reference_range: '< 200', status: 'NORMAL' }
    ],
    isSample: true,
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString()
  }
];

const DEFAULT_PROFILE_JSON = JSON.stringify(DEFAULT_USER_PROFILE);
const DEFAULT_HISTORY_JSON = '[]';
const DEFAULT_MONTHLY_JSON = JSON.stringify(DEFAULT_SAMPLE_MONTHLY_RECORDS);
const DEFAULT_MATERNAL_JSON = JSON.stringify(DEFAULT_MATERNAL_STATE);

// Generic localStorage snapshot helpers for SSR-safe hydration
function subscribeLocalEvent(eventName: string) {
  return (callback: () => void) => {
    window.addEventListener('storage', callback);
    window.addEventListener(eventName, callback);
    return () => {
      window.removeEventListener('storage', callback);
      window.removeEventListener(eventName, callback);
    };
  };
}

function getLocalSnapshot(key: string, fallbackJson: string): string {
  if (typeof window === 'undefined') return fallbackJson;
  return window.localStorage.getItem(key) || fallbackJson;
}

function getMonthlyLocalSnapshot(): string {
  if (typeof window === 'undefined') return DEFAULT_MONTHLY_JSON;
  const raw = window.localStorage.getItem(MONTHLY_STORAGE_KEY);
  if (raw !== null) return raw;
  const cleared = window.localStorage.getItem(MONTHLY_CLEARED_KEY) === 'true';
  return cleared ? '[]' : DEFAULT_MONTHLY_JSON;
}

function writeLocalJson(key: string, eventName: string, value: unknown) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(eventName));
}

export function writeMonthlyLocalRecords(records: MonthlyVitalEntry[], sampleCleared = false) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(MONTHLY_STORAGE_KEY, JSON.stringify(records));
  if (sampleCleared) {
    window.localStorage.setItem(MONTHLY_CLEARED_KEY, 'true');
  } else {
    window.localStorage.removeItem(MONTHLY_CLEARED_KEY);
  }
  window.dispatchEvent(new Event('shn-monthly-storage'));
}

export function writeMaternalLocalState(nextState: MaternalStorageState) {
  writeLocalJson(MATERNAL_STORAGE_KEY, 'shn-maternal-storage', nextState);
}

interface HealthCloudContextValue {
  user: User | null;
  authReady: boolean;
  isVerified: boolean;
  isCloudSynced: boolean;
  syncStatus: 'guest' | 'unverified' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  userProfile: UserProfileData;
  monthlyCheckups: MonthlyVitalEntry[];
  diagnosisHistory: CloudDiagnosisRecord[];
  pregnancyLog: MaternalStorageState;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, fullName: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  saveUserProfile: (next: Partial<UserProfileData>) => Promise<void>;
  saveMonthlyCheckup: (entry: MonthlyVitalEntry) => Promise<void>;
  deleteMonthlyCheckup: (id: string) => Promise<void>;
  clearSampleMonthlyCheckups: () => void;
  restoreSampleMonthlyCheckups: () => void;
  saveDiagnosisRecord: (record: CloudDiagnosisRecord) => Promise<void>;
  deleteDiagnosisRecord: (id: string) => Promise<void>;
  savePregnancyLog: (nextLog: MaternalStorageState) => Promise<void>;
  syncLocalDataToCloud: () => Promise<number>;
  exportAllUserData: (language?: 'bn' | 'en') => void;
  exportAllUserDataPdf: (language?: 'bn' | 'en') => Promise<PdfDownloadResult>;
  deleteAllUserData: () => Promise<void>;
}

const HealthCloudContext = createContext<HealthCloudContextValue | null>(null);

export function FirebaseAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [parentReadyUid, setParentReadyUid] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Cloud snapshots (when signed in & verified)
  const [cloudProfile, setCloudProfile] = useState<UserProfileData | null>(null);
  const [cloudProfileCreatedAt, setCloudProfileCreatedAt] = useState<Timestamp | null>(null);
  const [cloudMonthly, setCloudMonthly] = useState<MonthlyVitalEntry[] | null>(null);
  const [cloudHistory, setCloudHistory] = useState<CloudDiagnosisRecord[] | null>(null);
  const [cloudPregnancy, setCloudPregnancy] = useState<MaternalStorageState | null>(null);

  // LocalStorage snapshots (Guest / Demo fallback)
  const rawLocalProfile = useSyncExternalStore(
    useMemo(() => subscribeLocalEvent('shn-profile-storage'), []),
    () => getLocalSnapshot(PROFILE_STORAGE_KEY, DEFAULT_PROFILE_JSON),
    () => DEFAULT_PROFILE_JSON
  );
  const rawLocalHistory = useSyncExternalStore(
    useMemo(() => subscribeLocalEvent('shn-history-storage'), []),
    () => getLocalSnapshot(HISTORY_STORAGE_KEY, DEFAULT_HISTORY_JSON),
    () => DEFAULT_HISTORY_JSON
  );
  const rawLocalMonthly = useSyncExternalStore(
    useMemo(() => subscribeLocalEvent('shn-monthly-storage'), []),
    getMonthlyLocalSnapshot,
    () => DEFAULT_MONTHLY_JSON
  );
  const rawLocalMaternal = useSyncExternalStore(
    useMemo(() => subscribeLocalEvent('shn-maternal-storage'), []),
    () => getLocalSnapshot(MATERNAL_STORAGE_KEY, DEFAULT_MATERNAL_JSON),
    () => DEFAULT_MATERNAL_JSON
  );

  const localProfile: UserProfileData = useMemo(() => {
    try {
      const p = JSON.parse(rawLocalProfile);
      return { ...DEFAULT_USER_PROFILE, ...p };
    } catch {
      return DEFAULT_USER_PROFILE;
    }
  }, [rawLocalProfile]);

  const localHistory: CloudDiagnosisRecord[] = useMemo(() => {
    try {
      const p = JSON.parse(rawLocalHistory);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }, [rawLocalHistory]);

  const localMonthly: MonthlyVitalEntry[] = useMemo(() => {
    try {
      const p = JSON.parse(rawLocalMonthly);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }, [rawLocalMonthly]);

  const localMaternal: MaternalStorageState = useMemo(() => {
    try {
      const p = JSON.parse(rawLocalMaternal);
      return {
        lmpDate: p.lmpDate || DEFAULT_MATERNAL_STATE.lmpDate,
        kickCount: typeof p.kickCount === 'number' ? p.kickCount : 0,
        kickTimestamps: Array.isArray(p.kickTimestamps) ? p.kickTimestamps : [],
        kickHistory: Array.isArray(p.kickHistory) ? p.kickHistory : [],
        bagChecked: Array.isArray(p.bagChecked) ? p.bagChecked : [],
        ancChecked: Array.isArray(p.ancChecked) ? p.ancChecked : [],
      };
    } catch {
      return DEFAULT_MATERNAL_STATE;
    }
  }, [rawLocalMaternal]);

  const localProfileRef = useRef(localProfile);
  useEffect(() => {
    localProfileRef.current = localProfile;
  }, [localProfile]);

  // 1. Validate Firestore connectivity once on startup
  useEffect(() => {
    void testConnection();
  }, []);

  // 2. Listen to Firebase Auth state & ensure parent /users/{uid} doc exists
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setSyncError(null);

      if (!nextUser || !nextUser.emailVerified) {
        setParentReadyUid(null);
        setCloudProfile(null);
        setCloudProfileCreatedAt(null);
        setCloudMonthly(null);
        setCloudHistory(null);
        setCloudPregnancy(null);
        return;
      }

      const uid = nextUser.uid;
      const userPath = `users/${uid}`;
      setIsSyncing(true);
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          const loaded: UserProfileData = {
            fullName: truncateStr(data.fullName, 120, nextUser.displayName || ''),
            email: truncateStr(data.email, 180, nextUser.email || ''),
            age: clampNum(data.age, 1, 120, 34),
            gender:
              data.gender === 'Female' || data.gender === 'Other' ? data.gender : 'Male',
            bloodGroup: truncateStr(data.bloodGroup, 12, ''),
            emergencyContact: truncateStr(data.emergencyContact, 40, ''),
            preExistingConditions: truncateStr(data.preExistingConditions, 500, ''),
            pregnancyLmpDate: truncateStr(data.pregnancyLmpDate, 20, ''),
            location: truncateStr(data.location, 140, 'Noakhali, Bangladesh'),
          };
          setCloudProfile(loaded);
          if (data.createdAt instanceof Timestamp) {
            setCloudProfileCreatedAt(data.createdAt);
          }
          writeLocalJson(PROFILE_STORAGE_KEY, 'shn-profile-storage', loaded);
        } else {
          const seed = {
            ...localProfileRef.current,
            fullName: localProfileRef.current.fullName || nextUser.displayName || 'Patient',
            email: nextUser.email || localProfileRef.current.email || '',
          };
          const clean = sanitizeUserProfileForFirestore(uid, seed);
          await setDoc(userRef, {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setCloudProfile(seed);
          writeLocalJson(PROFILE_STORAGE_KEY, 'shn-profile-storage', seed);
        }
        setParentReadyUid(uid);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, userPath);
        } catch (wrapped) {
          setSyncError(wrapped instanceof Error ? wrapped.message : 'Sync failed');
        }
      } finally {
        setIsSyncing(false);
      }
    });

    return () => unsub();
  }, []);

  const uid = user?.uid ?? null;
  const isVerified = Boolean(user && user.emailVerified);
  const isCloudSynced = Boolean(authReady && isVerified && uid && parentReadyUid === uid);

  // 3. Attach real-time scoped Firestore listeners ONLY when authReady & verified & parent exists
  useEffect(() => {
    if (!authReady || !isVerified || !uid || parentReadyUid !== uid) return;

    const monthlyPath = `users/${uid}/monthly_checkups`;
    const historyPath = `users/${uid}/diagnosis_history`;
    const pregnancyPath = `users/${uid}/pregnancy_logs`;

    const qMonthly = query(
      collection(db, monthlyPath),
      where('ownerId', '==', uid),
      limit(50)
    );
    const qHistory = query(
      collection(db, historyPath),
      where('ownerId', '==', uid),
      limit(50)
    );
    const qPregnancy = query(
      collection(db, pregnancyPath),
      where('ownerId', '==', uid),
      limit(10)
    );

    const unsubMonthly = onSnapshot(
      qMonthly,
      (snap) => {
        const items: MonthlyVitalEntry[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            monthYear: truncateStr(data.monthYear, 16, new Date().toISOString().slice(0, 7)),
            systolic: clampNum(data.systolic, 0, 350, 120),
            diastolic: clampNum(data.diastolic, 0, 250, 80),
            fastingSugarMmol: clampNum(data.fastingSugarMmol, 0, 60, 5.5),
            weightKg: clampNum(data.weightKg, 0, 500, 70),
            heightCm: clampNum(data.heightCm, 0, 300, 170),
            bmi: clampNum(data.bmi, 0, 120, 24),
            heartRate: clampNum(data.heartRate, 0, 300, 72),
            spo2: clampNum(data.spo2, 0, 100, 98),
            healthScore: clampNum(data.healthScore, 0, 100, 80),
            biomarkers: Array.isArray(data.biomarkers)
              ? (data.biomarkers as LabBiomarker[]).slice(0, 30)
              : [],
            aiSummary: truncateStr(data.aiSummary, 2000, ''),
            aiHighlights: sanitizeStringList(data.aiHighlights, 12),
            aiWarnings: sanitizeStringList(data.aiWarnings, 12),
            aiActions: sanitizeStringList(data.aiActions, 12),
            trendDirection: truncateStr(data.trendDirection, 32, 'STABLE'),
            isSample: false,
            createdAt: truncateStr(data.clientCreatedAt, 40, new Date().toISOString()),
          };
        });
        items.sort((a, b) => a.monthYear.localeCompare(b.monthYear));
        setCloudMonthly(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, monthlyPath);
        } catch (wrapped) {
          setSyncError(wrapped instanceof Error ? wrapped.message : 'Monthly sync error');
        }
      }
    );

    const unsubHistory = onSnapshot(
      qHistory,
      (snap) => {
        const items: CloudDiagnosisRecord[] = snap.docs.map((d) => {
          const data = d.data();
          const st =
            data.sourceType === 'department' || data.sourceType === 'maternal'
              ? data.sourceType
              : 'anatomical';
          return {
            id: d.id,
            sourceType: st,
            title: truncateStr(data.title, 240, 'Clinical Checkup'),
            subtitle: truncateStr(data.subtitle, 240, ''),
            triageTier: truncateStr(data.triageTier, 40, 'SELF_CARE'),
            triageTitle: truncateStr(data.triageTitle, 180, ''),
            score: clampNum(data.score, 0, 100, 80),
            symptomsSummary: truncateStr(data.symptomsSummary, 1000, ''),
            icd11Codes: sanitizeStringList(data.icd11Codes, 10, 40),
            recommendedSpecialist: truncateStr(data.recommendedSpecialist, 160, ''),
            clinicalSummary: truncateStr(data.clinicalSummary, 2500, ''),
            recommendedTests: sanitizeStringList(data.recommendedTests, 15, 160),
            createdAtLabel: truncateStr(data.createdAtLabel, 60, ''),
          };
        });
        items.sort((a, b) => b.id.localeCompare(a.id));
        setCloudHistory(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, historyPath);
        } catch (wrapped) {
          setSyncError(wrapped instanceof Error ? wrapped.message : 'History sync error');
        }
      }
    );

    const unsubPregnancy = onSnapshot(
      qPregnancy,
      (snap) => {
        const currentDoc = snap.docs.find((d) => d.id === 'current') || snap.docs[0];
        if (!currentDoc) {
          setCloudPregnancy(null);
          return;
        }
        const data = currentDoc.data();
        const nextPreg: MaternalStorageState = {
          lmpDate: truncateStr(data.lmpDate, 20, DEFAULT_MATERNAL_STATE.lmpDate),
          kickCount: clampNum(data.kickCount, 0, 500, 0),
          kickTimestamps: sanitizeStringList(data.kickTimestamps, 50, 40),
          kickHistory: Array.isArray(data.kickHistory)
            ? (data.kickHistory as KickSessionEntry[]).slice(0, 50)
            : [],
          bagChecked: sanitizeStringList(data.bagChecked, 30, 40),
          ancChecked: sanitizeStringList(data.ancChecked, 20, 40),
        };
        setCloudPregnancy(nextPreg);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, pregnancyPath);
        } catch (wrapped) {
          setSyncError(wrapped instanceof Error ? wrapped.message : 'Pregnancy sync error');
        }
      }
    );

    return () => {
      unsubMonthly();
      unsubHistory();
      unsubPregnancy();
    };
  }, [authReady, isVerified, uid, parentReadyUid]);

  // Auth methods
  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string, fullName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (fullName.trim()) {
      await updateProfile(cred.user, { displayName: fullName.trim().slice(0, 120) });
    }
    await sendEmailVerification(cred.user);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setUser(refreshed);
    return Boolean(refreshed?.emailVerified);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  // Effective active state (Cloud when synced & non-null, otherwise localStorage)
  const activeProfile: UserProfileData = useMemo(() => {
    if (isCloudSynced && cloudProfile) return cloudProfile;
    return localProfile;
  }, [isCloudSynced, cloudProfile, localProfile]);

  const activeMonthlyCheckups: MonthlyVitalEntry[] = useMemo(() => {
    if (isCloudSynced && cloudMonthly !== null) {
      return cloudMonthly.length > 0 ? cloudMonthly : localMonthly;
    }
    return localMonthly;
  }, [isCloudSynced, cloudMonthly, localMonthly]);

  const activeHistory: CloudDiagnosisRecord[] = useMemo(() => {
    if (isCloudSynced && cloudHistory !== null) {
      return cloudHistory;
    }
    return localHistory;
  }, [isCloudSynced, cloudHistory, localHistory]);

  const activePregnancyLog: MaternalStorageState = useMemo(() => {
    if (isCloudSynced && cloudPregnancy) return cloudPregnancy;
    return localMaternal;
  }, [isCloudSynced, cloudPregnancy, localMaternal]);

  // Save User Profile
  const saveUserProfile = useCallback(
    async (partial: Partial<UserProfileData>) => {
      const merged: UserProfileData = {
        ...activeProfile,
        ...partial,
      };
      writeLocalJson(PROFILE_STORAGE_KEY, 'shn-profile-storage', merged);
      if (partial.pregnancyLmpDate && partial.pregnancyLmpDate.trim()) {
        writeMaternalLocalState({
          ...activePregnancyLog,
          lmpDate: partial.pregnancyLmpDate.trim(),
        });
      }

      if (!isCloudSynced || !uid) return;
      const userPath = `users/${uid}`;
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        const clean = sanitizeUserProfileForFirestore(
          uid,
          merged,
          snap.exists() && snap.data().createdAt instanceof Timestamp
            ? snap.data().createdAt
            : cloudProfileCreatedAt || undefined
        );
        if (snap.exists()) {
          await updateDoc(userRef, {
            fullName: clean.fullName,
            email: clean.email,
            age: clean.age,
            gender: clean.gender,
            bloodGroup: clean.bloodGroup,
            emergencyContact: clean.emergencyContact,
            preExistingConditions: clean.preExistingConditions,
            pregnancyLmpDate: clean.pregnancyLmpDate,
            location: clean.location,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(userRef, {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setCloudProfile(merged);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }
    },
    [activeProfile, activePregnancyLog, isCloudSynced, uid, cloudProfileCreatedAt]
  );

  // Save Monthly Checkup
  const saveMonthlyCheckup = useCallback(
    async (entry: MonthlyVitalEntry) => {
      const cleanEntry: MonthlyVitalEntry = { ...entry, isSample: false };
      const realExisting = localMonthly.filter((r) => !r.isSample && r.monthYear !== cleanEntry.monthYear);
      const updatedLocal = [...realExisting, cleanEntry].sort((a, b) =>
        a.monthYear.localeCompare(b.monthYear)
      );
      writeMonthlyLocalRecords(updatedLocal, false);

      if (!isCloudSynced || !uid) return;
      const docId = sanitizeDocId(cleanEntry.id || `m_${cleanEntry.monthYear}`);
      const docPath = `users/${uid}/monthly_checkups/${docId}`;
      const validMonth = /^[0-9]{4}-[0-9]{2}$/.test(cleanEntry.monthYear)
        ? cleanEntry.monthYear
        : new Date().toISOString().slice(0, 7);

      const cleanBiomarkers = (cleanEntry.biomarkers || []).slice(0, 30).map((b) => ({
        name: truncateStr(b.name, 100, 'Biomarker'),
        loinc_code: truncateStr(b.loinc_code, 32, ''),
        value: truncateStr(String(b.value ?? ''), 40, ''),
        unit: truncateStr(b.unit, 32, ''),
        reference_range: truncateStr(b.reference_range, 60, ''),
        status: truncateStr(b.status, 24, 'NORMAL'),
      }));

      try {
        const ref = doc(db, 'users', uid, 'monthly_checkups', docId);
        const snap = await getDoc(ref);
        const payloadFields = {
          ownerId: uid,
          monthYear: validMonth,
          systolic: clampNum(cleanEntry.systolic, 0, 350, 120),
          diastolic: clampNum(cleanEntry.diastolic, 0, 250, 80),
          fastingSugarMmol: clampNum(cleanEntry.fastingSugarMmol, 0, 60, 5.5),
          weightKg: clampNum(cleanEntry.weightKg, 0, 500, 70),
          heightCm: clampNum(cleanEntry.heightCm, 0, 300, 170),
          bmi: clampNum(cleanEntry.bmi, 0, 120, 24),
          heartRate: clampNum(cleanEntry.heartRate, 0, 300, 72),
          spo2: clampNum(cleanEntry.spo2, 0, 100, 98),
          healthScore: clampNum(cleanEntry.healthScore, 0, 100, 80),
          biomarkers: cleanBiomarkers,
          aiSummary: truncateStr(cleanEntry.aiSummary, 2000, ''),
          aiHighlights: sanitizeStringList(cleanEntry.aiHighlights, 12, 200),
          aiWarnings: sanitizeStringList(cleanEntry.aiWarnings, 12, 200),
          aiActions: sanitizeStringList(cleanEntry.aiActions, 12, 200),
          trendDirection: truncateStr(cleanEntry.trendDirection, 32, 'STABLE'),
          clientCreatedAt: truncateStr(cleanEntry.createdAt, 40, new Date().toISOString()),
        };

        if (snap.exists()) {
          await updateDoc(ref, {
            monthYear: payloadFields.monthYear,
            systolic: payloadFields.systolic,
            diastolic: payloadFields.diastolic,
            fastingSugarMmol: payloadFields.fastingSugarMmol,
            weightKg: payloadFields.weightKg,
            heightCm: payloadFields.heightCm,
            bmi: payloadFields.bmi,
            heartRate: payloadFields.heartRate,
            spo2: payloadFields.spo2,
            healthScore: payloadFields.healthScore,
            biomarkers: payloadFields.biomarkers,
            aiSummary: payloadFields.aiSummary,
            aiHighlights: payloadFields.aiHighlights,
            aiWarnings: payloadFields.aiWarnings,
            aiActions: payloadFields.aiActions,
            trendDirection: payloadFields.trendDirection,
            clientCreatedAt: payloadFields.clientCreatedAt,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...payloadFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    },
    [localMonthly, isCloudSynced, uid]
  );

  // Delete Monthly Checkup
  const deleteMonthlyCheckup = useCallback(
    async (id: string) => {
      const next = localMonthly.filter((r) => r.id !== id);
      writeMonthlyLocalRecords(next, next.length === 0);

      if (!isCloudSynced || !uid) return;
      const docId = sanitizeDocId(id);
      const docPath = `users/${uid}/monthly_checkups/${docId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'monthly_checkups', docId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      }
    },
    [localMonthly, isCloudSynced, uid]
  );

  const clearSampleMonthlyCheckups = useCallback(() => {
    const realOnly = localMonthly.filter((r) => !r.isSample);
    writeMonthlyLocalRecords(realOnly, true);
  }, [localMonthly]);

  const restoreSampleMonthlyCheckups = useCallback(() => {
    writeMonthlyLocalRecords(DEFAULT_SAMPLE_MONTHLY_RECORDS, false);
  }, []);

  // Save Diagnosis Record
  const saveDiagnosisRecord = useCallback(
    async (record: CloudDiagnosisRecord) => {
      const docId = sanitizeDocId(record.id || `diag_${Date.now()}`);
      const normalized: CloudDiagnosisRecord = { ...record, id: docId };
      const updatedLocal = [normalized, ...localHistory.filter((h) => h.id !== docId)].slice(0, 50);
      writeLocalJson(HISTORY_STORAGE_KEY, 'shn-history-storage', updatedLocal);

      if (!isCloudSynced || !uid) return;
      const docPath = `users/${uid}/diagnosis_history/${docId}`;
      try {
        const ref = doc(db, 'users', uid, 'diagnosis_history', docId);
        await setDoc(ref, {
          ownerId: uid,
          sourceType:
            normalized.sourceType === 'department' || normalized.sourceType === 'maternal'
              ? normalized.sourceType
              : 'anatomical',
          title: truncateStr(normalized.title, 240, 'Clinical Assessment'),
          subtitle: truncateStr(normalized.subtitle, 240, ''),
          triageTier: truncateStr(normalized.triageTier, 40, 'SELF_CARE'),
          triageTitle: truncateStr(normalized.triageTitle, 180, ''),
          score: clampNum(normalized.score, 0, 100, 80),
          symptomsSummary: truncateStr(normalized.symptomsSummary, 1000, ''),
          icd11Codes: sanitizeStringList(normalized.icd11Codes, 10, 40),
          recommendedSpecialist: truncateStr(normalized.recommendedSpecialist, 160, ''),
          clinicalSummary: truncateStr(normalized.clinicalSummary, 2500, ''),
          recommendedTests: sanitizeStringList(normalized.recommendedTests, 15, 160),
          createdAtLabel: truncateStr(normalized.createdAtLabel, 60, new Date().toLocaleDateString()),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    },
    [localHistory, isCloudSynced, uid]
  );

  // Delete Diagnosis Record
  const deleteDiagnosisRecord = useCallback(
    async (id: string) => {
      const updatedLocal = localHistory.filter((h) => h.id !== id);
      writeLocalJson(HISTORY_STORAGE_KEY, 'shn-history-storage', updatedLocal);

      if (!isCloudSynced || !uid) return;
      const docId = sanitizeDocId(id);
      const docPath = `users/${uid}/diagnosis_history/${docId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'diagnosis_history', docId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      }
    },
    [localHistory, isCloudSynced, uid]
  );

  // Save Pregnancy Log
  const savePregnancyLog = useCallback(
    async (nextLog: MaternalStorageState) => {
      writeMaternalLocalState(nextLog);

      if (!isCloudSynced || !uid) return;
      const docPath = `users/${uid}/pregnancy_logs/current`;
      try {
        const ref = doc(db, 'users', uid, 'pregnancy_logs', 'current');
        const snap = await getDoc(ref);
        const fields = {
          ownerId: uid,
          lmpDate: truncateStr(nextLog.lmpDate, 20, DEFAULT_MATERNAL_STATE.lmpDate),
          kickCount: clampNum(nextLog.kickCount, 0, 500, 0),
          kickTimestamps: sanitizeStringList(nextLog.kickTimestamps, 50, 40),
          kickHistory: (nextLog.kickHistory || []).slice(0, 50).map((k) => ({
            id: truncateStr(k.id, 60, ''),
            dateLabel: truncateStr(k.dateLabel, 60, ''),
            count: clampNum(k.count, 0, 500, 0),
            durationNote: truncateStr(k.durationNote, 120, ''),
          })),
          bagChecked: sanitizeStringList(nextLog.bagChecked, 30, 40),
          ancChecked: sanitizeStringList(nextLog.ancChecked, 20, 40),
        };
        if (snap.exists()) {
          await updateDoc(ref, {
            lmpDate: fields.lmpDate,
            kickCount: fields.kickCount,
            kickTimestamps: fields.kickTimestamps,
            kickHistory: fields.kickHistory,
            bagChecked: fields.bagChecked,
            ancChecked: fields.ancChecked,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
    },
    [isCloudSynced, uid]
  );

  // Explicit user-triggered upload of Guest/Local data into Cloud Firestore
  const syncLocalDataToCloud = useCallback(async (): Promise<number> => {
    if (!isCloudSynced || !uid) return 0;
    let syncedCount = 0;

    // Upload non-sample local monthly checkups
    const nonSampleMonthly = localMonthly.filter((m) => !m.isSample);
    for (const item of nonSampleMonthly) {
      await saveMonthlyCheckup(item);
      syncedCount++;
    }

    // Upload local diagnosis history
    for (const diag of localHistory.slice(0, 20)) {
      await saveDiagnosisRecord(diag);
      syncedCount++;
    }

    // Upload local pregnancy log if customized
    if (
      localMaternal.kickCount > 0 ||
      localMaternal.kickHistory.length > 0 ||
      localMaternal.bagChecked.length > 0 ||
      localMaternal.ancChecked.length > 0
    ) {
      await savePregnancyLog(localMaternal);
      syncedCount++;
    }

    return syncedCount;
  }, [
    isCloudSynced,
    uid,
    localMonthly,
    localHistory,
    localMaternal,
    saveMonthlyCheckup,
    saveDiagnosisRecord,
    savePregnancyLog,
  ]);

  // GDPR / HIPAA Structured Data Export (CSV Download with System Title)
  const exportAllUserData = useCallback(
    (language: 'bn' | 'en' = 'bn') => {
      void (async () => {
        const {
          buildStructuredCsvExport,
          buildStructuredExportPayload,
          triggerSafeBlobDownload,
          unifyDiagnosisRows,
        } = await import('../lib/reportGenerator');
        const hasRealMonthly = activeMonthlyCheckups.some((m) => !m.isSample);
        const payload = buildStructuredExportPayload({
          isCloudSynced,
          uid,
          userProfile: activeProfile,
          age: activeProfile.age || 34,
          gender: activeProfile.gender || 'Male',
          location: activeProfile.location || 'Noakhali, Bangladesh',
          records: activeMonthlyCheckups,
          diagnosisRows: unifyDiagnosisRows(activeHistory, []),
          pregnancyLog: activePregnancyLog,
          includeSampleRecords: !hasRealMonthly,
        });
        const csv = buildStructuredCsvExport(payload, language);
        triggerSafeBlobDownload(
          csv,
          `ai-health-assistant-data-${new Date().toISOString().slice(0, 10)}.csv`,
          'text/csv;charset=utf-8'
        );
      })();
    },
    [isCloudSynced, uid, activeProfile, activeMonthlyCheckups, activeHistory, activePregnancyLog]
  );

  // GDPR / HIPAA Structured Data Export (Direct A4 PDF Download with System Title)
  const exportAllUserDataPdf = useCallback(
    async (language: 'bn' | 'en' = 'bn'): Promise<PdfDownloadResult> => {
      const [{ buildDoctorReportHtml, generateReportId, unifyDiagnosisRows }, { downloadHtmlReportAsPdf }] =
        await Promise.all([
          import('../lib/reportGenerator'),
          import('../lib/pdfExport'),
        ]);
      const hasRealMonthly = activeMonthlyCheckups.some((m) => !m.isSample);
      const filteredRecords = (
        hasRealMonthly
          ? activeMonthlyCheckups.filter((m) => !m.isSample)
          : activeMonthlyCheckups
      )
        .slice()
        .sort((a, b) => a.monthYear.localeCompare(b.monthYear));
      const html = buildDoctorReportHtml({
        reportId: generateReportId(),
        language,
        isCloudSynced,
        userProfile: activeProfile,
        age: activeProfile.age || 34,
        gender: activeProfile.gender || 'Male',
        location: activeProfile.location || 'Noakhali, Bangladesh',
        records: filteredRecords,
        diagnosisRows: unifyDiagnosisRows(activeHistory, []),
        pregnancyLog: activePregnancyLog,
      });
      return downloadHtmlReportAsPdf(
        html,
        `ai-health-assistant-data-${new Date().toISOString().slice(0, 10)}.pdf`
      );
    },
    [isCloudSynced, activeProfile, activeMonthlyCheckups, activeHistory, activePregnancyLog]
  );

  // GDPR / HIPAA Right to Erasure (Delete All User Data)
  const deleteAllUserData = useCallback(async () => {
    if (isCloudSynced && uid) {
      try {
        const subcollections = ['monthly_checkups', 'diagnosis_history', 'pregnancy_logs'] as const;
        for (const sub of subcollections) {
          const path = `users/${uid}/${sub}`;
          const snap = await getDocs(
            query(collection(db, path), where('ownerId', '==', uid), limit(50))
          );
          for (const d of snap.docs) {
            await deleteDoc(d.ref);
          }
        }
        await deleteDoc(doc(db, 'users', uid));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
      }
    }

    // Clear all localStorage keys cleanly
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
      window.localStorage.setItem(MONTHLY_STORAGE_KEY, '[]');
      window.localStorage.setItem(MONTHLY_CLEARED_KEY, 'true');
      window.localStorage.removeItem(MATERNAL_STORAGE_KEY);
      window.dispatchEvent(new Event('shn-profile-storage'));
      window.dispatchEvent(new Event('shn-history-storage'));
      window.dispatchEvent(new Event('shn-monthly-storage'));
      window.dispatchEvent(new Event('shn-maternal-storage'));
    }
    setCloudProfile(null);
    setCloudMonthly([]);
    setCloudHistory([]);
    setCloudPregnancy(null);
  }, [isCloudSynced, uid]);

  const syncStatus: HealthCloudContextValue['syncStatus'] = useMemo(() => {
    if (syncError) return 'error';
    if (!user) return 'guest';
    if (!user.emailVerified) return 'unverified';
    if (isSyncing || parentReadyUid !== user.uid) return 'syncing';
    return 'synced';
  }, [syncError, user, isSyncing, parentReadyUid]);

  const value: HealthCloudContextValue = {
    user,
    authReady,
    isVerified,
    isCloudSynced,
    syncStatus,
    syncError,
    userProfile: activeProfile,
    monthlyCheckups: activeMonthlyCheckups,
    diagnosisHistory: activeHistory,
    pregnancyLog: activePregnancyLog,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    refreshAuthUser,
    signOutUser,
    saveUserProfile,
    saveMonthlyCheckup,
    deleteMonthlyCheckup,
    clearSampleMonthlyCheckups,
    restoreSampleMonthlyCheckups,
    saveDiagnosisRecord,
    deleteDiagnosisRecord,
    savePregnancyLog,
    syncLocalDataToCloud,
    exportAllUserData,
    exportAllUserDataPdf,
    deleteAllUserData,
  };

  return (
    <HealthCloudContext.Provider value={value}>{children}</HealthCloudContext.Provider>
  );
}

export function useHealthCloud(): HealthCloudContextValue {
  const ctx = useContext(HealthCloudContext);
  if (!ctx) {
    throw new Error('useHealthCloud must be used within FirebaseAuthProvider');
  }
  return ctx;
}
