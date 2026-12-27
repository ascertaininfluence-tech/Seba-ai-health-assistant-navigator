'use client';

import React, { useState } from 'react';
import {
  X,
  User,
  Mail,
  Lock,
  LogIn,
  LogOut,
  Cloud,
  CloudOff,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  Download,
  Trash2,
  UploadCloud,
  Droplets,
  Phone,
  HeartPulse,
  Calendar,
  Loader2
} from 'lucide-react';
import { useHealthCloud } from './FirebaseAuthProvider';
import { firebaseConfig } from '../lib/firebase';

interface AccountAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'bn' | 'en';
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function AccountAuthModal({ isOpen, onClose, language }: AccountAuthModalProps) {
  const {
    user,
    isVerified,
    isCloudSynced,
    syncStatus,
    syncError,
    userProfile,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    refreshAuthUser,
    signOutUser,
    saveUserProfile,
    syncLocalDataToCloud,
    exportAllUserData,
    exportAllUserDataPdf,
    deleteAllUserData,
  } = useHealthCloud();

  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [signupNameInput, setSignupNameInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);

  // Local editable profile form initialized from userProfile when modal opens
  const [fullName, setFullName] = useState(userProfile.fullName);
  const [ageVal, setAgeVal] = useState(String(userProfile.age || 34));
  const [genderVal, setGenderVal] = useState<'Male' | 'Female' | 'Other'>(userProfile.gender);
  const [bloodGroup, setBloodGroup] = useState(userProfile.bloodGroup);
  const [emergencyContact, setEmergencyContact] = useState(userProfile.emergencyContact);
  const [preExistingConditions, setPreExistingConditions] = useState(userProfile.preExistingConditions);
  const [pregnancyLmpDate, setPregnancyLmpDate] = useState(userProfile.pregnancyLmpDate);
  const [locationVal, setLocationVal] = useState(userProfile.location);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const [syncingGuest, setSyncingGuest] = useState(false);
  const [confirmDeleteStep, setConfirmDeleteStep] = useState(false);
  const [deletingData, setDeletingData] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportStatusMsg, setExportStatusMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const formatFirebaseAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);

    if (code === 'auth/operation-not-allowed') {
      return language === 'bn'
        ? `Firebase কনসোলে (Project: ${firebaseConfig.projectId}) Email/Password সাইন-ইন চালু করা নেই। Authentication > Sign-in method থেকে Email/Password Enable করুন অথবা নিচের Google Sign-In / Guest Mode ব্যবহার করুন।`
        : `Email/Password sign-in is not yet enabled in Firebase Console (Project: ${firebaseConfig.projectId} > Authentication > Sign-in method). Please enable it there or use Google Sign-In / Guest Mode below.`;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return language === 'bn' ? 'গুগল সাইন-ইন পপআপ বন্ধ করা হয়েছে।' : 'Google sign-in popup was closed.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return language === 'bn' ? 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।' : 'Invalid email or password.';
    }
    if (code === 'auth/email-already-in-use') {
      return language === 'bn' ? 'এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে সাইন-ইন করুন।' : 'An account with this email already exists. Please sign in.';
    }
    if (code === 'auth/weak-password') {
      return language === 'bn' ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.';
    }
    return msg;
  };

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthFeedback(null);
    try {
      await signInWithGoogle();
      setAuthFeedback({
        type: 'success',
        text: language === 'bn' ? 'গুগল অ্যাকাউন্টের সাথে সফলভাবে যুক্ত হয়েছে!' : 'Signed in with Google and cloud sync active!',
      });
    } catch (err) {
      setAuthFeedback({ type: 'error', text: formatFirebaseAuthError(err) });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput) return;
    setAuthLoading(true);
    setAuthFeedback(null);
    try {
      if (authTab === 'signin') {
        await signInWithEmail(emailInput, passwordInput);
        setAuthFeedback({
          type: 'success',
          text: language === 'bn' ? 'লগইন সম্পন্ন হয়েছে।' : 'Signed in successfully.',
        });
      } else {
        await signUpWithEmail(emailInput, passwordInput, signupNameInput);
        setAuthFeedback({
          type: 'info',
          text:
            language === 'bn'
              ? 'অ্যাকাউন্ট তৈরি হয়েছে! আপনার ইমেইলে ভেরিফিকেশন লিংক পাঠানো হয়েছে — ক্লাউড সিঙ্ক চালু করতে ইমেইলটি ভেরিফাই করুন।'
              : 'Account created! A verification link was sent to your email — please verify to enable cloud sync.',
        });
      }
    } catch (err) {
      setAuthFeedback({ type: 'error', text: formatFirebaseAuthError(err) });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSavedMsg(null);
    try {
      await saveUserProfile({
        fullName: fullName.trim(),
        email: user?.email || userProfile.email,
        age: Math.min(120, Math.max(1, parseInt(ageVal, 10) || 34)),
        gender: genderVal,
        bloodGroup,
        emergencyContact: emergencyContact.trim(),
        preExistingConditions: preExistingConditions.trim(),
        pregnancyLmpDate: pregnancyLmpDate.trim(),
        location: locationVal.trim() || 'Noakhali, Bangladesh',
      });
      setProfileSavedMsg(
        isCloudSynced
          ? language === 'bn'
            ? 'প্রোফাইল ফায়ারবেস ক্লাউডে সেভ ও সিঙ্ক হয়েছে।'
            : 'Profile saved and synced to Cloud Firestore.'
          : language === 'bn'
            ? 'প্রোফাইল লোকাল গেস্ট স্টোরেজে সেভ হয়েছে।'
            : 'Profile saved locally in Guest/Demo mode.'
      );
    } catch (err) {
      setAuthFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSyncGuestToCloud = async () => {
    setSyncingGuest(true);
    setAuthFeedback(null);
    try {
      const count = await syncLocalDataToCloud();
      setAuthFeedback({
        type: 'success',
        text:
          language === 'bn'
            ? `${count}টি লোকাল হেলথ রেকর্ড ক্লাউডে সিঙ্ক করা হয়েছে।`
            : `Synced ${count} local health record(s) to Cloud Firestore.`,
      });
    } catch (err) {
      setAuthFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Cloud upload failed.',
      });
    } finally {
      setSyncingGuest(false);
    }
  };

  const handleDeleteAll = async () => {
    setDeletingData(true);
    try {
      await deleteAllUserData();
      setConfirmDeleteStep(false);
      setFullName('');
      setBloodGroup('');
      setEmergencyContact('');
      setPreExistingConditions('');
      setPregnancyLmpDate('');
      setAuthFeedback({
        type: 'info',
        text:
          language === 'bn'
            ? 'আপনার সকল সংরক্ষিত স্বাস্থ্য তথ্য ও প্রোফাইল মুছে ফেলা হয়েছে।'
            : 'All your stored health records and profile data have been permanently deleted.',
      });
    } catch (err) {
      setAuthFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not delete data.',
      });
    } finally {
      setDeletingData(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-teal-100">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-200 px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                {language === 'bn' ? 'অ্যাকাউন্ট, লগইন ও ক্লাউড সিঙ্ক' : 'Account, Login & Cloud Sync'}
              </h2>
              <div className="flex items-center gap-1.5 text-[11px]">
                {syncStatus === 'synced' ? (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <Cloud className="w-3 h-3" />
                    {language === 'bn' ? 'ক্লাউড সিঙ্ক সক্রিয় (Firestore)' : 'Cloud Sync Active (Firestore)'}
                  </span>
                ) : syncStatus === 'unverified' ? (
                  <span className="text-amber-700 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {language === 'bn' ? 'ইমেইল ভেরিফিকেশন বাকি' : 'Email Verification Pending'}
                  </span>
                ) : (
                  <span className="text-slate-500 font-medium flex items-center gap-1">
                    <CloudOff className="w-3 h-3" />
                    {language === 'bn' ? 'গেস্ট / ডেমো মোড (লোকাল সেভ)' : 'Guest / Demo Mode (Local Storage)'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Feedback Banner */}
          {(authFeedback || syncError) && (
            <div
              className={`p-3 rounded-xl text-xs border flex items-start gap-2 ${
                authFeedback?.type === 'error' || syncError
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : authFeedback?.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-sky-50 border-sky-200 text-sky-900'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{authFeedback?.text || syncError}</span>
            </div>
          )}

          {/* Section 1: Authentication / Account Status */}
          {!user ? (
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  {language === 'bn' ? 'ক্লাউড অ্যাকাউন্টে যুক্ত হোন' : 'Sign In for Multi-Device Cloud Sync'}
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-[11px] font-semibold text-teal-700 hover:underline"
                >
                  {language === 'bn' ? 'গেস্ট হিসেবে চালিয়ে যান →' : 'Continue as Guest →'}
                </button>
              </div>

              {/* Google Sign-In */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={authLoading}
                className="w-full py-2.5 px-4 bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 rounded-xl text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 text-teal-600" />
                <span>
                  {language === 'bn'
                    ? 'Google দিয়ে দ্রুত সাইন-ইন করুন'
                    : 'Continue with Google Sign-In'}
                </span>
              </button>

              <div className="flex items-center gap-2 text-[10px] text-slate-400 uppercase font-semibold">
                <div className="h-px flex-1 bg-slate-200" />
                <span>{language === 'bn' ? 'অথবা ইমেইল ও পাসওয়ার্ড' : 'OR EMAIL & PASSWORD'}</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              {/* Email / Password Tabs */}
              <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 p-1 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAuthTab('signin')}
                  className={`py-1.5 rounded-lg transition-colors ${
                    authTab === 'signin' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {language === 'bn' ? 'লগইন (Sign In)' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('signup')}
                  className={`py-1.5 rounded-lg transition-colors ${
                    authTab === 'signup' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {language === 'bn' ? 'নতুন অ্যাকাউন্ট (Sign Up)' : 'Create Account'}
                </button>
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-2.5">
                {authTab === 'signup' && (
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={signupNameInput}
                      onChange={(e) => setSignupNameInput(e.target.value)}
                      placeholder={language === 'bn' ? 'আপনার পূর্ণ নাম' : 'Full Name'}
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                )}

                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder={language === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder={language === 'bn' ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'Password (min 6 chars)'}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {authLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {authTab === 'signin'
                      ? language === 'bn'
                        ? 'ইমেইল দিয়ে লগইন করুন'
                        : 'Sign In with Email'
                      : language === 'bn'
                        ? 'নতুন অ্যাকাউন্ট তৈরি করুন'
                        : 'Create Cloud Account'}
                  </span>
                </button>
              </form>
            </div>
          ) : (
            <div className="bg-teal-50/80 rounded-2xl p-4 border border-teal-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {user.displayName || userProfile.fullName || 'Patient Account'}
                  </p>
                  <p className="text-[11px] text-teal-800 font-mono truncate">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={signOutUser}
                  className="px-3 py-1.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'লগআউট' : 'Sign Out'}</span>
                </button>
              </div>

              {!isVerified ? (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs text-amber-900">
                  <p className="font-semibold">
                    {language === 'bn'
                      ? 'ক্লাউড সিঙ্ক চালু করতে আপনার ইমেইল ভেরিফাই করুন। ইনবক্স/স্প্যাম ফোল্ডার চেক করুন।'
                      : 'Please verify your email address to activate Cloud Firestore sync.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await resendVerificationEmail();
                        setAuthFeedback({
                          type: 'info',
                          text: language === 'bn' ? 'ভেরিফিকেশন ইমেইল পুনরায় পাঠানো হয়েছে।' : 'Verification email resent.',
                        });
                      }}
                      className="px-2.5 py-1 bg-white border border-amber-300 rounded-lg text-[11px] font-semibold"
                    >
                      {language === 'bn' ? 'লিংক পুনরায় পাঠান' : 'Resend Link'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const verifiedNow = await refreshAuthUser();
                        if (verifiedNow) {
                          setAuthFeedback({
                            type: 'success',
                            text: language === 'bn' ? 'ইমেইল ভেরিফাই সম্পন্ন! ক্লাউড সিঙ্ক চালু হয়েছে।' : 'Email verified! Cloud sync active.',
                          });
                        } else {
                          setAuthFeedback({
                            type: 'info',
                            text: language === 'bn' ? 'এখনও ভেরিফাই সম্পন্ন হয়নি।' : 'Email still pending verification.',
                          });
                        }
                      }}
                      className="px-2.5 py-1 bg-amber-600 text-white rounded-lg text-[11px] font-semibold"
                    >
                      {language === 'bn' ? 'ভেরিফাই চেক করুন' : 'Check Verification'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {language === 'bn' ? 'সব ডিভাইসে ডেটা সিঙ্ক হচ্ছে' : 'Real-time sync enabled across devices'}
                  </span>
                  <button
                    type="button"
                    onClick={handleSyncGuestToCloud}
                    disabled={syncingGuest}
                    className="px-2.5 py-1 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-[11px] font-semibold flex items-center gap-1 disabled:opacity-60"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>
                      {syncingGuest
                        ? language === 'bn'
                          ? 'সিঙ্ক হচ্ছে...'
                          : 'Syncing...'
                        : language === 'bn'
                          ? 'লোকাল ডেটা ক্লাউডে তুলুন'
                          : 'Upload Local Guest Data'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Section 2: Permanent Health Profile Form */}
          <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl p-4 border border-teal-100 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <User className="w-4 h-4 text-teal-600" />
              <span>
                {language === 'bn' ? 'স্থায়ী স্বাস্থ্য প্রোফাইল (Permanent Profile)' : 'Permanent Health Profile'}
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  {language === 'bn' ? 'পূর্ণ নাম (Full Name)' : 'Full Name'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={language === 'bn' ? 'যেমন: ফারহানা রহমান' : 'e.g., Farhana Rahman'}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    {language === 'bn' ? 'বয়স (Age)' : 'Age'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={ageVal}
                    onChange={(e) => setAgeVal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    {language === 'bn' ? 'লিঙ্গ (Gender)' : 'Gender'}
                  </label>
                  <select
                    value={genderVal}
                    onChange={(e) => setGenderVal(e.target.value as 'Male' | 'Female' | 'Other')}
                    className="w-full px-2 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="Male">{language === 'bn' ? 'পুরুষ' : 'Male'}</option>
                    <option value="Female">{language === 'bn' ? 'মহিলা' : 'Female'}</option>
                    <option value="Other">{language === 'bn' ? 'অন্যান্য' : 'Other'}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1 flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5 text-rose-500" />
                  <span>{language === 'bn' ? 'রক্তের গ্রুপ (Blood Group)' : 'Blood Group'}</span>
                </label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="">{language === 'bn' ? 'নির্বাচন করুন' : 'Select Blood Group'}</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-teal-600" />
                  <span>{language === 'bn' ? 'জরুরি যোগাযোগ নম্বর' : 'Emergency Contact'}</span>
                </label>
                <input
                  type="tel"
                  maxLength={40}
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-rose-500" />
                  <span>
                    {language === 'bn' ? 'প্রেগন্যান্সি LMP তারিখ (ঐচ্ছিক)' : 'Pregnancy LMP Date (Optional)'}
                  </span>
                </label>
                <input
                  type="date"
                  value={pregnancyLmpDate}
                  onChange={(e) => setPregnancyLmpDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  {language === 'bn' ? 'শহর / লোকেশন' : 'City / Location'}
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={locationVal}
                  onChange={(e) => setLocationVal(e.target.value)}
                  placeholder="Noakhali, Bangladesh"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <HeartPulse className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  {language === 'bn'
                    ? 'পূর্ববর্তী দীর্ঘমেয়াদী রোগ (যেমন: ডায়াবেটিস, উচ্চ রক্তচাপ)'
                    : 'Pre-existing Conditions (e.g., Diabetes, Hypertension)'}
                </span>
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={preExistingConditions}
                onChange={(e) => setPreExistingConditions(e.target.value)}
                placeholder={
                  language === 'bn'
                    ? 'যেমন: ডায়াবেটিস, উচ্চ রক্তচাপ, অ্যাজমা বা এলার্জি...'
                    : 'e.g., Type 2 Diabetes, Hypertension, Asthma...'
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {profileSavedMsg && (
              <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{profileSavedMsg}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              {savingProfile && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {language === 'bn' ? 'প্রোফাইল সেভ ও সিঙ্ক করুন' : 'Save & Sync Health Profile'}
              </span>
            </button>
          </form>

          {/* Section 3: Data Privacy Controls (Export / Delete) */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-800">
              {language === 'bn'
                ? 'তথ্যের গোপনীয়তা ও নিয়ন্ত্রণ (HIPAA/GDPR Privacy)'
                : 'Data Privacy & Control (HIPAA/GDPR)'}
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  exportAllUserData(language);
                  setExportStatusMsg(
                    language === 'bn'
                      ? 'AI HEALTH ASSISTANT শিরোনামসহ CSV ফাইল ডাউনলোড শুরু হয়েছে।'
                      : 'CSV file download with AI HEALTH ASSISTANT title started.'
                  );
                }}
                className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {language === 'bn' ? 'ডেটা এক্সপোর্ট (CSV)' : 'Export Data (CSV)'}
                </span>
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={async () => {
                  setExportingPdf(true);
                  setExportStatusMsg(null);
                  const res = await exportAllUserDataPdf(language);
                  setExportingPdf(false);
                  setExportStatusMsg(
                    res.ok
                      ? language === 'bn'
                        ? `PDF ফাইল (${res.filename}) তৈরি ও ডাউনলোড শুরু হয়েছে।`
                        : `PDF file (${res.filename}) generated and download started.`
                      : language === 'bn'
                        ? `PDF তৈরি করা যায়নি (${res.error || 'অজানা ত্রুটি'})। মাসিক রিপোর্ট মডাল থেকে চেষ্টা করুন।`
                        : `Could not generate PDF (${res.error || 'unknown error'}). Try from the report modal.`
                  );
                }}
                className="px-3 py-2 bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                {exportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 text-teal-600 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-teal-600" />
                )}
                <span>
                  {exportingPdf
                    ? language === 'bn'
                      ? 'PDF তৈরি হচ্ছে...'
                      : 'Generating PDF...'
                    : language === 'bn'
                      ? 'ডেটা এক্সপোর্ট (PDF)'
                      : 'Export Data (PDF)'}
                </span>
              </button>

              {!confirmDeleteStep ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteStep(true)}
                  className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {language === 'bn' ? 'আমার সকল ডেটা মুছুন' : 'Delete My Data'}
                  </span>
                </button>
              ) : (
                <div className="flex items-center gap-2 bg-rose-100 px-3 py-1.5 rounded-xl border border-rose-300">
                  <span className="text-[11px] font-bold text-rose-900">
                    {language === 'bn' ? 'নিশ্চিতভাবে সব মুছবেন?' : 'Confirm permanent delete?'}
                  </span>
                  <button
                    type="button"
                    onClick={handleDeleteAll}
                    disabled={deletingData}
                    className="px-2.5 py-1 bg-rose-600 text-white rounded-lg text-[11px] font-bold"
                  >
                    {deletingData ? '...' : language === 'bn' ? 'হ্যাঁ, মুছুন' : 'Yes, Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteStep(false)}
                    className="px-2 py-1 bg-white text-slate-700 rounded-lg text-[11px] font-semibold"
                  >
                    {language === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              )}
            </div>
            {exportStatusMsg && (
              <p className="text-[11px] text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1.5">
                {exportStatusMsg}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
