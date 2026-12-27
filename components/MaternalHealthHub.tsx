'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Baby,
  Calendar,
  Heart,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  Upload,
  FileText,
  Sparkles,
  RefreshCw,
  CheckSquare,
  Square,
  Plus,
  RotateCcw,
  Utensils,
  Stethoscope,
  MapPin,
  Phone,
  ExternalLink,
  Clock,
  X,
  ShoppingBag,
  ClipboardCheck
} from 'lucide-react';
import { useHealthCloud } from './FirebaseAuthProvider';
import type { KickSessionEntry, MaternalStorageState } from '../lib/healthTypes';

interface MaternalHealthHubProps {
  language: 'bn' | 'en';
  age: number;
  location: string;
}

interface MaternalDiagnosisResult {
  urgency_tier: string;
  urgency_title: string;
  is_red_flag: boolean;
  emergency_actions: string[];
  clinical_assessment: string;
  safe_home_remedies: string[];
  recommended_tests: string[];
  disclaimer: string;
}

interface DoctorCardItem {
  name: string;
  specialty: string;
  address: string;
  visiting_hours: string;
  phone: string;
  type: string;
  maps_query: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function getWeeklyMilestone(week: number, language: 'bn' | 'en'): { size: string; milestone: string } {
  const milestones: Array<{
    maxWeek: number;
    sizeBn: string;
    sizeEn: string;
    msBn: string;
    msEn: string;
  }> = [
    {
      maxWeek: 6,
      sizeBn: 'সরিষা বা তিল দানার মতো (~৪ মিমি)',
      sizeEn: 'Poppy / Sesame Seed (~4 mm)',
      msBn: 'হৃৎপিণ্ডের প্রাথমিক স্পন্দন শুরু হচ্ছে এবং নিউরাল টিউব গঠিত হচ্ছে। প্রতিদিন ফলিক এসিড গ্রহণ জরুরি।',
      msEn: 'Early heartbeat activity begins and the neural tube forms. Daily Folic Acid is essential.'
    },
    {
      maxWeek: 10,
      sizeBn: 'লিচু বা স্ট্রবেরির মতো (~৩.১ সেমি)',
      sizeEn: 'Strawberry / Plum (~3.1 cm)',
      msBn: 'শিশুর হাত-পা, আঙুল ও মুখের প্রধান অঙ্গগুলো তৈরি হচ্ছে। বমি ভাব বা ক্লান্তি স্বাভাবিক।',
      msEn: 'Fingers, toes, and major facial structures are forming. Morning sickness is common.'
    },
    {
      maxWeek: 13,
      sizeBn: 'কাগজি লেবুর মতো (~৭.৪ সেমি)',
      sizeEn: 'Lemon (~7.4 cm)',
      msBn: 'প্রথম ত্রৈমাসিক শেষের দিকে। প্লাসেন্টা (গর্ভফুল) সম্পূর্ণ কার্যকর হচ্ছে এবং শিশুর নড়াচড়া শুরু হয়েছে।',
      msEn: 'End of 1st Trimester. The placenta is functioning fully and tiny movements begin.'
    },
    {
      maxWeek: 17,
      sizeBn: 'নাশপাতি বা আপেলের মতো (~১৩ সেমি)',
      sizeEn: 'Avocado / Pear (~13 cm)',
      msBn: 'হাড় শক্ত হতে শুরু করেছে এবং শিশুর শ্রবণশক্তি তৈরি হচ্ছে। মায়ের রক্তস্বল্পতা রোধে আয়রন ও ক্যালসিয়াম দরকার।',
      msEn: 'Skeleton begins hardening and hearing develops. Iron & calcium are vital for mother.'
    },
    {
      maxWeek: 21,
      sizeBn: 'কলা বা ডালিমের মতো (~২৫ সেমি)',
      sizeEn: 'Banana / Pomegranate (~25 cm)',
      msBn: 'মা প্রথমবারের মতো শিশুর নড়াচড়া (Quickening) অনুভব করতে পারেন। ২০ সপ্তাহে অ্যানোমালি স্ক্যান আল্ট্রাসাউন্ড করান।',
      msEn: 'Baby kicks become noticeable. Schedule your 20-week Anomaly Ultrasound scan.'
    },
    {
      maxWeek: 25,
      sizeBn: 'ভুট্টার মোচার মতো (~৩০ সেমি)',
      sizeEn: 'Ear of Corn (~30 cm)',
      msBn: 'শিশু আলো ও শব্দের প্রতি সাড়া দেয়, ফুসফুস দ্রুত পরিপক্ব হচ্ছে। ২৪–২৮ সপ্তাহে OGTT ডায়াবেটিস টেস্ট করান।',
      msEn: 'Baby responds to voice and light; lungs mature rapidly. Do OGTT diabetes screening at 24–28 wks.'
    },
    {
      maxWeek: 29,
      sizeBn: 'বেগুন বা ছোট লাউয়ের মতো (~৩৮ সেমি)',
      sizeEn: 'Eggplant / Butternut Squash (~38 cm)',
      msBn: 'তৃতীয় ত্রৈমাসিক শুরু। শিশু চোখ খুলতে ও বন্ধ করতে পারে। প্রতিদিন শিশুর নড়াচড়া (Kick Counter) খেয়াল রাখুন।',
      msEn: '3rd Trimester begins. Baby opens eyes and sleeps in cycles. Track daily fetal kicks.'
    },
    {
      maxWeek: 33,
      sizeBn: 'নারকেল বা আনারসের মতো (~৪৩ সেমি)',
      sizeEn: 'Pineapple / Coconut (~43 cm)',
      msBn: 'শিশুর মস্তিষ্ক ও স্নায়ুতন্ত্র দ্রুত বিকশিত হচ্ছে এবং শরীরে চর্বি জমছে। বাম কাতে শুয়ে ঘুমানো ভালো।',
      msEn: 'Rapid brain growth and fat accumulation. Sleeping on your left side optimizes blood flow.'
    },
    {
      maxWeek: 37,
      sizeBn: 'পাকা পেঁপের মতো (~৪৭ সেমি)',
      sizeEn: 'Papaya / Honeydew (~47 cm)',
      msBn: 'শিশু সাধারণত মাথার দিকে নিচে (Cephalic position) অবস্থান নেয়। ডেলিভারি ব্যাগ ও রক্তদাতা প্রস্তুত রাখুন।',
      msEn: 'Baby typically settles head-down. Keep your Hospital Delivery Bag & blood donors ready.'
    },
    {
      maxWeek: 45,
      sizeBn: 'তরমুজের মতো (~৫০–৫২ সেমি)',
      sizeEn: 'Watermelon (~50–52 cm)',
      msBn: 'পূর্ণ মেয়াদ (Full Term)! প্রসব বেদনা, পানি ভাঙা বা রক্তপাত শুরু হলে দেরি না করে হাসপাতালে যোগাযোগ করুন।',
      msEn: 'Full Term! Head to the maternity hospital promptly if regular contractions or water breaking begin.'
    }
  ];

  const found = milestones.find((m) => week <= m.maxWeek) || milestones[milestones.length - 1];
  return {
    size: language === 'bn' ? found.sizeBn : found.sizeEn,
    milestone: language === 'bn' ? found.msBn : found.msEn
  };
}

const COMMON_DISCOMFORTS = [
  { bn: 'সকালের বমি ভাব বা অরুচি (Morning Sickness)', en: 'Morning sickness / nausea' },
  { bn: 'বুকজ্বালা বা গ্যাস্ট্রিক এসিডিটি', en: 'Acidity / heartburn' },
  { bn: 'কোমর বা পিঠের নিচে হালকা ব্যথা', en: 'Lower back or pelvic ache' },
  { bn: 'পায়ে হালকা পানি আসা বা ফুলে যাওয়া', en: 'Mild ankle/foot swelling' },
  { bn: 'কোষ্ঠকাঠিন্য বা হজমে সমস্যা', en: 'Constipation' },
  { bn: 'হালকা ক্লান্তি ও মাথা ভার লাগা', en: 'Fatigue or mild tiredness' }
];

const MATERNAL_DANGER_SIGNS = [
  {
    bn: 'যোনিপথে রক্তপাত বা হঠাৎ পানি ভাঙা (Water Breaking)',
    en: 'Vaginal bleeding or sudden fluid leak / water breaking'
  },
  {
    bn: 'তীব্র মাথাব্যথা, চোখে ঝাপসা দেখা ও মুখ-পা হঠাৎ ফোলা (প্রি-এক্লাম্পসিয়া)',
    en: 'Severe headache with blurred vision & sudden swelling (Pre-eclampsia)'
  },
  {
    bn: 'তলপেটে অসহনীয় তীব্র ব্যথা বা উচ্চ জ্বর',
    en: 'Severe abdominal pain or high fever'
  },
  {
    bn: 'গর্ভের শিশুর নড়াচড়া উল্লেখযোগ্যভাবে কমে যাওয়া বা বন্ধ হওয়া',
    en: 'Reduced or absent fetal movement'
  },
  {
    bn: 'তীব্র শ্বাসকষ্ট, বুকে ব্যথা বা খিঁচুনি হওয়া',
    en: 'Severe shortness of breath, chest pain, or convulsions'
  }
];

const DELIVERY_BAG_CATEGORIES = [
  {
    id: 'mother',
    titleBn: 'মায়ের জন্য (Mother)',
    titleEn: 'For Mother',
    items: [
      { id: 'bag_m1', bn: '২-৩টি নরম সুতির ম্যাক্সি বা গাউন (সামনে খোলা)', en: '2–3 soft front-open cotton gowns' },
      { id: 'bag_m2', bn: 'ম্যাটারনিটি স্যানিটারি প্যাড (২ প্যাক)', en: 'Maternity sanitary pads (2 packs)' },
      { id: 'bag_m3', bn: 'নার্সিং ব্রা ও অতিরিক্ত অন্তর্বাস', en: 'Nursing bras & extra underwear' },
      { id: 'bag_m4', bn: 'নরম তোয়ালে, স্যান্ডেল, টুথব্রাশ ও টিস্যু', en: 'Towel, slippers, toiletries & tissues' }
    ]
  },
  {
    id: 'newborn',
    titleBn: 'নবজাতকের জন্য (Newborn)',
    titleEn: 'For Newborn',
    items: [
      { id: 'bag_b1', bn: '৩-৪টি নরম ধোয়া সুতির কাঁথা ও বেবি র‍্যাপার', en: '3–4 soft washed cotton swaddles/kantha' },
      { id: 'bag_b2', bn: 'নবজাতকের সুতির জামা, টুপি ও মোজা', en: 'Newborn cotton outfits, cap & socks' },
      { id: 'bag_b3', bn: 'নিউবর্ন ডায়াপার ও বেবি ওয়াইপস', en: 'Newborn diapers & gentle wipes' },
      { id: 'bag_b4', bn: 'নরম গামছা বা মসলিন কাপড়', en: 'Soft muslin burp cloths' }
    ]
  },
  {
    id: 'docs',
    titleBn: 'জরুরি কাগজপত্র ও রক্তদাতা (Emergency Docs)',
    titleEn: 'Emergency Documents & Blood Donor',
    items: [
      { id: 'bag_d1', bn: 'ANC ফাইল, সকল আল্ট্রাসাউন্ড ও রক্ত পরীক্ষার রিপোর্ট', en: 'ANC card, all Ultrasound & lab reports' },
      { id: 'bag_d2', bn: 'মা ও বাবার জাতীয় পরিচয়পত্রের (NID) ফটোকপি', en: 'Mother & spouse NID photocopies' },
      { id: 'bag_d3', bn: 'সমান গ্রুপের ২ জন প্রস্তুত রক্তদাতার নাম ও মোবাইল নম্বর', en: '2 verified compatible blood donor contacts' },
      { id: 'bag_d4', bn: 'জরুরি হাসপাতাল খরচ (নগদ টাকা / মোবাইল ব্যাংকিং)', en: 'Emergency hospital cash / mobile wallet' }
    ]
  }
];

const ANC_SCHEDULE = [
  {
    id: 'anc_1',
    weekBn: '৪–১২ সপ্তাহ (১ম ভিজিট)',
    weekEn: 'Weeks 4–12 (1st ANC Visit)',
    taskBn: 'গর্ভধারণ নিশ্চিতকরণ, রক্তচাপ, CBC, ব্লাড গ্রুপ (Rh), RBS, Urine R/M/E, HBsAg ও ফলিক এসিড শুরু।',
    taskEn: 'Confirm pregnancy, BP, CBC, Blood Group/Rh, RBS, Urine R/M/E, HBsAg & start Folic Acid.'
  },
  {
    id: 'anc_2',
    weekBn: '১৬–২০ সপ্তাহ (২য় ভিজিট)',
    weekEn: 'Weeks 16–20 (2nd ANC Visit)',
    taskBn: 'টিটি/টিডি (TT/Td) টিকা, আয়রন ও ক্যালসিয়াম সাপ্লিমেন্ট শুরু এবং অ্যানোমালি স্ক্যান USG।',
    taskEn: 'TT/Td vaccination, start Iron & Calcium supplements, and 20-week Anomaly Scan USG.'
  },
  {
    id: 'anc_3',
    weekBn: '২৪–২৮ সপ্তাহ (৩য় ভিজিট)',
    weekEn: 'Weeks 24–28 (3rd ANC Visit)',
    taskBn: 'গর্ভকালীন ডায়াবেটিস পরীক্ষা (OGTT), হিমোগ্লোবিন পুনঃপরীক্ষা ও ২য় ডোজ টিটি টিকা।',
    taskEn: 'Gestational diabetes screening (OGTT), repeat Hemoglobin & 2nd TT vaccine dose.'
  },
  {
    id: 'anc_4',
    weekBn: '৩০–৩৪ সপ্তাহ (৪র্থ ভিজিট)',
    weekEn: 'Weeks 30–34 (4th ANC Visit)',
    taskBn: 'শিশুর বৃদ্ধি (Growth Scan), রক্তচাপ ও প্রোটিন ইউরিয়া পরীক্ষা, কিক কাউন্টার নিয়মিত করা।',
    taskEn: 'Fetal Growth Scan, BP & urine protein check (pre-eclampsia screening), daily kick count.'
  },
  {
    id: 'anc_5',
    weekBn: '৩৬–৪০ সপ্তাহ (সাপ্তাহিক ভিজিট)',
    weekEn: 'Weeks 36–40 (Weekly Checkups)',
    taskBn: 'শিশুর অবস্থান (Cephalic/Breech) যাচাই, নরমাল বা সিজার ডেলিভারি প্ল্যান ও রক্তদাতা নিশ্চিত করা।',
    taskEn: 'Verify fetal presentation, finalize Normal vs C-Section birth plan & confirm blood donors.'
  }
];

export default function MaternalHealthHub({ language, age, location }: MaternalHealthHubProps) {
  const { pregnancyLog: storedState, savePregnancyLog, saveDiagnosisRecord, saveUserProfile } = useHealthCloud();

  const [subTab, setSubTab] = useState<'symptoms' | 'delivery' | 'diet' | 'gyne'>('symptoms');

  // Symptom Checker state
  const [commonSelected, setCommonSelected] = useState<string[]>([]);
  const [dangerSelected, setDangerSelected] = useState<string[]>([]);
  const [customSymptom, setCustomSymptom] = useState<string>('');
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<MaternalDiagnosisResult | null>(null);

  // Voice input state
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceInterim, setVoiceInterim] = useState<string>('');
  const [voiceToast, setVoiceToast] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Gynecologists & 24/7 Maternity Hospitals Finder state
  const [gyneDoctors, setGyneDoctors] = useState<DoctorCardItem[]>([]);
  const [loadingGyne, setLoadingGyne] = useState<boolean>(false);
  const [gyneNotice, setGyneNotice] = useState<string | null>(null);
  const [gyneFetchedLoc, setGyneFetchedLoc] = useState<string>('');

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  // Calculate Pregnancy Week, Trimester, EDD from LMP
  const pregnancyCalc = useMemo(() => {
    const lmp = new Date(storedState.lmpDate);
    if (Number.isNaN(lmp.getTime())) {
      return { week: 20, extraDays: 0, trimesterNum: 2, eddFormatted: '--', progressPct: 50 };
    }
    const now = new Date();
    const diffMs = Math.max(0, now.getTime() - lmp.getTime());
    const totalDays = Math.min(294, Math.floor(diffMs / 86400000));
    const week = Math.max(1, Math.floor(totalDays / 7));
    const extraDays = totalDays % 7;
    const trimesterNum = week <= 12 ? 1 : week <= 27 ? 2 : 3;
    const eddDate = new Date(lmp.getTime() + 280 * 86400000);
    const eddFormatted = eddDate.toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
    const progressPct = Math.min(100, Math.round((week / 40) * 100));
    return { week, extraDays, trimesterNum, eddFormatted, progressPct };
  }, [storedState.lmpDate, language]);

  const weekInfo = getWeeklyMilestone(pregnancyCalc.week, language);
  const trimesterLabel =
    pregnancyCalc.trimesterNum === 1
      ? language === 'bn'
        ? '১ম ত্রৈমাসিক (1st Trimester)'
        : '1st Trimester'
      : pregnancyCalc.trimesterNum === 2
        ? language === 'bn'
          ? '২য় ত্রৈমাসিক (2nd Trimester)'
          : '2nd Trimester'
        : language === 'bn'
          ? '৩য় ত্রৈমাসিক (3rd Trimester)'
          : '3rd Trimester';

  const updateStorage = (partial: Partial<MaternalStorageState>) => {
    const nextState = { ...storedState, ...partial };
    void savePregnancyLog(nextState);
    if (partial.lmpDate) {
      void saveUserProfile({ pregnancyLmpDate: partial.lmpDate });
    }
  };

  const toggleItem = (list: string[], item: string) =>
    list.includes(item) ? list.filter((i) => i !== item) : [...list, item];

  const handleVoiceToggle = () => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      setVoiceInterim('');
      return;
    }

    if (typeof window === 'undefined') return;

    const speechWin = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = speechWin.SpeechRecognition || speechWin.webkitSpeechRecognition;

    if (!SpeechCtor) {
      setVoiceToast(
        language === 'bn'
          ? 'আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়। অনুগ্রহ করে লক্ষণ টাইপ করে লিখুন।'
          : 'Voice input is not supported in this browser. Please type your symptoms manually.'
      );
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceToast(null);
        setVoiceInterim('');
      };

      recognition.onresult = (event) => {
        let finalText = '';
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const r = event.results[i];
          const txt = r?.[0]?.transcript || '';
          if (r.isFinal) finalText += txt;
          else interimText += txt;
        }
        if (finalText.trim()) {
          const clean = finalText.trim();
          setCustomSymptom((prev) => (prev.trim() ? `${prev.trim()} ${clean}` : clean));
        }
        setVoiceInterim(interimText.trim());
      };

      recognition.onerror = (ev) => {
        setIsListening(false);
        setVoiceInterim('');
        if (ev?.error === 'aborted') return;
        const inIframe = typeof window !== 'undefined' && window.self !== window.top;
        setVoiceToast(
          inIframe && (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed')
            ? language === 'bn'
              ? 'প্রিভিউ ফ্রেম (iframe) থেকে মাইক্রোফোন ব্লক হয়েছে। নতুন ট্যাবে অ্যাপ খুলুন অথবা ব্রাউজার Lock আইকন থেকে Microphone Allow করুন।'
              : 'Microphone blocked in preview iframe. Open the app in a new tab or allow Microphone in browser settings.'
            : language === 'bn'
              ? 'মাইক্রোফোন অনুমতি পাওয়া যায়নি। অনুগ্রহ করে লক্ষণ টাইপ করে লিখুন।'
              : 'Microphone permission unavailable. Please type your symptoms manually.'
        );
      };

      recognition.onend = () => {
        setIsListening(false);
        setVoiceInterim('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceToast(
        language === 'bn'
          ? 'ভয়েস ইনপুট চালু করা যায়নি। অনুগ্রহ করে টাইপ করুন।'
          : 'Could not start voice input. Please type manually.'
      );
    }
  };

  const fetchGynecologists = useCallback(async (locQuery: string) => {
    setLoadingGyne(true);
    setGyneNotice(null);
    try {
      const specialtyQuery = 'Gynecologist & 24/7 Maternity Hospital with C-section';
      const res = await fetch(
        `/api/doctors?location=${encodeURIComponent(locQuery)}&specialty=${encodeURIComponent(specialtyQuery)}`
      );
      const text = await res.text();
      let data: { doctors?: DoctorCardItem[]; notice?: string; error?: string } = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = {};
      }
      if (res.ok && Array.isArray(data.doctors)) {
        setGyneDoctors(data.doctors);
        setGyneNotice(data.notice || null);
        setGyneFetchedLoc(locQuery);
      } else {
        setGyneDoctors([]);
        setGyneNotice(data.error || 'Could not load maternity hospitals.');
      }
    } catch {
      setGyneDoctors([]);
    } finally {
      setLoadingGyne(false);
    }
  }, []);

  const handleRunMaternalAnalysis = async () => {
    setLoadingAnalysis(true);
    setAnalysisError(null);
    setAnalysisResult(null);

    try {
      const formData = new FormData();
      formData.append('language', language);
      formData.append('age', age.toString());
      formData.append('location', location);
      formData.append('pregnancy_week', pregnancyCalc.week.toString());
      formData.append('trimester', trimesterLabel);
      formData.append('edd', pregnancyCalc.eddFormatted);
      formData.append('common_symptoms', JSON.stringify(commonSelected));
      formData.append('danger_signs', JSON.stringify(dangerSelected));
      formData.append('custom_symptom', customSymptom);
      if (reportFile) {
        formData.append('report_image', reportFile);
      }

      const res = await fetch('/api/maternal-care', {
        method: 'POST',
        body: formData
      });
      const text = await res.text();
      let data: MaternalDiagnosisResult & { error?: string };
      try {
        data = JSON.parse(text);
      } catch {
        data = { error: `Server returned status ${res.status}` } as MaternalDiagnosisResult & { error?: string };
      }

      if (!res.ok) {
        throw new Error(data.error || 'Maternal AI analysis failed.');
      }

      setAnalysisResult(data);
      void saveDiagnosisRecord({
        id: `maternal_${Date.now()}`,
        sourceType: 'maternal',
        title: data.urgency_title || (language === 'bn' ? 'মাতৃস্বাস্থ্য মূল্যায়ন' : 'Maternal Care Assessment'),
        subtitle:
          language === 'bn'
            ? `সপ্তাহ ${pregnancyCalc.week} (${trimesterLabel})`
            : `Week ${pregnancyCalc.week} (${trimesterLabel})`,
        triageTier: data.is_red_flag ? 'EMERGENCY' : data.urgency_tier || 'ROUTINE',
        triageTitle: data.urgency_title || '',
        score: data.is_red_flag ? 40 : 85,
        symptomsSummary: [...dangerSelected, ...commonSelected, customSymptom].filter(Boolean).join(', '),
        icd11Codes: [],
        recommendedSpecialist: 'Obstetrician & Gynecologist',
        clinicalSummary: data.clinical_assessment || '',
        recommendedTests: (data.recommended_tests || []).slice(0, 10),
        createdAtLabel: new Date().toLocaleDateString(),
      });
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Failed to run maternal assessment.');
    } finally {
      setLoadingAnalysis(false);
    }
  };

  // Kick counter actions
  const handleRecordKick = () => {
    const nowTime = new Date().toLocaleTimeString(language === 'bn' ? 'bn-BD' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    updateStorage({
      kickCount: storedState.kickCount + 1,
      kickTimestamps: [nowTime, ...storedState.kickTimestamps].slice(0, 20)
    });
  };

  const handleSaveKickSession = () => {
    if (storedState.kickCount === 0) return;
    const entry: KickSessionEntry = {
      id: `kick_${Date.now()}`,
      dateLabel: new Date().toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      count: storedState.kickCount,
      durationNote: storedState.kickCount >= 10 ? (language === 'bn' ? 'স্বাভাবিক (১০+)' : 'Normal (10+)') : '< 10'
    };
    updateStorage({
      kickCount: 0,
      kickTimestamps: [],
      kickHistory: [entry, ...storedState.kickHistory].slice(0, 10)
    });
  };

  const handleResetKick = () => {
    updateStorage({ kickCount: 0, kickTimestamps: [] });
  };

  return (
    <div className="space-y-5">
      {/* 1. Smart Pregnancy Week & Trimester Calculator (Always Visible Top Card) */}
      <div className="bg-gradient-to-br from-rose-50 via-white to-teal-50 rounded-2xl p-5 border border-rose-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-500/25 shrink-0">
              <Baby className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {language === 'bn' ? 'মাতৃস্বাস্থ্য ও প্রেগন্যান্সি কেয়ার হাব' : 'Maternal Health, Pregnancy & Delivery Hub'}
              </h2>
              <p className="text-xs text-slate-600">
                {language === 'bn'
                  ? 'সপ্তাহ ক্যালকুলেটর, বিপদ সংকেত, সিজার প্রস্তুতি ও গাইনি সেবা'
                  : 'Pregnancy tracker, maternal danger alerts, C-section readiness & ANC care'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-rose-200">
            <Calendar className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <label className="text-[11px] font-semibold text-slate-700 shrink-0">
              {language === 'bn' ? 'শেষ মাসিকের তারিখ (LMP):' : 'Last Period (LMP):'}
            </label>
            <input
              type="date"
              value={storedState.lmpDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => {
                if (e.target.value) updateStorage({ lmpDate: e.target.value });
              }}
              className="text-xs font-mono text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Week, Trimester, EDD Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 bg-white rounded-xl border border-rose-100">
            <span className="text-[10px] font-semibold text-slate-500 block">
              {language === 'bn' ? 'বর্তমান সপ্তাহ' : 'Pregnancy Week'}
            </span>
            <span className="text-lg font-mono font-bold text-rose-700">
              {language === 'bn'
                ? `${pregnancyCalc.week} সপ্তাহ ${pregnancyCalc.extraDays} দিন`
                : `Week ${pregnancyCalc.week} (+${pregnancyCalc.extraDays}d)`}
            </span>
          </div>
          <div className="p-3 bg-white rounded-xl border border-rose-100">
            <span className="text-[10px] font-semibold text-slate-500 block">
              {language === 'bn' ? 'ত্রৈমাসিক (Trimester)' : 'Current Trimester'}
            </span>
            <span className="text-xs sm:text-sm font-bold text-teal-800 mt-0.5 block">{trimesterLabel}</span>
          </div>
          <div className="p-3 bg-white rounded-xl border border-rose-100">
            <span className="text-[10px] font-semibold text-slate-500 block">
              {language === 'bn' ? 'সম্ভাব্য ডেলিভারির তারিখ (EDD)' : 'Estimated Due Date'}
            </span>
            <span className="text-xs sm:text-sm font-mono font-bold text-slate-900 mt-0.5 block">
              {pregnancyCalc.eddFormatted}
            </span>
          </div>
          <div className="p-3 bg-white rounded-xl border border-rose-100">
            <span className="text-[10px] font-semibold text-slate-500 block">
              {language === 'bn' ? 'শিশুর আনুমানিক আকার' : "Baby's Size"}
            </span>
            <span className="text-xs font-bold text-rose-700 mt-0.5 block leading-snug">{weekInfo.size}</span>
          </div>
        </div>

        {/* Progress Bar & Weekly Milestone */}
        <div className="space-y-2">
          <div className="w-full h-2 bg-rose-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-teal-500 rounded-full transition-all"
              style={{ width: `${pregnancyCalc.progressPct}%` }}
            />
          </div>
          <div className="p-3 bg-white/90 rounded-xl border border-rose-100 text-xs text-slate-700 leading-relaxed">
            <strong className="text-rose-700">
              {language === 'bn' ? `সপ্তাহ ${pregnancyCalc.week}-এর বিকাশ:` : `Week ${pregnancyCalc.week} Milestone:`}
            </strong>{' '}
            {weekInfo.milestone}
          </div>
        </div>
      </div>

      {/* Sub-Navigation Pills for Module 8 */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSubTab('symptoms')}
          className={`px-3 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
            subTab === 'symptoms' ? 'bg-rose-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          {language === 'bn' ? '🩺 লক্ষণ ও বিপদ সংকেত' : '🩺 Symptoms & Red Flags'}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('delivery')}
          className={`px-3 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
            subTab === 'delivery' ? 'bg-rose-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          {language === 'bn' ? '🏥 ডেলিভারি, কিক কাউন্টার ও ব্যাগ' : '🏥 Delivery, Kick Counter & Bag'}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('diet')}
          className={`px-3 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
            subTab === 'diet' ? 'bg-rose-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          {language === 'bn' ? '🥗 পুষ্টি ও ANC সময়সূচী' : '🥗 Diet & ANC Schedule'}
        </button>
        <button
          type="button"
          onClick={() => {
            setSubTab('gyne');
            if (gyneFetchedLoc !== location && !loadingGyne) {
              fetchGynecologists(location);
            }
          }}
          className={`px-3 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
            subTab === 'gyne' ? 'bg-rose-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          {language === 'bn' ? '👩‍⚕️ গাইনি ও ম্যাটারনিটি' : '👩‍⚕️ Gynecologists & Maternity'}
        </button>
      </div>

      {/* Sub-Tab 1: Pregnancy Symptom Checker & 5 Maternal Red-Flag Danger Alerts */}
      {subTab === 'symptoms' && (
        <div className="space-y-4">
          {/* Immediate Danger Sign Banner if any Red Flag checked */}
          {dangerSelected.length > 0 && (
            <div className="p-4 bg-rose-600 text-white rounded-2xl shadow-lg space-y-1.5 animate-pulse">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span>
                  {language === 'bn'
                    ? 'জরুরি সতর্কতা! প্রসূতি বিপদ সংকেত শনাক্ত হয়েছে'
                    : 'URGENT WARNING! Maternal Danger Sign Selected'}
                </span>
              </div>
              <p className="text-xs text-rose-50 leading-relaxed">
                {language === 'bn'
                  ? 'রক্তপাত, পানি ভাঙা, চোখে ঝাপসা দেখা, তীব্র পেট ব্যথা বা শিশুর নড়াচড়া কমে যাওয়া জরুরি অবস্থা। দেরি না করে নিকটস্থ ২৪/৭ ম্যাটারনিটি হাসপাতালে যান।'
                  : 'Bleeding, fluid leak, blurred vision, severe pain, or reduced fetal movement requires immediate obstetric hospital evaluation.'}
              </p>
            </div>
          )}

          <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-5">
            {/* Common Pregnancy Discomforts */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-teal-600" />
                <span>
                  {language === 'bn'
                    ? 'গর্ভাবস্থার সাধারণ অস্বস্তি (Common Discomforts)'
                    : 'Common Pregnancy Discomforts'}
                </span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {COMMON_DISCOMFORTS.map((item) => {
                  const label = language === 'bn' ? item.bn : item.en;
                  const checked = commonSelected.includes(label);
                  return (
                    <label
                      key={item.en}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs ${
                        checked ? 'bg-teal-50 border-teal-300 text-teal-900' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setCommonSelected((prev) => toggleItem(prev, label))}
                        className="w-4 h-4 text-teal-600 rounded shrink-0"
                      />
                      <span className="font-medium">{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 5 Maternal Danger Signs / Red Flags */}
            <div className="p-4 bg-rose-50/70 rounded-xl border border-rose-200 space-y-2.5">
              <h3 className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                <span>
                  {language === 'bn'
                    ? '🚨 ৫টি প্রধান মাতৃস্বাস্থ্য বিপদ সংকেত (Red Flags)'
                    : '🚨 5 Maternal Danger Signs / Red Flags'}
                </span>
              </h3>
              <div className="space-y-2">
                {MATERNAL_DANGER_SIGNS.map((item) => {
                  const label = language === 'bn' ? item.bn : item.en;
                  const checked = dangerSelected.includes(label);
                  return (
                    <label
                      key={item.en}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs transition-colors ${
                        checked ? 'bg-rose-100 border-rose-400 text-rose-950 font-semibold' : 'bg-white border-rose-200 text-slate-800'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setDangerSelected((prev) => toggleItem(prev, label))}
                        className="w-4 h-4 text-rose-600 rounded shrink-0"
                      />
                      <span>{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Custom Voice/Text Input */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700">
                  {language === 'bn' ? 'অন্যান্য লক্ষণ বা অনুভূতি লিখুন / মুখে বলুন:' : 'Custom Symptoms (Text or Voice Input):'}
                </label>
                <button
                  type="button"
                  onClick={handleVoiceToggle}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                    isListening
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                  }`}
                >
                  {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-rose-600 animate-pulse" />}
                  <span>
                    {isListening
                      ? language === 'bn'
                        ? 'থামান'
                        : 'Stop'
                      : language === 'bn'
                        ? 'মুখে বলুন'
                        : 'Speak'}
                  </span>
                </button>
              </div>
              <textarea
                rows={2}
                value={customSymptom}
                onChange={(e) => setCustomSymptom(e.target.value)}
                placeholder={
                  language === 'bn'
                    ? 'যেমন: সকাল থেকে মাথা ঘুরছে বা পেটে শক্ত হয়ে যাচ্ছে...'
                    : 'Describe any discomfort, contractions, or questions...'
                }
                className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
              {isListening && (
                <div className="p-2 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
                  <span className="font-semibold">{language === 'bn' ? 'শুনছি... কথা বলুন' : 'Listening...'}</span>
                  {voiceInterim && <span className="italic text-slate-600 truncate">&ldquo;{voiceInterim}&rdquo;</span>}
                </div>
              )}
              {voiceToast && (
                <div className="p-2 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-center justify-between gap-2">
                  <span>{voiceToast}</span>
                  <button type="button" onClick={() => setVoiceToast(null)}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Ultrasound / Lab Report Image Uploader */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-teal-700 shrink-0" />
                  <span className="text-xs font-semibold text-slate-800">
                    {language === 'bn'
                      ? 'আল্ট্রাসাউন্ড (USG) বা ল্যাব রিপোর্ট আপলোড করুন (ঐচ্ছিক)'
                      : 'Upload Ultrasound (USG) or Lab Report (Optional)'}
                  </span>
                </div>
                <label className="px-3 py-1.5 bg-white hover:bg-teal-50 text-teal-700 border border-teal-200 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'ছবি/PDF বেছে নিন' : 'Choose File'}</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
              {reportFile && (
                <div className="text-[11px] font-mono text-teal-700 flex items-center justify-between">
                  <span className="truncate">{reportFile.name}</span>
                  <button type="button" onClick={() => setReportFile(null)} className="text-rose-600 ml-2">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleRunMaternalAnalysis}
              disabled={loadingAnalysis}
              className="w-full py-3.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-rose-600/20 flex items-center justify-center gap-2 transition-colors"
            >
              {loadingAnalysis ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{language === 'bn' ? 'মাতৃস্বাস্থ্য AI বিশ্লেষণ চলছে...' : 'Analyzing Maternal Health...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{language === 'bn' ? 'AI দিয়ে মাতৃস্বাস্থ্য মূল্যায়ন করুন' : 'Analyze Pregnancy Symptoms with AI'}</span>
                </>
              )}
            </button>

            {analysisError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{analysisError}</span>
              </div>
            )}

            {/* Maternal AI Output */}
            {analysisResult && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div
                  className={`p-4 rounded-xl border ${
                    analysisResult.is_red_flag || analysisResult.urgency_tier === 'EMERGENCY_RED_FLAG'
                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                      : analysisResult.urgency_tier === 'OBSTETRIC_CONSULT'
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm mb-1.5">
                    <ShieldAlert className="w-5 h-5 shrink-0" />
                    <span>{analysisResult.urgency_title}</span>
                  </div>
                  <p className="text-xs leading-relaxed">{analysisResult.clinical_assessment}</p>

                  {analysisResult.emergency_actions?.length > 0 && (
                    <ul className="mt-2.5 space-y-1 text-xs list-disc list-inside font-semibold">
                      {analysisResult.emergency_actions.map((act, i) => (
                        <li key={i}>{act}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {analysisResult.safe_home_remedies?.length > 0 && (
                  <div className="p-3.5 bg-teal-50/70 rounded-xl border border-teal-200 space-y-1.5 text-xs">
                    <h4 className="font-bold text-teal-900">
                      {language === 'bn' ? '🌿 গর্ভাবস্থায় নিরাপদ ঘরোয়া যত্ন:' : '🌿 Pregnancy-Safe Home Care:'}
                    </h4>
                    <ul className="list-disc list-inside text-slate-700 space-y-1">
                      {analysisResult.safe_home_remedies.map((rem, i) => (
                        <li key={i}>{rem}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {analysisResult.recommended_tests?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {analysisResult.recommended_tests.map((test, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 bg-slate-100 text-slate-800 border border-slate-200 rounded-lg text-[11px] font-mono font-semibold"
                      >
                        {test}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Delivery & C-Section Readiness Hub + Fetal Kick Counter + Bag Checklist */}
      {subTab === 'delivery' && (
        <div className="space-y-5">
          {/* Normal Delivery vs C-Section Comparison */}
          <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-rose-600" />
              <span>
                {language === 'bn'
                  ? 'ডেলিভারি ও সিজারিয়ান অপারেশন (C-Section) প্রস্তুতি গাইড'
                  : 'Normal Delivery vs. C-Section Readiness Guide'}
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-1.5">
                <h4 className="font-bold text-emerald-900">
                  {language === 'bn' ? 'স্বাভাবিক প্রসব (Normal Delivery)' : 'Normal Vaginal Delivery'}
                </h4>
                <ul className="list-disc list-inside text-slate-700 space-y-1 text-[11px]">
                  <li>
                    {language === 'bn'
                      ? 'দ্রুত সুস্থ হয়ে ওঠা ও হাসপাতালে কম সময় অবস্থান (১-২ দিন)'
                      : 'Faster recovery & shorter hospital stay (1–2 days)'}
                  </li>
                  <li>
                    {language === 'bn'
                      ? 'প্রসবের পরই শিশুকে সহজে বুকের দুধ খাওয়ানো যায়'
                      : 'Immediate skin-to-skin & early breastfeeding initiation'}
                  </li>
                  <li>
                    {language === 'bn'
                      ? 'সংক্রমণ ও রক্তক্ষরণের ঝুঁকি তুলনামূলক কম'
                      : 'Lower risk of surgical infection or adhesions'}
                  </li>
                </ul>
              </div>

              <div className="p-3.5 bg-sky-50/70 rounded-xl border border-sky-200 space-y-1.5">
                <h4 className="font-bold text-sky-900">
                  {language === 'bn' ? 'সিজারিয়ান অপারেশনের চিকিৎসা কারণ (C-Section Indications)' : 'Medical Indications for C-Section'}
                </h4>
                <ul className="list-disc list-inside text-slate-700 space-y-1 text-[11px]">
                  <li>
                    {language === 'bn'
                      ? 'প্লাসেন্টা প্রিভিয়া (গর্ভফুল নিচে থাকা) বা শিশুর উল্টো অবস্থান (Breech)'
                      : 'Placenta previa or breech/transverse presentation'}
                  </li>
                  <li>
                    {language === 'bn'
                      ? 'ফিটাল ডিস্ট্রেস (শিশুর হৃদস্পন্দন কমে যাওয়া) বা প্রসব পথে বাধা'
                      : 'Fetal distress or obstructed/prolonged labor'}
                  </li>
                  <li>
                    {language === 'bn'
                      ? 'গুরুতর প্রি-এক্লাম্পসিয়া বা পূর্বের একাধিক সিজার অপারেশন'
                      : 'Severe pre-eclampsia or prior multiple C-sections'}
                  </li>
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-amber-50/70 rounded-xl border border-amber-200 space-y-1.5">
                <h4 className="font-bold text-amber-900">
                  {language === 'bn' ? 'অপারেশনের পূর্বের প্রয়োজনীয় পরীক্ষা (Pre-Op Tests)' : 'Pre-Op Required Tests'}
                </h4>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {language === 'bn'
                    ? 'CBC ও হিমোগ্লোবিন, ব্লাড গ্রুপিং ও ক্রস-ম্যাচিং (রক্ত প্রস্তুত রাখা), HBsAg, Anti-HCV, HIV, VDRL, RBS/OGTT, Urine R/M/E, Serum Creatinine এবং অ্যানাস্থেশিয়া ফিটনেস।'
                    : 'CBC & Hemoglobin, Blood Group & Cross-match, HBsAg, Anti-HCV, HIV, VDRL, RBS, Urine R/M/E, Serum Creatinine & Anesthesia Fitness.'}
                </p>
              </div>
              <div className="p-3.5 bg-rose-50/70 rounded-xl border border-rose-200 space-y-1.5">
                <h4 className="font-bold text-rose-900">
                  {language === 'bn' ? 'সিজারের পর ঘা শুকানো ও পুষ্টি (Post-Op Recovery)' : 'Post-Op Wound Care & Nutrition'}
                </h4>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {language === 'bn'
                    ? 'কাটা স্থান পরিষ্কার ও শুকনো রাখুন (লালচে ফোলা বা পুঁজ দেখলে ডাক্তার দেখান)। দ্রুত ক্ষত সারাতে প্রোটিন (ডিম, মাছ, ডাল, মুরগি), ভিটামিন সি ও প্রচুর পানি খান এবং ৬ সপ্তাহ ভারী কিছু তুলবেন না।'
                    : 'Keep incision clean & dry; monitor for redness/discharge. Eat high-protein foods (eggs, fish, lentils) + Vitamin C, stay hydrated, and avoid heavy lifting for 6 weeks.'}
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Tool 1: Fetal Kick Counter */}
          <div className="bg-white rounded-2xl p-5 border border-rose-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-bold text-sm text-slate-900">
                  {language === 'bn' ? '👣 শিশুর নড়াচড়া গণনা (Fetal Kick Counter)' : '👣 Fetal Kick Counter'}
                </h4>
                <p className="text-[11px] text-slate-500">
                  {language === 'bn'
                    ? '২ ঘন্টার মধ্যে কমপক্ষে ১০ বার নড়াচড়া স্বাভাবিক। নড়লেই বাটনে ট্যাপ করুন।'
                    : 'Target: at least 10 movements within 2 hours. Tap each time baby kicks.'}
                </p>
              </div>
              <span className="px-3 py-1 bg-rose-100 text-rose-800 rounded-full font-mono text-sm font-bold">
                {storedState.kickCount} / 10
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleRecordKick}
                className="flex-1 py-3 px-4 bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white font-bold text-xs sm:text-sm rounded-xl shadow-md shadow-rose-500/20 flex items-center justify-center gap-2 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>{language === 'bn' ? 'শিশু নড়েছে (+১ কিক)' : 'Record Baby Kick (+1)'}</span>
              </button>
              <button
                type="button"
                onClick={handleSaveKickSession}
                disabled={storedState.kickCount === 0}
                className="px-3.5 py-3 bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-semibold rounded-xl"
              >
                {language === 'bn' ? 'লগ সেভ' : 'Save Log'}
              </button>
              <button
                type="button"
                onClick={handleResetKick}
                className="p-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl"
                title="Reset"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {storedState.kickTimestamps.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {storedState.kickTimestamps.map((ts, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 bg-rose-50 text-rose-800 border border-rose-200 rounded text-[10px] font-mono inline-flex items-center gap-1"
                  >
                    <Clock className="w-2.5 h-2.5" />
                    {ts}
                  </span>
                ))}
              </div>
            )}

            {storedState.kickHistory.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-700">
                  {language === 'bn' ? 'দৈনিক কিক হিস্ট্রি:' : 'Saved Daily Kick Logs:'}
                </div>
                <div className="space-y-1">
                  {storedState.kickHistory.map((h) => (
                    <div key={h.id} className="flex items-center justify-between text-[11px] bg-slate-50 px-3 py-1.5 rounded-lg">
                      <span className="font-mono text-slate-600">{h.dateLabel}</span>
                      <span className="font-bold text-teal-800">
                        {h.count} kicks · {h.durationNote}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Interactive Tool 2: Hospital Delivery Bag Checklist */}
          <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-teal-600" />
                <h4 className="font-bold text-sm text-slate-900">
                  {language === 'bn' ? 'হাসপাতাল ডেলিভারি ব্যাগ চেকলিস্ট' : 'Hospital Delivery Bag Checklist'}
                </h4>
              </div>
              <span className="text-[11px] font-mono font-semibold text-teal-700">
                {storedState.bagChecked.length} / 12
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {DELIVERY_BAG_CATEGORIES.map((cat) => (
                <div key={cat.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <h5 className="font-bold text-xs text-teal-900">
                    {language === 'bn' ? cat.titleBn : cat.titleEn}
                  </h5>
                  <div className="space-y-1.5">
                    {cat.items.map((item) => {
                      const isDone = storedState.bagChecked.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => updateStorage({ bagChecked: toggleItem(storedState.bagChecked, item.id) })}
                          className="w-full flex items-start gap-2 text-left text-[11px] text-slate-700 hover:text-slate-950"
                        >
                          {isDone ? (
                            <CheckSquare className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <span className={isDone ? 'line-through text-slate-400' : ''}>
                            {language === 'bn' ? item.bn : item.en}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Trimester Diet & ANC Checkup Schedule */}
      {subTab === 'diet' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Utensils className="w-4 h-4 text-teal-600" />
              <span>
                {language === 'bn'
                  ? 'বাংলাদেশি গর্ভবতী মায়ের পুষ্টি ও খাদ্যতালিকা'
                  : 'Localized Bangladeshi Pregnancy Nutrition Plan'}
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 bg-rose-50/70 rounded-xl border border-rose-200 space-y-1.5">
                <h4 className="font-bold text-rose-900">
                  {language === 'bn' ? 'আয়রন সমৃদ্ধ খাবার (Iron)' : 'Iron-Rich Foods'}
                </h4>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {language === 'bn'
                    ? 'কচু শাক, লাল শাক, কলিজা, ডিমের কুসুম, মসুর ডাল ও খেজুর। সাথে লেবু বা আমলকী খেলে আয়রন দ্রুত শোষিত হয়।'
                    : 'Taro leaves (Kochu shak), red amaranth, liver, egg yolk, lentils & dates paired with Vitamin C (lemon).'}
                </p>
              </div>
              <div className="p-3.5 bg-sky-50/70 rounded-xl border border-sky-200 space-y-1.5">
                <h4 className="font-bold text-sky-900">
                  {language === 'bn' ? 'ক্যালসিয়াম ও প্রোটিন' : 'Calcium & Protein'}
                </h4>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {language === 'bn'
                    ? 'প্রতিদিন ১ গ্লাস দুধ বা দই, ছোট মাছ (মলা-ঢেলা কাঁটাসহ), ডিম, মুরগির মাংস ও বাদাম।'
                    : 'Daily glass of milk or curd, small bones-in fish (Mola/Dhela), eggs, chicken & nuts.'}
                </p>
              </div>
              <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-1.5">
                <h4 className="font-bold text-emerald-900">
                  {language === 'bn' ? 'ফলিক এসিড ও হাইড্রেশন' : 'Folic Acid & Hydration'}
                </h4>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {language === 'bn'
                    ? 'পালং শাক, ব্রকলি, কমলা, পেয়ারা, ডাবের পানি ও প্রতিদিন ৮–১০ গ্লাস বিশুদ্ধ পানি। কাঁচা পেঁপে/অর্ধসিদ্ধ মাংস এড়িয়ে চলুন।'
                    : 'Spinach, citrus fruits, guava, coconut water & 8–10 glasses of water. Avoid undercooked meat & unpasteurized milk.'}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-teal-600" />
                <span>
                  {language === 'bn' ? 'মাসিক ANC চেকআপ ও টিকা সময়সূচী' : 'ANC Checkup & Vaccination Timeline'}
                </span>
              </h3>
              <span className="text-[11px] font-mono text-teal-700 font-semibold">
                {storedState.ancChecked.length} / {ANC_SCHEDULE.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {ANC_SCHEDULE.map((anc) => {
                const done = storedState.ancChecked.includes(anc.id);
                return (
                  <button
                    key={anc.id}
                    type="button"
                    onClick={() => updateStorage({ ancChecked: toggleItem(storedState.ancChecked, anc.id) })}
                    className={`w-full p-3.5 rounded-xl border text-left flex items-start gap-3 transition-colors ${
                      done ? 'bg-teal-50/70 border-teal-300' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {done ? (
                      <CheckSquare className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold text-xs text-slate-900">
                        {language === 'bn' ? anc.weekBn : anc.weekEn}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                        {language === 'bn' ? anc.taskBn : anc.taskEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 4: Nearby Gynecologists & 24/7 Maternity Hospitals */}
      {subTab === 'gyne' && (
        <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-rose-600" />
                <span>
                  {language === 'bn'
                    ? `নিকটস্থ গাইনি ডাক্তার ও ২৪/৭ ম্যাটারনিটি হাসপাতাল (${location})`
                    : `Nearby Gynecologists & 24/7 Maternity Hospitals (${location})`}
                </span>
              </h3>
              {gyneNotice && <p className="text-[11px] text-amber-800 mt-0.5">{gyneNotice}</p>}
            </div>

            <button
              type="button"
              onClick={() => fetchGynecologists(location)}
              disabled={loadingGyne}
              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingGyne ? 'animate-spin' : ''}`} />
              <span>{language === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
          </div>

          {loadingGyne ? (
            <div className="p-8 text-center text-xs text-slate-500 font-mono">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-rose-600" />
              {language === 'bn'
                ? 'নিকটস্থ স্ত্রী ও প্রসূতি বিশেষজ্ঞ এবং সিজার সুবিধাসহ হাসপাতাল খোঁজা হচ্ছে...'
                : 'Searching nearby Gynecologists & 24/7 Maternity Hospitals...'}
            </div>
          ) : gyneDoctors.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <p>
                {language === 'bn'
                  ? 'আপনার এলাকার গাইনি ও ম্যাটারনিটি হাসপাতাল দেখতে নিচের বাটনে ক্লিক করুন।'
                  : 'Click below to load nearby Gynecologists and 24/7 Maternity centers.'}
              </p>
              <button
                type="button"
                onClick={() => fetchGynecologists(location)}
                className="px-3.5 py-2 bg-rose-600 text-white rounded-xl text-xs font-semibold"
              >
                {language === 'bn' ? 'গাইনি হাসপাতাল খুঁজুন' : 'Search Maternity Care'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {gyneDoctors.map((doc, idx) => {
                const hasPhone = /\d{3,}/.test(doc.phone || '');
                return (
                  <div
                    key={idx}
                    className="p-4 bg-slate-50/70 rounded-xl border border-rose-100 space-y-2 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-slate-900">{doc.name}</span>
                        <span className="px-2 py-0.5 bg-rose-50 text-rose-800 border border-rose-200 rounded text-[10px] font-mono shrink-0">
                          {doc.type}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-teal-700 mt-0.5">{doc.specialty}</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">{doc.address}</p>
                      <p className="text-[10px] font-mono text-slate-500 mt-0.5">Hours: {doc.visiting_hours}</p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70">
                      {hasPhone ? (
                        <a
                          href={`tel:${doc.phone.replace(/[^\d+]/g, '')}`}
                          className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-medium rounded-lg flex items-center justify-center gap-1"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{language === 'bn' ? 'কল করুন' : 'Call Now'}</span>
                        </a>
                      ) : (
                        <a
                          href={`https://www.google.com/search?q=${encodeURIComponent(`${doc.name} ${doc.address} phone`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-medium rounded-lg flex items-center justify-center gap-1"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{language === 'bn' ? 'নম্বর খুঁজুন' : 'Find Phone'}</span>
                        </a>
                      )}
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          doc.maps_query || `${doc.name} ${doc.address}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-medium rounded-lg flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3 text-teal-600" />
                        <span>{language === 'bn' ? 'ম্যাপ' : 'Maps'}</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
