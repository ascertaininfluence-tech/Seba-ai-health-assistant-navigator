'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import MonthlyHealthTracker from '../components/MonthlyHealthTracker';
import HospitalDepartmentsHub from '../components/HospitalDepartmentsHub';
import MaternalHealthHub from '../components/MaternalHealthHub';
import AccountAuthModal from '../components/AccountAuthModal';
import VoiceHealthRobot from '../components/VoiceHealthRobot';
import { useHealthCloud } from '../components/FirebaseAuthProvider';
import {
  Activity,
  ShieldAlert,
  FileText,
  Calendar,
  User,
  MapPin,
  Phone,
  Sparkles,
  RefreshCw,
  Stethoscope,
  Mic,
  MicOff,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  CheckSquare,
  Square,
  Compass,
  Clock,
  Search,
  X,
  Building2,
  Baby,
  Cloud,
  CloudOff,
  Volume2,
  VolumeX
} from 'lucide-react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

interface ZoneData {
  id: string;
  nameBn: string;
  nameEn: string;
  symptoms: { bn: string; en: string }[];
}

interface ProbableCondition {
  condition_name: string;
  icd11_code: string;
  affected_organ: string;
  probability: string;
  epidemiological_context: string;
  clinical_reasoning?: string;
}

interface ConditionSpecificSuggestions {
  category_summary: string;
  immediate_recommendations: string[];
  lifestyle_and_monitoring: string[];
  seasonal_or_preventive_tips: string[];
  when_to_seek_emergency: string[];
}

interface DiagnosisResult {
  language: string;
  condition_category?: 'EMERGENCY' | 'LONG_TERM' | 'SEASONAL' | string;
  condition_category_label?: string;
  condition_specific_suggestions?: ConditionSpecificSuggestions;
  triage_tier: string;
  triage_title: string;
  triage_color: string;
  recommended_specialist?: string;
  first_aid_steps: string[];
  probable_conditions: ProbableCondition[];
  recovery_plan: {
    diet: {
      eat: string[];
      avoid: string[];
      drug_food_warnings: string[];
    };
    natural_remedies: string[];
    routine_and_sleep: {
      sleep_hours: string;
      sleep_posture: string;
      hourly_schedule: string[];
    };
    dos_and_donts: {
      dos: string[];
      donts: string[];
      follow_up_checklist: string[];
    };
  };
  recommended_tests: string[];
  disclaimer: string;
  grounding_sources?: Array<{ web?: { uri?: string; title?: string } }>;
}

interface DoctorItem {
  name: string;
  specialty: string;
  address: string;
  visiting_hours: string;
  phone: string;
  type: string;
  maps_query: string;
}

interface MonthlyRecord {
  date: string;
  score: number;
  triage: string;
  summary: string;
}

const ANATOMICAL_ZONES: ZoneData[] = [
  {
    id: 'head',
    nameBn: '১. মাথা ও স্নায়ুতন্ত্র (Head & Nervous)',
    nameEn: '1. Head & Nervous System',
    symptoms: [
      { bn: 'মাথাব্যথা', en: 'Headache' },
      { bn: 'একপাশে তীব্র মাথাব্যথা (মাইগ্রেন)', en: 'One-sided migraine' },
      { bn: 'মাথা ঘোরানো বা ভার্টিগো', en: 'Vertigo' },
      { bn: 'চোখে ঝাপসা দেখা', en: 'Blurred vision' },
      { bn: 'একটি জিনিস দুটি দেখা (ডাবল ভিশন)', en: 'Double vision' },
      { bn: 'কানে ভোঁ ভোঁ শব্দ (টিনিটাস)', en: 'Tinnitus' },
      { bn: 'কানে ব্যথা বা কম শোনা', en: 'Ear pain/hearing loss' },
      { bn: 'গলা ব্যথা', en: 'Sore throat' },
      { bn: 'ঘাড় শক্ত হয়ে যাওয়া', en: 'Stiff neck' },
      { bn: 'স্মৃতিশক্তি লোপ বা ভুলে যাওয়া', en: 'Memory loss' },
      { bn: 'কথা জড়িয়ে যাওয়া', en: 'Slurred speech' },
      { bn: 'মুখের একপাশ বেঁকে যাওয়া', en: 'Facial drooping' },
      { bn: 'হঠাৎ অজ্ঞান হয়ে যাওয়া', en: 'Fainting' },
      { bn: 'খিঁচুনি হওয়া', en: 'Seizures' },
      { bn: 'নাক দিয়ে রক্ত পড়া বা নাক বন্ধ থাকা', en: 'Nosebleed/congestion' },
      { bn: 'ঘ্রাণ বা স্বাদ না পাওয়া', en: 'Loss of smell/taste' },
      { bn: 'আলো বা শব্দে সংবেদনশীলতা', en: 'Light/sound sensitivity' },
      { bn: 'চোখ লাল হওয়া বা পানি পড়া', en: 'Red/watery eyes' },
      { bn: 'সাইনাসের চাপ বা কপালে ব্যথা', en: 'Sinus pressure' },
      { bn: 'হাঁটার সময় ভারসাম্য হারানো', en: 'Loss of balance' }
    ]
  },
  {
    id: 'chest',
    nameBn: '২. বুক ও শ্বাসতন্ত্র (Chest & Respiratory)',
    nameEn: '2. Chest & Respiratory',
    symptoms: [
      { bn: 'বুকের মাঝখানে বা বাম দিকে ব্যথা', en: 'Central/left chest pain' },
      { bn: 'বাম হাত বা চোয়ালে ছড়ানো ব্যথা', en: 'Pain radiating to arm/jaw' },
      { bn: 'শ্বাসকষ্ট বা দম ফুরিয়ে যাওয়া', en: 'Shortness of breath' },
      { bn: 'চিত হয়ে শুলে শ্বাসকষ্ট (অর্থোপনিয়া)', en: 'Orthopnea' },
      { bn: 'পরিশ্রমে বা হাঁটলে শ্বাসকষ্ট', en: 'Exertional dyspnea' },
      { bn: 'শুকনো কাশি', en: 'Dry cough' },
      { bn: 'কফযুক্ত কাশি', en: 'Productive cough' },
      { bn: 'কাশির সাথে রক্ত যাওয়া', en: 'Coughing blood' },
      { bn: 'অস্বাভাবিক বুক ধড়ফড় করা', en: 'Palpitations' },
      { bn: 'বুকজ্বালা বা এসিড রিফ্লাক্স', en: 'Heartburn/acid reflux' },
      { bn: 'শ্বাস নেওয়ার সময় বুকে শোঁ শোঁ শব্দ', en: 'Wheezing' },
      { bn: 'শ্বাস নিলে বুকে সুঁচ ফোটানো ব্যথা', en: 'Pleuritic sharp chest pain' },
      { bn: 'পাঁজরের হাড়ে স্পর্শ করলে ব্যথা', en: 'Rib tenderness' },
      { bn: 'ঠোঁট বা আঙুলের ডগা নীলচে হয়ে যাওয়া', en: 'Bluish lips/fingers' },
      { bn: 'রাতে ঘুমের মধ্যে হঠাৎ শ্বাসকষ্ট', en: 'Paroxysmal nocturnal dyspnea' },
      { bn: 'গলার স্বর ভেঙে যাওয়া বা বসে যাওয়া', en: 'Hoarseness' },
      { bn: 'খাবার গিলতে কষ্ট বা আটকে যাওয়া', en: 'Dysphagia/food sticking' },
      { bn: 'বুকে ভারী চাপ অনুভব করা', en: 'Heavy chest pressure' },
      { bn: 'বুকে ব্যথার সাথে অতিরিক্ত ঘাম হওয়া', en: 'Chest pain with sweating' },
      { bn: 'সন্ধ্যায় হালকা জ্বর ও দীর্ঘস্থায়ী কাশি', en: 'Evening low fever with cough' }
    ]
  },
  {
    id: 'abdomen',
    nameBn: '৩. পেট ও পরিপাকতন্ত্র (Abdomen & Digestive)',
    nameEn: '3. Abdomen & Digestive',
    symptoms: [
      { bn: 'তলপেটের ডানদিকে ব্যথা', en: 'Right lower abdominal pain' },
      { bn: 'পেটের উপরের ডানদিকে ব্যথা', en: 'Right upper quadrant pain' },
      { bn: 'পেটের উপরের মাঝখানে জ্বালাপোড়া বা গ্যাস্ট্রিক', en: 'Epigastric burning/gastric' },
      { bn: 'পেটের বাম দিকে মোচড়ানো ব্যথা', en: 'Left abdominal cramps' },
      { bn: 'পেট ফাঁপা বা অতিরিক্ত গ্যাস', en: 'Bloating/gas' },
      { bn: 'বমি ভাব বা বমি হওয়া', en: 'Nausea/vomiting' },
      { bn: 'রক্তবমি হওয়া', en: 'Vomiting blood' },
      { bn: 'পাতলা পায়খানা বা ডায়রিয়া', en: 'Diarrhea' },
      { bn: 'কোষ্ঠকাঠিন্য বা শক্ত পায়খানা', en: 'Constipation' },
      { bn: 'জন্ডিস বা চোখ হলুদ হওয়া', en: 'Jaundice/yellow eyes' },
      { bn: 'আলকাতরার মতো কালো পায়খানা', en: 'Black tarry stool' },
      { bn: 'পায়খানায় তাজা লাল রক্ত যাওয়া', en: 'Bright red blood in stool' },
      { bn: 'মলদ্বারে ব্যথা বা পাইলস', en: 'Anal pain/piles' },
      { bn: 'ক্ষুধামন্দা বা অরুচি', en: 'Loss of appetite' },
      { bn: 'খাওয়ার পর পেট ব্যথা', en: 'Post-meal pain' },
      { bn: 'খালি পেটে বা ক্ষুধার সময় পেট ব্যথা', en: 'Hunger pain' },
      { bn: 'পেটে কোনো চাকা বা গোটা অনুভব করা', en: 'Abdominal lump' },
      { bn: 'পেটে পানি জমা বা ফুলে যাওয়া (অ্যাসাইটিস)', en: 'Ascites/fluid swelling' },
      { bn: 'অবিরাম হেঁচকি বা মুখে তিতা স্বাদ', en: 'Persistent hiccups/bitter taste' },
      { bn: 'পায়খানায় আম যাওয়া বা আমাশয়', en: 'Mucus in stool/dysentery' }
    ]
  },
  {
    id: 'kidney',
    nameBn: '৪. কিডনি, মূত্র ও প্রজননতন্ত্র (Kidney, Urinary & Reproductive)',
    nameEn: '4. Kidney, Urinary & Reproductive System',
    symptoms: [
      { bn: 'প্রস্রাবে জ্বালাপোড়া বা ব্যথা', en: 'Burning urination' },
      { bn: 'ঘন ঘন প্রস্রাব হওয়া', en: 'Frequent urination' },
      { bn: 'প্রস্রাবের সাথে রক্ত যাওয়া', en: 'Blood in urine' },
      { bn: 'পিঠের দুপাশে বা কিডনির স্থানে ব্যথা', en: 'Flank/back kidney pain' },
      { bn: 'তলপেটে ভারী ভাব বা চাপ', en: 'Lower abdominal heaviness' },
      { bn: 'প্রস্রাব আটকে যাওয়া বা ফোঁটায় ফোঁটায় পড়া', en: 'Urinary retention/dribbling' },
      { bn: 'প্রস্রাব ধরে রাখতে না পারা', en: 'Urinary incontinence' },
      { bn: 'অতিরিক্ত ফেনাযুক্ত প্রস্রাব', en: 'Foamy urine' },
      { bn: 'প্রস্রাবে তীব্র দুর্গন্ধ', en: 'Foul-smelling urine' },
      { bn: 'সকালে চোখের পাতা ফুলে যাওয়া', en: 'Puffy eyelids in morning' },
      { bn: 'পায়ের গোড়ালি বা পাতা ফুলে যাওয়া', en: 'Swollen ankles/feet' },
      { bn: 'অণ্ডকোষে ব্যথা বা ফুলে যাওয়া', en: 'Testicular pain/swelling' },
      { bn: 'গোপনাঙ্গে চুলকানি বা অস্বাভাবিক স্রাব', en: 'Genital itching/discharge' },
      { bn: 'অনিয়মিত বা অতিরিক্ত মাসিক রক্তস্রাব', en: 'Irregular/heavy periods' },
      { bn: 'মাসিকের সময় তীব্র পেট ব্যথা', en: 'Severe menstrual cramps' },
      { bn: 'স্তনে চাকা অনুভব করা বা ব্যথা', en: 'Breast lump/pain' },
      { bn: 'সহবাসের সময় ব্যথা হওয়া', en: 'Painful intercourse' },
      { bn: 'সন্তান ধারণে সমস্যা বা বন্ধ্যাত্ব', en: 'Infertility issues' },
      { bn: 'ইরেকটাইল ডিসফাংশন বা যৌন দুর্বলতা', en: 'Erectile dysfunction' },
      { bn: 'কোমর থেকে কুঁচকিতে ছড়ানো ব্যথা', en: 'Groin radiating pain' }
    ]
  },
  {
    id: 'bones',
    nameBn: '৫. হাড়, পেশী ও অস্থিসন্ধি (Bones, Muscles & Joints)',
    nameEn: '5. Bones, Muscles & Joints',
    symptoms: [
      { bn: 'কোমরের নিচে ব্যথা', en: 'Lower back pain' },
      { bn: 'কোমর থেকে পায়ে ছড়ানো ব্যথা (সায়াটিকা)', en: 'Sciatica radiating to leg' },
      { bn: 'হাঁটু বা গোড়ালির জয়েন্ট ফুলে যাওয়া', en: 'Swollen knee/ankle joints' },
      { bn: 'সকালে জয়েন্ট শক্ত হয়ে থাকা', en: 'Morning joint stiffness' },
      { bn: 'সারা শরীরে বা পেশীতে ব্যথা', en: 'Generalized body/muscle ache' },
      { bn: 'হাত-পা ঝিনঝিন বা অবশ হয়ে যাওয়া', en: 'Tingling/numbness in limbs' },
      { bn: 'হাঁটাচলা করতে কষ্ট হওয়া', en: 'Difficulty walking' },
      { bn: 'পেশীতে টান বা ক্র্যাম্প', en: 'Muscle cramps' },
      { bn: 'ঘাড় ও কাঁধে ব্যথা', en: 'Neck/shoulder pain' },
      { bn: 'আঙুলের জয়েন্টে ব্যথা বা বাঁকা হয়ে যাওয়া', en: 'Finger joint pain/deformity' },
      { bn: 'পায়ের গোড়ালিতে ব্যথা', en: 'Heel pain' },
      { bn: 'হাঁটু ভাঁজ করলে কটকট শব্দ হওয়া', en: 'Clicking knees' },
      { bn: 'মেরুদণ্ডের মাঝের অংশে ব্যথা', en: 'Mid-back spine pain' },
      { bn: 'পেশীর দুর্বলতা বা শুকিয়ে যাওয়া', en: 'Muscle weakness/wasting' },
      { bn: 'সামান্য আঘাতেই হাড় ভেঙে যাওয়া', en: 'Easy fractures' },
      { bn: 'জয়েন্ট লাল ও গরম হয়ে তীব্র ব্যথা (গাউট)', en: 'Red/hot gouty joint' },
      { bn: 'কব্জি ব্যথা বা আঙুল অবশ হওয়া (কার্পাল টানেল)', en: 'Wrist/carpal tunnel numbness' },
      { bn: 'অনেকক্ষণ দাঁড়িয়ে থাকলে ব্যথা বেড়ে যাওয়া', en: 'Pain on prolonged standing' },
      { bn: 'চোয়ালের জয়েন্টে (TMJ) ব্যথা', en: 'Jaw/TMJ pain' },
      { bn: 'পায়ের তলা জ্বালাপোড়া করা', en: 'Burning feet' }
    ]
  },
  {
    id: 'skin',
    nameBn: '৬. ত্বক, চুল ও নখ (Skin, Hair & Nails)',
    nameEn: '6. Skin, Hair & Nails',
    symptoms: [
      { bn: 'ত্বকে তীব্র চুলকানি', en: 'Severe itching' },
      { bn: 'লাল র‍্যাশ বা চাকা হয়ে ফুলে ওঠা', en: 'Red rash/hives' },
      { bn: 'শুষ্ক ও ফেটে যাওয়া ত্বক', en: 'Dry cracked skin' },
      { bn: 'অতিরিক্ত চুল পড়া', en: 'Excessive hair fall' },
      { bn: 'সহজে না শুকানো ক্ষত বা ঘা', en: 'Non-healing wounds' },
      { bn: 'ত্বকে সাদা দাগ বা শ্বেতী রোগ', en: 'White patches/vitiligo' },
      { bn: 'দাদ বা ছত্রাক সংক্রমণ', en: 'Ringworm fungal rash' },
      { bn: 'ত্বকে ফোসকা বা ফোঁড়া হওয়া', en: 'Blisters/boils' },
      { bn: 'নখ ভঙ্গুর বা বিবর্ণ হয়ে যাওয়া', en: 'Brittle/discolored nails' },
      { bn: 'চামচের মতো দেবে যাওয়া নখ', en: 'Spoon-shaped nails' },
      { bn: 'তিলের আকার বা রঙ পরিবর্তন হওয়া', en: 'Changing moles' },
      { bn: 'মুখে তীব্র ব্রণ হওয়া', en: 'Severe acne' },
      { bn: 'ঘাড় বা বগলের ত্বক কালো ও পুরু হওয়া', en: 'Dark thickened neck skin/acanthosis' },
      { bn: 'রোদে গেলে ত্বকে সংবেদনশীলতা', en: 'Sun sensitivity' },
      { bn: 'হাতের তালু ঘামা বা চামড়া ওঠা', en: 'Sweaty/peeling palms' },
      { bn: 'আঘাত ছাড়াই শরীরে কালশিটে দাগ', en: 'Unexplained bruising' },
      { bn: 'মাথায় অতিরিক্ত খুশকি', en: 'Severe dandruff' },
      { bn: 'ত্বকের কোনো অংশ অবশ হয়ে যাওয়া', en: 'Skin numbness' },
      { bn: 'ঠোঁটের কোণা ফেটে যাওয়া', en: 'Cracked mouth corners' },
      { bn: 'জলবসন্ত বা হামের মতো দাগ', en: 'Chickenpox/measles-like spots' }
    ]
  },
  {
    id: 'blood',
    nameBn: '৭. রক্ত, বিপাক ও এন্ডোক্রাইন (Blood, Metabolism & Endocrine)',
    nameEn: '7. Blood, Metabolism & Endocrine',
    symptoms: [
      { bn: 'দীর্ঘস্থায়ী ক্লান্তি ও দুর্বলতা', en: 'Chronic fatigue' },
      { bn: 'কারণ ছাড়াই ওজন কমে যাওয়া', en: 'Unexplained weight loss' },
      { bn: 'দ্রুত ওজন বেড়ে যাওয়া', en: 'Rapid weight gain' },
      { bn: 'অতিরিক্ত পিপাসা লাগা', en: 'Excessive thirst' },
      { bn: 'হাত ও পা ঠান্ডা হয়ে থাকা', en: 'Cold hands/feet' },
      { bn: 'কাঁপুনি দিয়ে জ্বর আসা', en: 'Fever with chills' },
      { bn: 'সন্ধ্যায় হালকা জ্বর জ্বর ভাব', en: 'Evening low-grade fever' },
      { bn: 'রাতে ঘুমের মধ্যে অতিরিক্ত ঘাম', en: 'Night sweats' },
      { bn: 'গলার সামনে ফুলে যাওয়া (গলগণ্ড/থাইরয়েড)', en: 'Neck swelling/goiter' },
      { bn: 'অতিরিক্ত গরম বা ঠান্ডা অসহ্য লাগা', en: 'Heat/cold intolerance' },
      { bn: 'অতিরিক্ত ক্ষুধা লাগা', en: 'Excessive hunger' },
      { bn: 'গলা বা বগলের গ্রন্থি ফুলে যাওয়া (লিম্ফ নোড)', en: 'Swollen lymph nodes' },
      { bn: 'ত্বক ফ্যাকাসে হওয়া বা রক্তশূন্যতা (অ্যানিমিয়া)', en: 'Pale skin/anemia' },
      { bn: 'মাড়ি বা নাক দিয়ে রক্ত পড়া', en: 'Bleeding gums/nose' },
      { bn: 'নারীদের মুখে অবাঞ্ছিত লোম (পিসিওএস)', en: 'Facial hair in women/PCOS' },
      { bn: 'অতিরিক্ত ঘাম হওয়া', en: 'Excessive sweating' },
      { bn: 'রক্তে সুগার কমে হাত-পা কাঁপা', en: 'Hypoglycemia tremors' },
      { bn: 'ঘন ঘন ইনফেকশন হওয়া', en: 'Frequent infections' },
      { bn: 'হরমোনজনিত মেজাজের পরিবর্তন', en: 'Hormonal mood swings' },
      { bn: 'শরীরের তাপমাত্রা স্বাভাবিকের চেয়ে কম থাকা', en: 'Low body temperature' }
    ]
  },
  {
    id: 'mental',
    nameBn: '৮. মানসিক ও ঘুমের স্বাস্থ্য (Mental & Sleep)',
    nameEn: '8. Mental & Sleep Health',
    symptoms: [
      { bn: 'অনিদ্রা বা রাতে ঘুম না হওয়া', en: 'Insomnia' },
      { bn: 'অতিরিক্ত দুশ্চিন্তা বা উদ্বেগ', en: 'Excessive worry/anxiety' },
      { bn: 'মানসিক অস্থিরতা', en: 'Restlessness' },
      { bn: 'মনোযোগের অভাব', en: 'Poor concentration' },
      { bn: 'দীর্ঘস্থায়ী মন খারাপ বা বিষণ্ণতা', en: 'Persistent sadness/depression' },
      { bn: 'কোনো কিছুতেই আনন্দ বা আগ্রহ না পাওয়া', en: 'Loss of interest/anhedonia' },
      { bn: 'হঠাৎ তীব্র আতঙ্ক বা প্যানিক অ্যাটাক', en: 'Panic attacks' },
      { bn: 'ঘুমে নাক ডাকা বা শ্বাস আটকে যাওয়া', en: 'Snoring/sleep apnea' },
      { bn: 'দিনের বেলায় অতিরিক্ত ঘুম ঘুম ভাব', en: 'Excessive daytime sleepiness' },
      { bn: 'খিটখিটে মেজাজ বা অতিরিক্ত রাগ', en: 'Irritability/anger' },
      { bn: 'নিজেকে মূল্যহীন বা অযোগ্য মনে হওয়া', en: 'Feelings of worthlessness' },
      { bn: 'সামাজিক ভীতি বা উদ্বেগ', en: 'Social anxiety' },
      { bn: 'একই চিন্তা বা কাজ বারবার করা (ওসিডি)', en: 'Repetitive thoughts/OCD' },
      { bn: 'দুঃস্বপ্ন বা ট্রমা ফ্ল্যাশব্যাক', en: 'Nightmares/trauma flashbacks' },
      { bn: 'খাবারের রুচিতে চরম পরিবর্তন', en: 'Extreme appetite changes' },
      { bn: 'তীব্র মানসিক অবসাদ বা বার্নআউট', en: 'Mental burnout' },
      { bn: 'সিদ্ধান্তহীনতা বা দ্বিধাগ্রস্ত থাকা', en: 'Indecisiveness' },
      { bn: 'নিয়ন্ত্রণহীনভাবে কান্না আসা', en: 'Uncontrollable crying' },
      { bn: 'ঘুমের পরও শরীর সতেজ না লাগা', en: 'Unrefreshing sleep' },
      { bn: 'চরম হতাশা বা নিরাশা', en: 'Hopelessness' }
    ]
  }
];

async function safeParseJson(res: Response) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { error: `Server returned status ${res.status}` };
  }
}

function getDefaultRecoveryResult(lang: 'bn' | 'en'): DiagnosisResult {
  if (lang === 'en') {
    return {
      language: 'en',
      condition_category: 'SEASONAL',
      condition_category_label: 'General & Seasonal Preventive Care',
      condition_specific_suggestions: {
        category_summary:
          'Preventive recovery guidance for seasonal wellness, hydration balance, and early symptom monitoring.',
        immediate_recommendations: [
          'Stay hydrated with 8–10 glasses of safe water or oral rehydration fluids daily.',
          'Rest adequately (7–8 hours) if experiencing mild fatigue or weather-shift discomfort.'
        ],
        lifestyle_and_monitoring: [
          'Track resting temperature, blood pressure, and blood sugar in the Monthly Profile tab.',
          'Eat freshly cooked balanced meals and avoid street or stale food during seasonal outbreaks.'
        ],
        seasonal_or_preventive_tips: [
          'Use mosquito protection (nets/repellents) during Dengue season and avoid stagnant water.',
          'Wash hands frequently and wear a mask in crowded places during seasonal flu waves.'
        ],
        when_to_seek_emergency: [
          'Seek immediate ER care (999) for chest pain, severe shortness of breath, sudden weakness, or persistent high fever.'
        ]
      },
      triage_tier: 'MILD',
      triage_title: 'General Wellness & Preventive Recovery Plan',
      triage_color: 'green',
      recommended_specialist: 'General Physician',
      first_aid_steps: [
        'Get adequate rest with at least 7–8 hours of quality sleep every night.',
        'Stay hydrated by drinking 8–10 glasses of clean water or oral fluids daily.'
      ],
      probable_conditions: [
        {
          condition_name: 'General Fatigue & Hydration / Nutritional Imbalance',
          icd11_code: 'MG28',
          affected_organ: 'Systemic / General Health',
          probability: 'MODERATE',
          epidemiological_context: 'Seasonal shifts, workload stress, or mild dehydration can cause temporary fatigue.'
        }
      ],
      recovery_plan: {
        diet: {
          eat: ['Fresh seasonal fruits and leafy greens', 'Lean protein (lentils, fish, eggs)', 'Lemon water, coconut water & light soups'],
          avoid: ['Excessively oily, spicy, or ultra-processed foods', 'Sugary sodas and late-night caffeine'],
          drug_food_warnings: ['Avoid taking NSAID painkillers or antibiotics on an empty stomach without physician advice.']
        },
        natural_remedies: [
          'Warm water with honey and lemon helps soothe mild throat discomfort and supports hydration.',
          'Ginger and tulsi (holy basil) herbal tea supports digestion and mild respiratory comfort.'
        ],
        routine_and_sleep: {
          sleep_hours: '7–8 hours of uninterrupted sleep',
          sleep_posture: 'Side-lying posture with supportive pillow',
          hourly_schedule: [
            '07:00 AM - Warm water hydration & 10 minutes light stretching',
            '02:00 PM - Balanced nutritious lunch & 15 minutes rest',
            '07:00 PM - Light evening walk & reduced screen exposure',
            '10:30 PM - Wind down for deep restorative sleep'
          ]
        },
        dos_and_donts: {
          dos: ['Do 20–30 minutes of light walking daily', 'Eat balanced meals on a consistent schedule'],
          donts: ['Avoid smoking or unprescribed self-medication', 'Avoid skipping meals or sleep'],
          follow_up_checklist: [
            'Monitor resting blood pressure and pulse',
            'Track daily water intake (2.5L+)',
            'Consult a BMDC-registered physician if symptoms persist > 48 hours'
          ]
        }
      },
      recommended_tests: ['Complete Blood Count (CBC)', 'Fasting Blood Sugar', 'Serum Electrolytes'],
      disclaimer: 'This is a general preventive recovery plan. Run a symptom checkup for personalized guidance or consult a physician.'
    };
  }

  return {
    language: 'bn',
    condition_category: 'SEASONAL',
    condition_category_label: 'সাধারণ ও মৌসুমি প্রতিরোধমূলক পরামর্শ',
    condition_specific_suggestions: {
      category_summary:
        'ঋতু পরিবর্তন, পানিশূন্যতা ও প্রাথমিক উপসর্গ নিয়ন্ত্রণে সাধারণ প্রতিরোধমূলক ও সুস্থতা নির্দেশিকা।',
      immediate_recommendations: [
        'দিনে অন্তত ৮-১০ গ্লাস বিশুদ্ধ পানি বা ওরস্যালাইন/ডাবের পানি পান করুন।',
        'হালকা ক্লান্তি বা মৌসুমি অস্বস্তি হলে পর্যাপ্ত (৭-৮ ঘণ্টা) বিশ্রাম নিন।'
      ],
      lifestyle_and_monitoring: [
        'মাসিক প্রোফাইল ট্যাবে নিয়মিত রক্তচাপ, সুগার ও শরীরের তাপমাত্রা রেকর্ড করুন।',
        'টাটকা ঘরে তৈরি সুষম খাবার গ্রহণ করুন এবং বাইরের খোলা বা বাসি খাবার এড়িয়ে চলুন।'
      ],
      seasonal_or_preventive_tips: [
        'ডেঙ্গু মৌসুমে মশারি ব্যবহার করুন ও বাড়ির আশেপাশে জমে থাকা পানি পরিষ্কার রাখুন।',
        'মৌসুমি ফ্লু বা সর্দি-কাশির সময় নিয়মিত হাত ধোয়া ও ভিড়ে মাস্ক ব্যবহার করুন।'
      ],
      when_to_seek_emergency: [
        'বুকে ব্যথা, তীব্র শ্বাসকষ্ট, হঠাৎ অজ্ঞান হওয়া বা ৪৮ ঘণ্টার বেশি উচ্চ জ্বর থাকলে দ্রুত জরুরি বিভাগে (৯৯৯) যোগাযোগ করুন।'
      ]
    },
    triage_tier: 'MILD',
    triage_title: 'সাধারণ স্বাস্থ্য পরিচর্যা ও প্রতিরোধমূলক রিকভারি প্ল্যান',
    triage_color: 'green',
    recommended_specialist: 'General Physician',
    first_aid_steps: [
      'পর্যাপ্ত বিশ্রাম নিন ও প্রতিদিন অন্তত ৭-৮ ঘণ্টা ঘুমান।',
      'হাইড্রেটেড থাকতে দিনে ৮-১০ গ্লাস বিশুদ্ধ পানি পান করুন।'
    ],
    probable_conditions: [
      {
        condition_name: 'সাধারণ ক্লান্তি ও পুষ্টি ভারসাম্যহীনতা',
        icd11_code: 'MG28',
        affected_organ: 'সার্বক্ষণিক শরীর',
        probability: 'MODERATE',
        epidemiological_context: 'ঋতু পরিবর্তন ও কর্মব্যস্ততার কারণে সাময়িক ক্লান্তি হতে পারে।'
      }
    ],
    recovery_plan: {
      diet: {
        eat: ['তাজা ফলমূল ও শাকসবজি', 'প্রোটিনসমৃদ্ধ খাবার (ডাল, মাছ, ডিম)', 'লেবুর শরবত ও ডাবের পানি'],
        avoid: ['অতিরিক্ত তেল-মসলাযুক্ত ও প্রক্রিয়াজাত খাবার', 'সোডা ও অতিরিক্ত ক্যাফেইন'],
        drug_food_warnings: ['খালি পেটে অ্যান্টিবায়োটিক বা ভারী পেইনকিলার সেবন করা থেকে বিরত থাকুন।']
      },
      natural_remedies: [
        'কুসুম গরম পানিতে মধু ও লেবুর রস মিশিয়ে পান করুন।',
        'আদা ও তুলসি পাতার চা গলার অস্বস্তি দূর করতে সাহায্য করে।'
      ],
      routine_and_sleep: {
        sleep_hours: '৭ থেকে ৮ ঘণ্টা গভীর রাত জাগা ছাড়া',
        sleep_posture: 'ডান বা বাম পাশে কাত হয়ে ঘুমানো উপকারী',
        hourly_schedule: [
          'সকাল ৭:০০ - হালকা কুসুম গরম পানি পান ও হালকা স্ট্রেচিং',
          'দুপুর ২:০০ - সুষম পুষ্টিকর দুপুরের খাবার ও ১৫ মিনিট বিশ্রাম',
          'সন্ধ্যা ৭:০০ - হালকা হাঁটা ও স্ক্রিন টাইম কমানো',
          'রাত ১০:৩০ - ঘুমানোর প্রস্তুতি ও আরামদায়ক পরিবেশ'
        ]
      },
      dos_and_donts: {
        dos: ['নিয়মিত হালকা ব্যায়াম বা হাঁটা', 'সময়মতো স্বাস্থ্যসম্মত খাবার গ্রহণ'],
        donts: ['ধূমপান ও ডাক্তারের পরামর্শ ছাড়া ওষুধ সেবন', 'অতিরিক্ত মানসিক দুশ্চিন্তা'],
        follow_up_checklist: [
          'রক্তচাপ ও নাড়ির গতি পরীক্ষা করুন',
          'প্রতিদিনের পানির পরিমাণ ট্র্যাক করুন',
          'উপসর্গ ৪৮ ঘণ্টার বেশি থাকলে রেজিস্টার্ড ডাক্তারের পরামর্শ নিন'
        ]
      }
    },
    recommended_tests: ['Complete Blood Count (CBC)', 'Fasting Blood Sugar', 'Serum Electrolytes'],
    disclaimer: 'এটি একটি সাধারণ প্রতিরোধমূলক রিকভারি প্ল্যান। আপনার নির্দিষ্ট লক্ষণ অনুযায়ী পরামর্শ পেতে চেকআপ ট্যাবে বিশ্লেষণ করুন।'
  };
}

function buildSymptomFallbackDiagnosis(
  symptomText: string,
  lang: 'bn' | 'en',
  severity: number
): DiagnosisResult {
  const q = symptomText.toLowerCase();
  const isBn = lang === 'bn';

  if (/chest|heart|breath|শ্বাস|বুক|হৃদ|ধড়ফড়|ধড়ফড়|চাপ/.test(q)) {
    return {
      language: lang,
      condition_category: 'EMERGENCY',
      condition_category_label: isBn ? 'জরুরি কার্ডিয়াক ও শ্বাসতন্ত্রের সতর্কতা' : 'Urgent Cardiac & Respiratory Caution',
      condition_specific_suggestions: {
        category_summary: isBn
          ? `আপনার লিখিত উপসর্গ ("${symptomText}") বুক বা শ্বাসতন্ত্রের সাথে সম্পর্কিত। দ্রুত চিকিৎসকের মূল্যায়ন প্রয়োজন।`
          : `Your reported symptoms ("${symptomText}") involve the chest or breathing and need prompt clinical evaluation.`,
        immediate_recommendations: isBn
          ? ['সব ধরনের শারীরিক পরিশ্রম বন্ধ করে সোজা বা আধশোয়া অবস্থায় বিশ্রাম নিন।', 'শ্বাসকষ্ট বা বুকে চাপ বাড়লে সাথে সাথে নিকটস্থ জরুরি বিভাগে বা ৯৯৯-এ যোগাযোগ করুন।']
          : ['Stop exertion immediately and rest upright or semi-reclined.', 'Call emergency services (999) or go to the nearest ER if pain or breathlessness worsens.'],
        lifestyle_and_monitoring: isBn
          ? ['রক্তচাপ ও পালস/অক্সিজেন (SpO2) পর্যবেক্ষণ করুন।', 'ভারী খাবার ও ধূমপান সম্পূর্ণ এড়িয়ে চলুন।']
          : ['Monitor blood pressure, pulse, and oxygen saturation if available.', 'Avoid heavy meals and any smoke exposure.'],
        seasonal_or_preventive_tips: isBn
          ? ['ধূলাবালি ও ঠান্ডা বাতাস এড়িয়ে চলুন।']
          : ['Avoid cold drafts, dust, and allergens.'],
        when_to_seek_emergency: isBn
          ? ['বাম হাত, পিঠ বা চোয়ালে ব্যথা ছড়ালে, অতিরিক্ত ঘাম হলে বা ঠোঁট নীল হলে তৎক্ষণাৎ জরুরি হাসপাতালে যান।']
          : ['Go to the ER immediately for pain radiating to arm/jaw, cold sweats, or bluish lips.'],
      },
      triage_tier: severity >= 7 ? 'EMERGENCY' : 'SPECIALIST',
      triage_title: isBn ? '🚨 দ্রুত চিকিৎসক / জরুরি বিভাগ পরামর্শ' : '🚨 Urgent Physician / ER Evaluation Recommended',
      triage_color: severity >= 7 ? 'red' : 'orange',
      recommended_specialist: 'Cardiologist',
      first_aid_steps: isBn
        ? ['শান্তভাবে বসে বা ৪৫° হেলান দিয়ে শ্বাস নিন।', 'টাইট জামাকাপড় ঢিলা করে দিন এবং দ্রুত ইসিজি (ECG) করান।']
        : ['Sit upright calmly and loosen tight clothing.', 'Arrange an urgent ECG and clinical evaluation.'],
      probable_conditions: [
        {
          condition_name: isBn ? 'বুক ব্যথা / শ্বাসকষ্ট বা কার্ডিও-রেসপিরেটরি সমস্যা' : 'Acute Chest Discomfort / Cardiopulmonary Evaluation Needed',
          icd11_code: 'MD30',
          affected_organ: isBn ? 'হৃৎপিণ্ড ও ফুসফুস' : 'Heart & Lungs',
          probability: 'HIGH',
          epidemiological_context: isBn ? 'এটি কার্ডিয়াক, ফুসফুস বা তীব্র অ্যাসিড রিফ্লাক্সের কারণে হতে পারে—সঠিক পরীক্ষার জন্য ECG জরুরি।' : 'Can stem from cardiac, pulmonary, or severe reflux causes; ECG rules out acute cardiac events.',
        },
      ],
      recovery_plan: {
        diet: {
          eat: isBn ? ['হালকা ও সহজপাচ্য খাবার', 'পর্যাপ্ত কুসুম গরম পানি'] : ['Light, easily digestible meals', 'Warm water hydration'],
          avoid: isBn ? ['অতিরিক্ত চর্বিযুক্ত ও ভাজাপোড়া খাবার', 'ক্যাফেইন, কোমল পানীয় ও ধূমপান'] : ['Greasy/fried foods', 'Caffeine, soda, and smoking'],
          drug_food_warnings: isBn ? ['নিজের ইচ্ছায় কোনো পেইনকিলার বা স্টেরয়েড খাবেন না।'] : ['Do not take unprescribed painkillers or steroids.'],
        },
        natural_remedies: isBn
          ? ['ধীরে ধীরে লম্বা শ্বাস-প্রশ্বাস নিন (৪-৭-৮ ব্রিদিং)।', 'ভাপ নেওয়া (যদি নাক বা বুক বন্ধ ভাব থাকে)।']
          : ['Slow paced breathing exercises to ease panic.', 'Warm steam inhalation if nasal/airway congestion is present.'],
        routine_and_sleep: {
          sleep_hours: isBn ? '৭-৮ ঘণ্টা বিশ্রাম (উঁচু বালিশে)' : '7–8 hours rest with head elevated',
          sleep_posture: isBn ? 'মাথা ও বুক সামান্য উঁচু রেখে বাম পাশে বা চিত হয়ে' : 'Head and upper chest elevated on extra pillow',
          hourly_schedule: isBn
            ? ['প্রতি ১ ঘণ্টা - শ্বাসকষ্ট ও নাড়ির গতি খেয়াল করুন', 'খাবারের পর - অন্তত ২ ঘণ্টা শুয়ে থাকবেন না']
            : ['Hourly - Monitor breathing comfort and pulse', 'Post-meal - Stay upright for at least 2 hours'],
        },
        dos_and_donts: {
          dos: isBn ? ['দ্রুত ECG ও ডাক্তারের পরামর্শ নিন'] : ['Get an ECG and physician evaluation promptly'],
          donts: isBn ? ['সিঁড়ি ভাঙা বা ভারী কাজ একদমই করবেন না'] : ['Avoid climbing stairs or heavy physical exertion'],
          follow_up_checklist: isBn
            ? ['১২-লিড ইসিজি (12-Lead ECG) করানো', 'রক্তচাপ ও অক্সিজেন লেভেল নোট করা']
            : ['Complete 12-Lead ECG', 'Log blood pressure and SpO2'],
        },
      },
      recommended_tests: ['12-Lead ECG', 'Troponin-I', 'Chest X-Ray', 'SpO2 Monitoring'],
      disclaimer: getDefaultRecoveryResult(lang).disclaimer,
    };
  }

  if (/গ্যাস|পেট|বমি|ডায়রিয়া|অ্যাসিড|এসিড|stomach|gastric|acid|abdom|nausea|vomit|diarrh|ulcer|পেটে/.test(q)) {
    return {
      language: lang,
      condition_category: 'SEASONAL',
      condition_category_label: isBn ? 'পরিপাকতন্ত্র ও গ্যাস্ট্রিক পরিচর্যা' : 'Digestive & Gastric Care',
      condition_specific_suggestions: {
        category_summary: isBn
          ? `আপনার লিখিত উপসর্গ ("${symptomText}") পেট ও পরিপাকতন্ত্রের সমস্যার ইঙ্গিত দেয়।`
          : `Your symptoms ("${symptomText}") point toward digestive irritation or acid reflux.`,
        immediate_recommendations: isBn
          ? ['অল্প অল্প করে বারবার খাবার খান ও খালি পেটে থাকবেন না।', 'বমি বা পাতলা পায়খানা থাকলে প্রতিবার ওরস্যালাইন (ORS) পান করুন।']
          : ['Eat small, frequent meals and avoid fasting for long hours.', 'Sip Oral Rehydration Solution (ORS) if experiencing vomiting or loose stools.'],
        lifestyle_and_monitoring: isBn
          ? ['খাবারের সাথে সাথে শুয়ে পড়বেন না (কমপক্ষে ২ ঘণ্টা অপেক্ষা করুন)।']
          : ['Do not lie down immediately after meals (wait at least 2 hours).'],
        seasonal_or_preventive_tips: isBn
          ? ['বাইরের খোলা খাবার, বাসি খাবার ও দূষিত পানি এড়িয়ে চলুন।']
          : ['Avoid street food, stale meals, and unfiltered water.'],
        when_to_seek_emergency: isBn
          ? ['রক্তবমি, আলকাতরার মতো কালো পায়খানা, বা তলপেটের ডানদিকে অসহ্য ব্যথা হলে দ্রুত জরুরি হাসপাতালে যান।']
          : ['Seek emergency care for vomiting blood, black tarry stools, or severe right lower abdominal pain.'],
      },
      triage_tier: severity >= 8 ? 'SPECIALIST' : 'ACUTE',
      triage_title: isBn ? '⏳ পরিপাকতন্ত্রের যত্ন ও চিকিৎসকের পরামর্শ' : '⏳ Digestive Care & Physician Review',
      triage_color: severity >= 8 ? 'orange' : 'yellow',
      recommended_specialist: 'Gastroenterologist',
      first_aid_steps: isBn
        ? ['১ গ্লাস কুসুম গরম পানি বা ওরস্যালাইন ধীরে ধীরে পান করুন।', 'ঝাল, তেল-মসলাযুক্ত ও ভাজাপোড়া খাবার সম্পূর্ণ বন্ধ রাখুন।']
        : ['Sip clean water or ORS slowly.', 'Pause all spicy, oily, and fried foods immediately.'],
      probable_conditions: [
        {
          condition_name: isBn ? 'গ্যাস্ট্রাইটিস / অ্যাসিড রিফ্লাক্স (GERD) বা অজীর্ণতা' : 'Acute Gastritis / Acid Reflux (GERD)',
          icd11_code: 'DA42',
          affected_organ: isBn ? 'পাকস্থলী ও অন্ননালী' : 'Stomach & Esophagus',
          probability: 'HIGH',
          epidemiological_context: isBn ? 'অনিয়মিত খাবার, অতিরিক্ত তেল-মসলা বা ব্যথানাশক ওষুধের কারণে এটি হয়ে থাকে।' : 'Commonly triggered by irregular meals, spicy food, or NSAID painkillers.',
        },
      ],
      recovery_plan: {
        diet: {
          eat: isBn ? ['নরম ভাত, পাতলা ডাল ও কাঁচকলার ঝোল', 'কলা, ওটস, পেঁপে ও ডাবের পানি', 'টক দই (সহ্য হলে)'] : ['Soft rice, plain lentils, boiled vegetables', 'Banana, papaya, oats, coconut water', 'Plain yogurt if tolerated'],
          avoid: isBn ? ['ঝাল, তেলে ভাজা, ফাস্টফুড ও অতিরিক্ত চা-কফি', 'কোমল পানীয় ও দুধ-চিনি যুক্ত খাবার'] : ['Spicy/fried foods, fast food, strong tea/coffee', 'Carbonated sodas and heavy dairy'],
          drug_food_warnings: isBn ? ['গ্যাস্ট্রিকের ব্যথায় ভুলেও ব্যথানাশক (NSAID যেমন ডাইক্লোফেনাক/ন্যাপ্রোক্সেন) খাবেন না।'] : ['Strictly avoid NSAID painkillers which worsen stomach lining irritation.'],
        },
        natural_remedies: isBn
          ? ['মৌরি বা জিরা ভেজানো পানি পেট ফাঁপা কমাতে সাহায্য করে।', 'আদা-মধু মিশ্রিত হালকা গরম পানি বমি ভাব কমায়।']
          : ['Fennel or cumin-infused water helps relieve bloating.', 'Mild ginger tea helps settle nausea.'],
        routine_and_sleep: {
          sleep_hours: isBn ? '৭-৮ ঘণ্টা বিশ্রাম' : '7–8 hours restful sleep',
          sleep_posture: isBn ? 'বাম পাশে কাত হয়ে মাথা সামান্য উঁচু রেখে ঘুমান (অ্যাসিড রিফ্লাক্স কমায়)' : 'Sleep on left side with head slightly elevated',
          hourly_schedule: isBn
            ? ['সকাল - হালকা নাস্তা ও পর্যাপ্ত পানি', 'দুপুর - অল্প করে সহজপাচ্য খাবার', 'রাত ৮টার মধ্যে - হালকা রাতের খাবার']
            : ['Morning - Light breakfast and hydration', 'Afternoon - Light balanced meal', 'Before 8 PM - Early light dinner'],
        },
        dos_and_donts: {
          dos: isBn ? ['নিয়মিত নির্দিষ্ট সময়ে অল্প অল্প করে খান'] : ['Eat small meals on a regular schedule'],
          donts: isBn ? ['খালি পেটে চা-কফি খাবেন না', 'খাবারের পরপরই শোবেন না'] : ['Never drink tea/coffee on an empty stomach', 'Do not lie down right after eating'],
          follow_up_checklist: isBn
            ? ['রোগের তীব্রতা না কমলে গ্যাস্ট্রোএন্টারোলজিস্ট দেখান', 'পায়খানার রঙ ও বমি পর্যবেক্ষণ করুন']
            : ['Consult a Gastroenterologist if pain persists > 48h', 'Monitor stool color and hydration'],
        },
      },
      recommended_tests: ['H. pylori Stool/Breath Test', 'Ultrasonography of Whole Abdomen', 'CBC & SGPT'],
      disclaimer: getDefaultRecoveryResult(lang).disclaimer,
    };
  }

  if (/জ্বর|ডেঙ্গু|সর্দি|কাশি|গলা|fever|dengue|cough|cold|flu|throat|typhoid/.test(q)) {
    return {
      language: lang,
      condition_category: 'SEASONAL',
      condition_category_label: isBn ? 'মৌসুমি জ্বর ও শ্বাসযন্ত্রের সংক্রমণ পরিচর্যা' : 'Seasonal Fever & Viral Care',
      condition_specific_suggestions: {
        category_summary: isBn
          ? `আপনার লিখিত উপসর্গ ("${symptomText}") মৌসুমি ভাইরাল জ্বর, ডেঙ্গু বা শ্বাসযন্ত্রের সংক্রমণের সাথে সামঞ্জস্যপূর্ণ।`
          : `Your symptoms ("${symptomText}") align with seasonal viral fever, flu, or vector-borne fever.`,
        immediate_recommendations: isBn
          ? ['তাপমাত্রা ১০০°F ছাড়ালে কেবল প্যারাসিটামল (ডাক্তারের নির্ধারিত মাত্রায়) এবং শরীর স্পঞ্জিং করুন।', 'দিনে ২.৫–৩ লিটার তরল (ডাবের পানি, স্যুপ, ওরস্যালাইন, ফলের রস) পান করুন।']
          : ['Use paracetamol for high fever and sponge with lukewarm water.', 'Drink 2.5–3L fluids daily (water, ORS, coconut water, warm soups).'],
        lifestyle_and_monitoring: isBn
          ? ['প্রতি ৬ ঘণ্টায় জ্বর মেপে নোট রাখুন এবং পর্যাপ্ত বিশ্রাম নিন।']
          : ['Record body temperature every 6 hours and prioritize full rest.'],
        seasonal_or_preventive_tips: isBn
          ? ['বাংলাদেশে ডেঙ্গু ও চিকুনগুনিয়ার ঝুঁকি থাকায় মশারির ভেতরে ঘুমান।']
          : ['Sleep under a mosquito net to prevent dengue spread and re-infection.'],
        when_to_seek_emergency: isBn
          ? ['নাক/দাঁতের মাড়ি দিয়ে রক্ত পড়লে, পেটে তীব্র ব্যথা, ক্রমাগত বমি, বা প্লাটিলেট দ্রুত কমলে তৎক্ষণাৎ হাসপাতালে যান।']
          : ['Seek urgent ER care for bleeding gums/nose, severe abdominal pain, persistent vomiting, or extreme lethargy.'],
      },
      triage_tier: severity >= 7 ? 'SPECIALIST' : 'ACUTE',
      triage_title: isBn ? '⏳ জ্বর ও সংক্রমণ পর্যবেক্ষণ (রক্ত পরীক্ষা প্রয়োজন)' : '⏳ Fever & Infection Monitoring (Lab Check Advised)',
      triage_color: severity >= 7 ? 'orange' : 'yellow',
      recommended_specialist: 'Medicine Specialist',
      first_aid_steps: isBn
        ? ['কুসুম গরম পানিতে কাপড় ভিজিয়ে কপাল ও শরীর মুছে দিন।', 'পূর্ণ বিশ্রাম ও তরল খাবার গ্রহণ বাড়িয়ে দিন।']
        : ['Use lukewarm sponging for high fever.', 'Rest completely and maintain steady fluid intake.'],
      probable_conditions: [
        {
          condition_name: isBn ? 'ভাইরাল জ্বর / ডেঙ্গু / শ্বাসতন্ত্রের সংক্রমণ' : 'Acute Viral Fever / Dengue Suspect / URI',
          icd11_code: '1D2Z',
          affected_organ: isBn ? 'সারা শরীর ও শ্বাসতন্ত্র' : 'Systemic / Upper Respiratory Tract',
          probability: 'HIGH',
          epidemiological_context: isBn ? 'বাংলাদেশের আবহাওয়ায় ভাইরাল ফ্লু, ডেঙ্গু বা টাইফয়েড জ্বর সাধারণ—৩ দিনের বেশি জ্বর থাকলে CBC ও Dengue NS1 পরীক্ষা জরুরি।' : 'Common seasonally; CBC and Dengue NS1 test are advised if fever lasts > 48 hours.',
        },
      ],
      recovery_plan: {
        diet: {
          eat: isBn ? ['ডাবের পানি, পেঁপে, কমলা, মাল্টা ও ভিটামিন-সি যুক্ত ফল', 'পাতলা খিচুড়ি, মুরগির স্যুপ ও প্রোটিনযুক্ত সহজপাচ্য খাবার'] : ['Coconut water, papaya, citrus fruits', 'Soft khichuri, chicken/vegetable broth, boiled eggs'],
          avoid: isBn ? ['ঠান্ডা পানীয়, আইসক্রিম ও অতিরিক্ত তৈলাক্ত খাবার'] : ['Cold drinks, ice cream, and heavy fried items'],
          drug_food_warnings: isBn ? ['ডেঙ্গু সন্দেহ হলে অ্যাসপিরিন বা NSAID (যেমন আইবুপ্রোফেন/ডাইক্লোফেনাক) একদমই খাবেন না; কেবল প্যারাসিটামল নিরাপদ।'] : ['Avoid Aspirin or NSAIDs (Ibuprofen/Diclofenac) during fever until Dengue is ruled out.'],
        },
        natural_remedies: isBn
          ? ['তুলসি পাতা ও আদা ফুটিয়ে হালকা গরম চা পান করুন।', 'গলা ব্যথা বা কাশিতে কুসুম গরম লবণ-পানিতে গার্গল করুন।']
          : ['Tulsi and ginger herbal tea soothes cough and throat irritation.', 'Warm salt-water gargle eases sore throat.'],
        routine_and_sleep: {
          sleep_hours: isBn ? '৮-৯ ঘণ্টা বিশ্রাম ও ঘুম' : '8–9 hours full rest',
          sleep_posture: isBn ? 'আরামদায়ক ভঙ্গিতে ও মশারির ভেতরে' : 'Comfortable posture inside mosquito net',
          hourly_schedule: isBn
            ? ['সকাল - তাপমাত্রা মাপা ও ওরস্যালাইন/লেবুর শরবত', 'দুপুর - পুষ্টিকর স্যুপ ও ২ ঘণ্টা বিশ্রাম', 'রাত - লবণ-পানির গার্গল ও ঘুম']
            : ['Morning - Check temperature & ORS/hydration', 'Afternoon - Warm soup & rest', 'Night - Gargle & early sleep'],
        },
        dos_and_donts: {
          dos: isBn ? ['৪৮ ঘণ্টার মধ্যে জ্বর না কমলে CBC ও Dengue NS1 টেস্ট করান'] : ['Do CBC & Dengue NS1 if fever continues past 48h'],
          donts: isBn ? ['ডাক্তারের প্রেসক্রিপশন ছাড়া অ্যান্টিবায়োটিক খাবেন না'] : ['Never self-medicate with antibiotics'],
          follow_up_checklist: isBn
            ? ['প্রতি ৬ ঘণ্টায় জ্বর চার্ট তৈরি করা', 'প্রস্রাবের পরিমাণ স্বাভাবিক আছে কিনা দেখা']
            : ['Track fever chart every 6 hours', 'Ensure normal urine output'],
        },
      },
      recommended_tests: ['Complete Blood Count (CBC)', 'Dengue NS1 Antigen', 'Blood Culture / Widal (if >4 days)'],
      disclaimer: getDefaultRecoveryResult(lang).disclaimer,
    };
  }

  return {
    language: lang,
    condition_category: severity >= 8 ? 'EMERGENCY' : 'SEASONAL',
    condition_category_label: isBn
      ? `লিখিত উপসর্গ ভিত্তিক প্রাথমিক নির্দেশিকা`
      : `Symptom-Based Clinical Support Guide`,
    condition_specific_suggestions: {
      category_summary: isBn
        ? `আপনার বর্ণিত সমস্যা ("${symptomText}") বিশ্লেষণ করে প্রাথমিক করণীয়, খাদ্যাভ্যাস, প্রাকৃতিক সমাধান ও সতর্কতা নিচে দেওয়া হলো।`
        : `Initial clinical guidance, diet, natural remedies, and red-flag precautions tailored for "${symptomText}".`,
      immediate_recommendations: isBn
        ? ['শারীরিক বিশ্রাম নিন এবং পর্যাপ্ত বিশুদ্ধ পানি পান করুন।', 'তীব্রতা বাড়লে বা ৪৮ ঘণ্টায় না কমলে রেজিস্টার্ড চিকিৎসকের পরামর্শ নিন।']
        : ['Rest well and stay adequately hydrated.', 'Consult a licensed physician if symptoms worsen or persist beyond 48 hours.'],
      lifestyle_and_monitoring: isBn
        ? ['রক্তচাপ, তাপমাত্রা ও উপসর্গের সময়কাল নিয়মিত নোট করুন।']
        : ['Track blood pressure, temperature, and symptom frequency.'],
      seasonal_or_preventive_tips: isBn
        ? ['সুষম পুষ্টিকর খাবার গ্রহণ ও পরিষ্কার-পরিচ্ছন্নতা বজায় রাখুন।']
        : ['Maintain balanced nutrition, hygiene, and regular sleep cycles.'],
      when_to_seek_emergency: isBn
        ? ['শ্বাসকষ্ট, বুকে ব্যথা, অজ্ঞান হয়ে যাওয়া বা অতিরিক্ত রক্তক্ষরণ হলে জরুরি সেবা ৯৯৯-এ কল করুন।']
        : ['Seek emergency ER care (999) for chest pain, severe shortness of breath, fainting, or heavy bleeding.'],
    },
    triage_tier: severity >= 8 ? 'SPECIALIST' : 'ACUTE',
    triage_title: isBn
      ? `🩺 "${symptomText}" — প্রাথমিক মূল্যায়ন ও সমাধান`
      : `🩺 "${symptomText}" — Initial Evaluation & Care Guide`,
    triage_color: severity >= 8 ? 'orange' : 'yellow',
    recommended_specialist: 'General Physician',
    first_aid_steps: isBn
      ? ['কষ্টের স্থানে অতিরিক্ত চাপ বা পরিশ্রম দেবেন না।', 'বিশুদ্ধ পানি ও সহজপাচ্য খাবার গ্রহণ করুন এবং উপসর্গ নোট করুন।']
      : ['Avoid straining the affected area.', 'Hydrate well, eat light meals, and log symptom progression.'],
    probable_conditions: [
      {
        condition_name: isBn ? `${symptomText} — ক্লিনিক্যাল মূল্যায়ন প্রযোজ্য` : `${symptomText} — Clinical Evaluation Suggested`,
        icd11_code: 'MG2Y',
        affected_organ: isBn ? 'উপসর্গ সংশ্লিষ্ট অঙ্গ' : 'Symptom-Related System',
        probability: 'MODERATE',
        epidemiological_context: isBn
          ? 'বয়স, তীব্রতা ও স্থায়িত্ব অনুযায়ী একজন জেনারেল ফিজিশিয়ান বা সংশ্লিষ্ট বিশেষজ্ঞের সরাসরি পরীক্ষা নিশ্চিত নির্ণয়ে সহায়তা করবে।'
          : 'Direct physician examination based on duration and severity will confirm the underlying cause.',
      },
    ],
    recovery_plan: {
      diet: {
        eat: isBn ? ['তাজা মৌসুমি ফলমূল ও সবজি', 'পর্যাপ্ত পানি, ডাল ও সহজপাচ্য প্রোটিন'] : ['Fresh fruits and cooked vegetables', 'Clean water, lentils, and light protein'],
        avoid: isBn ? ['অতিরিক্ত তেল-ঝাল, প্রক্রিয়াজাত খাবার ও কোমল পানীয়'] : ['Greasy, ultra-processed food and sugary sodas'],
        drug_food_warnings: isBn ? ['চিকিৎসকের পরামর্শ ছাড়া অ্যান্টিবায়োটিক বা শক্তিশালী ব্যথানাশক খাবেন না।'] : ['Do not take unprescribed antibiotics or heavy painkillers.'],
      },
      natural_remedies: isBn
        ? ['হালকা কুসুম গরম পানি পান ও ৪-৭-৮ ব্রিদিং ব্যায়াম শরীরের অস্বস্তি কমাতে সাহায্য করে।', 'পর্যাপ্ত বিশ্রাম শরীরের নিজস্ব রোগ প্রতিরোধ ক্ষমতা বাড়ায়।']
        : ['Warm hydration and 4-7-8 breathing reduce physical stress.', 'Consistent rest supports natural tissue recovery.'],
      routine_and_sleep: {
        sleep_hours: isBn ? '৭-৮ ঘণ্টা নিরবচ্ছিন্ন ঘুম' : '7–8 hours uninterrupted sleep',
        sleep_posture: isBn ? 'আরামদায়ক ও মেরুদণ্ড সোজা রেখে শোয়া' : 'Comfortable neutral spine sleeping posture',
        hourly_schedule: isBn
          ? ['সকাল - হালকা নাস্তা ও পানি পান', 'দুপুর - সুষম খাবার ও ১৫ মিনিট বিশ্রাম', 'রাত - সময়মতো ঘুম ও উপসর্গ পর্যবেক্ষণ']
          : ['Morning - Light breakfast and hydration', 'Afternoon - Balanced lunch and short rest', 'Night - Early sleep and symptom check'],
      },
      dos_and_donts: {
        dos: isBn ? ['লক্ষণগুলো বিস্তারিত লিখে ডাক্তারকে দেখান', 'পর্যাপ্ত পানি ও বিশ্রাম নিশ্চিত করুন'] : ['Write down symptom details for your doctor', 'Maintain hydration and adequate rest'],
        donts: isBn ? ['অবস্থা খারাপ হলে অপেক্ষা করবেন না', 'অপ্রমাণিত ওষুধ বা স্টেরয়েড খাবেন না'] : ['Do not delay care if symptoms worsen', 'Avoid unverified medications'],
        follow_up_checklist: isBn
          ? ['আগামী ২৪-৪৮ ঘণ্টা লক্ষণের পরিবর্তন লক্ষ্য করা', 'প্রয়োজনে নিকটস্থ ডাক্তার খোঁজা']
          : ['Monitor symptom trend over next 24–48 hours', 'Consult a nearby physician if unresolved'],
      },
    },
    recommended_tests: ['Complete Blood Count (CBC)', 'Fasting Blood Glucose', 'Routine Urine Analysis'],
    disclaimer: getDefaultRecoveryResult(lang).disclaimer,
  };
}

export default function SmartHealthNavigator() {
  const {
    user,
    isCloudSynced,
    syncStatus,
    userProfile,
    saveUserProfile,
    saveDiagnosisRecord,
  } = useHealthCloud();

  const [language, setLanguage] = useState<'bn' | 'en'>('bn');
  const [activeTab, setActiveTab] = useState<'checkup' | 'departments' | 'maternal' | 'profile' | 'care'>('checkup');
  const [careSubTab, setCareSubTab] = useState<'recovery' | 'doctors'>('recovery');
  const [accountModalOpen, setAccountModalOpen] = useState<boolean>(false);

  // Patient Profile state backed by FirebaseAuthProvider (Firestore when signed in, localStorage in Guest mode)
  const [ageDraft, setAgeDraft] = useState<string | null>(null);
  const age = ageDraft !== null ? Math.min(120, Math.max(1, parseInt(ageDraft, 10) || 1)) : userProfile.age || 34;
  const gender = userProfile.gender || 'Male';
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(true);

  // Location state backed by userProfile
  const location = userProfile.location || 'Noakhali, Bangladesh';
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(false);
  const [manualCity, setManualCity] = useState<string>('');
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // Module 2 Checkup state
  const [selectedZone, setSelectedZone] = useState<ZoneData>(ANATOMICAL_ZONES[0]);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [symptomSearch, setSymptomSearch] = useState<string>('');
  const [severity, setSeverity] = useState<number>(5);
  const [conditionFocus, setConditionFocus] = useState<'auto' | 'emergency' | 'long_term' | 'seasonal'>('auto');
  const [symptomDuration, setSymptomDuration] = useState<string>('1-3 days');
  const [customSymptom, setCustomSymptom] = useState<string>('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [voiceTarget, setVoiceTarget] = useState<'search' | 'custom' | null>(null);
  const [voiceInterim, setVoiceInterim] = useState<string>('');
  const [voiceToast, setVoiceToast] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [quadrant, setQuadrant] = useState<string>('Epigastric (Stomach/Acid)');

  const [loadingDiagnosis, setLoadingDiagnosis] = useState<boolean>(false);
  const [diagnosisResult, setDiagnosisResult] = useState<DiagnosisResult | null>(null);
  const [isFallbackResult, setIsFallbackResult] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  // Module 4 Recovery coach sub-tab & direct condition-based recovery generator
  const [recoveryTab, setRecoveryTab] = useState<'diet' | 'remedies' | 'routine' | 'dos'>('diet');
  const [recoveryQueryInput, setRecoveryQueryInput] = useState<string>('');
  const [loadingRecoveryPlan, setLoadingRecoveryPlan] = useState<boolean>(false);
  const [recoveryPlanError, setRecoveryPlanError] = useState<string | null>(null);
  const [activeAnalyzedCondition, setActiveAnalyzedCondition] = useState<string | null>(null);

  // Breathing timer state
  const [breathingActive, setBreathingActive] = useState<boolean>(false);
  const [breathingSeconds, setBreathingSeconds] = useState<number>(0);

  // Module 5 Doctors finder state
  const [doctorsList, setDoctorsList] = useState<DoctorItem[]>([]);
  const [doctorSources, setDoctorSources] = useState<Array<{ web?: { uri?: string; title?: string } }>>([]);
  const [loadingDoctors, setLoadingDoctors] = useState<boolean>(false);
  const [doctorsError, setDoctorsError] = useState<string | null>(null);
  const [doctorsNotice, setDoctorsNotice] = useState<string | null>(null);
  const [doctorLocationInput, setDoctorLocationInput] = useState<string>('');
  const [doctorFilter, setDoctorFilter] = useState<'all' | 'specialists' | 'public' | 'diagnostic'>('all');
  const [lastFetchedQuery, setLastFetchedQuery] = useState<string>('');

  // Monthly profile history state
  const [monthlyRecords, setMonthlyRecords] = useState<MonthlyRecord[]>([]);

  // Follow-up checklist state (Module 4)
  const [checklistState, setChecklistState] = useState<{ [key: string]: boolean }>({});

  const fetchNearbyDoctors = useCallback(async (locQuery: string, specialtyQuery = 'General Physician') => {
    setLoadingDoctors(true);
    setDoctorsError(null);
    setDoctorsNotice(null);
    try {
      const res = await fetch(
        `/api/doctors?location=${encodeURIComponent(locQuery)}&specialty=${encodeURIComponent(specialtyQuery)}`
      );
      const data = await safeParseJson(res);
      if (!res.ok) {
        setDoctorsError(data.error || 'Failed to retrieve nearby medical facilities.');
        setDoctorsNotice(null);
        setDoctorsList([]);
      } else {
        const resolved = typeof data.resolved_location === 'string' && data.resolved_location.trim()
          ? data.resolved_location.trim()
          : locQuery;
        if (resolved !== locQuery) {
          void saveUserProfile({ location: resolved });
        }
        setDoctorsList(Array.isArray(data.doctors) ? data.doctors : []);
        setDoctorSources(Array.isArray(data.grounding_sources) ? data.grounding_sources : []);
        setDoctorsNotice(typeof data.notice === 'string' && data.notice.trim() ? data.notice.trim() : null);
        setLastFetchedQuery(`${resolved}::${specialtyQuery}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error while searching doctors.';
      setDoctorsError(msg);
      setDoctorsNotice(null);
    } finally {
      setLoadingDoctors(false);
    }
  }, [saveUserProfile]);


  // Geolocation detection without throwing/logging native GeolocationPositionError or using window.alert
  const handleDetectLocation = () => {
    setIsDetectingLocation(true);
    setLocationNotice(null);
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          const coordsLoc = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
          void saveUserProfile({ location: coordsLoc });
          setIsDetectingLocation(false);
          setLocationNotice(null);
          setLastFetchedQuery('');
          if (activeTab === 'care' && careSubTab === 'doctors') {
            fetchNearbyDoctors(coordsLoc, diagnosisResult?.recommended_specialist || 'General Physician');
          }
        },
        () => {
          setIsDetectingLocation(false);
          setLocationNotice(
            language === 'bn'
              ? 'জিপিএস অনুমতি পাওয়া যায়নি। নিচে শহরের নাম লিখুন।'
              : 'GPS permission unavailable. Enter your city manually.'
          );
        },
        { timeout: 8000 }
      );
    } else {
      setIsDetectingLocation(false);
      setLocationNotice(
        language === 'bn'
          ? 'ব্রাউজারে জিপিএস সমর্থিত নয়। শহরের নাম লিখুন।'
          : 'Geolocation not supported. Enter city manually.'
      );
    }
  };

  const handleManualCitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCity.trim()) {
      const city = manualCity.trim();
      void saveUserProfile({ location: city });
      setManualCity('');
      setLocationNotice(null);
      setLastFetchedQuery('');
      if (activeTab === 'care' && careSubTab === 'doctors') {
        fetchNearbyDoctors(city, diagnosisResult?.recommended_specialist || 'General Physician');
      }
    }
  };

  const handleDoctorTabLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (doctorLocationInput.trim()) {
      const city = doctorLocationInput.trim();
      void saveUserProfile({ location: city });
      setDoctorLocationInput('');
      setLocationNotice(null);
      fetchNearbyDoctors(city, diagnosisResult?.recommended_specialist || 'General Physician');
    }
  };

  const toggleSymptom = (symptomText: string) => {
    if (selectedSymptoms.includes(symptomText)) {
      setSelectedSymptoms(selectedSymptoms.filter((s) => s !== symptomText));
    } else {
      setSelectedSymptoms([...selectedSymptoms, symptomText]);
    }
  };

  const showVoiceToast = useCallback((message: string) => {
    setVoiceToast(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setVoiceToast(null);
    }, 5000);
  }, []);

  const speakText = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'bn' ? 'bn-BD' : 'en-US';
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [language]);

  const stopSpeaking = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopVoiceInput = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setVoiceTarget(null);
    setVoiceInterim('');
  }, []);

  const handleVoiceInput = (target: 'search' | 'custom') => {
    // Toggle off if already recording for this field
    if (voiceTarget === target) {
      stopVoiceInput();
      return;
    }

    // Stop any previous active session cleanly
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }

    if (typeof window === 'undefined') return;

    const speechWindow = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRecognitionCtor = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      showVoiceToast(
        language === 'bn'
          ? 'আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়। অনুগ্রহ করে লক্ষণগুলো টাইপ করে লিখুন।'
          : 'Voice input is not supported in this browser. Please type your symptoms manually.'
      );
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      recognition.continuous = target === 'custom';
      recognition.interimResults = true;

      recognition.onstart = () => {
        setVoiceTarget(target);
        setVoiceInterim('');
        setVoiceToast(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const transcriptText = res?.[0]?.transcript || '';
          if (res.isFinal) {
            finalTranscript += transcriptText;
          } else {
            interimTranscript += transcriptText;
          }
        }

        if (target === 'custom') {
          if (finalTranscript.trim()) {
            const clean = finalTranscript.trim();
            setCustomSymptom((prev) => (prev.trim() ? `${prev.trim()} ${clean}` : clean));
          }
          setVoiceInterim(interimTranscript.trim());
        } else {
          const queryText = (finalTranscript || interimTranscript).trim();
          if (queryText) {
            setSymptomSearch(queryText);
          }
          setVoiceInterim(interimTranscript.trim());
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        const errCode = event?.error || '';
        setVoiceTarget(null);
        setVoiceInterim('');

        if (errCode === 'aborted') return;

        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          const inIframe = typeof window !== 'undefined' && window.self !== window.top;
          showVoiceToast(
            inIframe
              ? language === 'bn'
                ? 'প্রিভিউ ফ্রেম (iframe) থেকে মাইক্রোফোন ব্লক হয়েছে। নিচের লিংকে ক্লিক করে নতুন ট্যাবে অ্যাপ খুলুন অথবা ব্রাউজার সেটিংস থেকে Microphone Allow করুন।'
                : 'Microphone is blocked inside the preview iframe. Open the app in a new tab below or allow Microphone in browser settings.'
              : language === 'bn'
                ? 'মাইক্রোফোন ব্যবহারের অনুমতি পাওয়া যায়নি। ব্রাউজারের Lock আইকন থেকে Microphone Allow করুন।'
                : 'Microphone permission was denied. Allow Microphone in browser site settings.'
          );
        } else if (errCode === 'no-speech') {
          showVoiceToast(
            language === 'bn'
              ? 'কোনো কথা শোনা যায়নি। মাইক্রোফোনের কাছে পরিষ্কারভাবে বলুন অথবা টাইপ করুন।'
              : 'No speech was detected. Please speak clearly or type manually.'
          );
        } else {
          showVoiceToast(
            language === 'bn'
              ? 'ভয়েস ইনপুটে সমস্যা হয়েছে। অনুগ্রহ করে লক্ষণগুলো টাইপ করে লিখুন।'
              : 'Voice recognition encountered an issue. Please type your symptoms manually.'
          );
        }
      };

      recognition.onend = () => {
        setVoiceTarget((prev) => (prev === target ? null : prev));
        setVoiceInterim('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setVoiceTarget(null);
      setVoiceInterim('');
      showVoiceToast(
        language === 'bn'
          ? 'ভয়েস ইনপুট চালু করা যায়নি। অনুগ্রহ করে লক্ষণগুলো টাইপ করে লিখুন।'
          : 'Could not start voice input. Please type your symptoms manually.'
      );
    }
  };

  const handleRunDiagnosis = async () => {
    if (selectedSymptoms.length === 0 && !customSymptom.trim() && !imageFile) {
      setErrorMsg(
        language === 'bn'
          ? 'অনুগ্রহ করে অন্তত একটি লক্ষণ নির্বাচন করুন অথবা সার্চ/ভয়েস বক্সে আপনার সমস্যা লিখুন বা বলুন।'
          : 'Please select at least one symptom, describe your issue in the search box, or upload an image.'
      );
      return;
    }

    setLoadingDiagnosis(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append('language', language);
      formData.append('age', age.toString());
      formData.append('gender', gender);
      formData.append('location', location);
      formData.append(
        'zone',
        selectedSymptoms.length > 0
          ? `${selectedZone.nameEn}${selectedZone.id === 'abdomen' ? ` [9-Quadrant: ${quadrant}]` : ''}`
          : 'Auto-Detect from Patient Symptoms'
      );
      formData.append('symptoms', JSON.stringify(selectedSymptoms));
      formData.append('severity', severity.toString());
      formData.append('condition_category_hint', conditionFocus);
      formData.append('duration', symptomDuration);
      formData.append('custom_symptom', customSymptom);
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const res = await fetch('/api/diagnose', {
        method: 'POST',
        body: formData,
      });

      const data = await safeParseJson(res);
      if (!res.ok) {
        throw new Error(data.error || 'Diagnosis failed');
      }

      const parsedDiag = data as DiagnosisResult;
      setDiagnosisResult(parsedDiag);
      setIsFallbackResult(false);
      setChecklistState({});

      const computedScore =
        parsedDiag.triage_tier === 'EMERGENCY' ? 45 : parsedDiag.triage_tier === 'SPECIALIST' ? 65 : 85;
      const primaryCondition = parsedDiag.probable_conditions?.[0]?.condition_name || 'General Health Check';

      setMonthlyRecords((prev) => [
        {
          date: new Date().toLocaleDateString(),
          score: computedScore,
          triage: parsedDiag.triage_title,
          summary: primaryCondition
        },
        ...prev
      ]);

      void saveDiagnosisRecord({
        id: `anat_${Date.now()}`,
        sourceType: 'anatomical',
        title: primaryCondition,
        subtitle: language === 'bn' ? selectedZone.nameBn : selectedZone.nameEn,
        triageTier: parsedDiag.triage_tier || 'SELF_CARE',
        triageTitle: parsedDiag.triage_title || '',
        score: computedScore,
        symptomsSummary: [...selectedSymptoms, customSymptom].filter(Boolean).join(', '),
        icd11Codes: (parsedDiag.probable_conditions || [])
          .map((c) => c.icd11_code)
          .filter(Boolean)
          .slice(0, 6),
        recommendedSpecialist: parsedDiag.recommended_specialist || '',
        clinicalSummary: parsedDiag.probable_conditions?.[0]?.clinical_reasoning || '',
        recommendedTests: (parsedDiag.recommended_tests || []).slice(0, 10),
        createdAtLabel: new Date().toLocaleDateString(),
      });

      setLastFetchedQuery('');
      setActiveAnalyzedCondition(
        [...selectedSymptoms, customSymptom.trim()].filter(Boolean).join(', ') || primaryCondition
      );
      setTimeout(() => {
        const el = document.getElementById('diagnosis-results');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Error occurred during clinical analysis.';
      setErrorMsg(errText);
      const combinedQuery = [...selectedSymptoms, customSymptom.trim()].filter(Boolean).join(', ') || selectedZone.nameEn;
      const fallbackDiag = buildSymptomFallbackDiagnosis(combinedQuery, language, severity);
      setDiagnosisResult(fallbackDiag);
      setIsFallbackResult(true);
      setActiveAnalyzedCondition(combinedQuery);
      setChecklistState({});
      setTimeout(() => {
        const el = document.getElementById('diagnosis-results');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    } finally {
      setLoadingDiagnosis(false);
    }
  };

  const handleGenerateRecoveryForCondition = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) {
      setRecoveryPlanError(
        language === 'bn'
          ? 'অনুগ্রহ করে রোগের নাম বা উপসর্গ লিখুন (যেমন: জ্বর, গ্যাস্ট্রিক, ডায়াবেটিস)।'
          : 'Please enter a disease or symptoms (e.g., fever, gastric, diabetes).'
      );
      return;
    }

    setCareSubTab('recovery');
    setActiveTab('care');
    setLoadingRecoveryPlan(true);
    setRecoveryPlanError(null);

    try {
      const formData = new FormData();
      formData.append('language', language);
      formData.append('age', age.toString());
      formData.append('gender', gender);
      formData.append('location', location);
      formData.append('zone', 'Auto-Detect from Patient Symptoms');
      formData.append('symptoms', JSON.stringify([]));
      formData.append('severity', '5');
      formData.append('condition_category_hint', 'auto');
      formData.append('duration', symptomDuration);
      formData.append('custom_symptom', trimmed);

      const res = await fetch('/api/diagnose', {
        method: 'POST',
        body: formData,
      });

      const data = await safeParseJson(res);
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate recovery plan');
      }

      const parsedDiag = data as DiagnosisResult;
      setDiagnosisResult(parsedDiag);
      setIsFallbackResult(false);
      setActiveAnalyzedCondition(trimmed);
      setChecklistState({});
      setLastFetchedQuery('');
    } catch (err) {
      setRecoveryPlanError(
        err instanceof Error ? err.message : 'Error occurred while generating recovery plan.'
      );
      setDiagnosisResult(buildSymptomFallbackDiagnosis(trimmed, language, 5));
      setIsFallbackResult(true);
      setActiveAnalyzedCondition(trimmed);
      setChecklistState({});
    } finally {
      setLoadingRecoveryPlan(false);
    }
  };

  // Breathing timer logic (4-7-8 = 19s cycle)
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (breathingActive) {
      timer = setInterval(() => {
        setBreathingSeconds((prev) => (prev + 1) % 19);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [breathingActive]);

  const getBreathingState = () => {
    if (!breathingActive) return { phase: 'ready', count: 0 };
    if (breathingSeconds < 4) {
      return { phase: 'inhale', count: 4 - breathingSeconds };
    } else if (breathingSeconds < 11) {
      return { phase: 'hold', count: 11 - breathingSeconds };
    } else {
      return { phase: 'exhale', count: 19 - breathingSeconds };
    }
  };

  const bState = getBreathingState();

  const filteredDoctors = doctorsList.filter((doc) => {
    const typeLower = (doc.type || '').toLowerCase();
    const specLower = (doc.specialty || '').toLowerCase();
    const nameLower = (doc.name || '').toLowerCase();
    if (doctorFilter === 'specialists') {
      return typeLower.includes('specialist') || typeLower.includes('private') || (specLower.includes('specialist') && !typeLower.includes('diagnostic') && !typeLower.includes('public'));
    }
    if (doctorFilter === 'public') {
      return typeLower.includes('public') || nameLower.includes('sadar') || nameLower.includes('medical college') || nameLower.includes('general hospital');
    }
    if (doctorFilter === 'diagnostic') {
      return typeLower.includes('diagnostic') || nameLower.includes('diagnostic') || nameLower.includes('pathology');
    }
    return true;
  });

  const t = {
    bn: {
      appName: 'AI HEALTH ASSISTANT',
      tagline: 'AI স্বাস্থ্য সহায়ক (Bangladesh & Global)',
      tabCheckup: 'রোগ নির্ণয়',
      tabDepartments: 'হাসপাতাল বিভাগ',
      tabMaternal: 'মাতৃস্বাস্থ্য',
      tabProfile: 'মাসিক প্রোফাইল',
      tabCare: 'সুস্থতা ও ডাক্তার',
      ageLabel: 'বয়স',
      genderLabel: 'লিঙ্গ',
      gpsBtn: 'জিপিএস',
      manualPlaceholder: 'শহর লিখুন (যেমন: ঢাকা, নোয়াখালী)',
      zoneTitle: '৮-অঞ্চলের অ্যানাটমিক্যাল বডি ম্যাপ',
      zoneSubtitle: 'শারীরিক চিত্র বা কার্ড থেকে সমস্যার অংশ নির্বাচন করুন',
      severityLabel: 'সমস্যার তীব্রতা (১ থেকে ১০):',
      customPlaceholder: 'অন্যান্য লক্ষণ লিখুন (Custom Symptom Input)...',
      voiceBtn: 'ভয়েস ইনপুট',
      uploadLabel: 'ত্বকের র‍্যাশ বা রিপোর্টের ছবি আপলোড (ঐচ্ছিক)',
      diagnoseBtn: 'AI দিয়ে সম্পূর্ণ রোগ বিশ্লেষণ করুন',
      analyzingText: 'দ্রুত এআই রোগ বিশ্লেষণ করছে...',
      breathingInhale: '৪ সেকেন্ড ধীরে ধীরে শ্বাস নিন...',
      breathingHold: '৭ সেকেন্ড শ্বাস ধরে রাখুন...',
      breathingExhale: '৮ সেকেন্ড ধীরে ধীরে শ্বাস ছাড়ুন...',
      disclaimer: 'সতর্কতা: এটি এআই ভিত্তিক ক্লিনিক্যাল ডিসিশন সাপোর্ট সহকারী। এটি কোনো রেজিস্টার্ড চিকিৎসকের প্রেসক্রিপশন বা চূড়ান্ত চিকিৎসার বিকল্প নয় (BMDC অনুমোদিত ডাক্তারের পরামর্শ নিন)।'
    },
    en: {
      appName: 'AI HEALTH ASSISTANT',
      tagline: 'Clinical Health Checkup & Diagnostic System',
      tabCheckup: 'Checkup',
      tabDepartments: 'Departments',
      tabMaternal: 'Pregnancy',
      tabProfile: 'Monthly Profile',
      tabCare: 'Care & Doctors',
      ageLabel: 'Age',
      genderLabel: 'Gender',
      gpsBtn: 'GPS',
      manualPlaceholder: 'Enter city (e.g. Dhaka, Noakhali)',
      zoneTitle: '8-Zone Anatomical Body Mapper',
      zoneSubtitle: 'Click on the body diagram or region card below',
      severityLabel: 'Pain / Severity Level (1 to 10):',
      customPlaceholder: 'Custom Symptom Input (Describe unlisted symptoms)...',
      voiceBtn: 'Voice Input',
      uploadLabel: 'Upload Skin Rash or Lab Report Image (Optional)',
      diagnoseBtn: 'Analyze with AI',
      analyzingText: 'Fast AI analyzing your symptoms...',
      breathingInhale: 'Inhale slowly for 4 seconds...',
      breathingHold: 'Hold breath for 7 seconds...',
      breathingExhale: 'Exhale slowly for 8 seconds...',
      disclaimer: 'Disclaimer: This is an AI clinical support assistant and not a substitute for a BMDC-registered physician or local medical board.'
    }
  }[language];

  const selectZoneById = (id: string) => {
    const found = ANATOMICAL_ZONES.find((z) => z.id === id);
    if (found) {
      setSelectedZone(found);
      setSymptomSearch('');
    }
  };

  const filteredZoneSymptoms = selectedZone.symptoms.filter((s) => {
    const q = symptomSearch.trim().toLowerCase();
    if (!q) return true;
    return s.bn.toLowerCase().includes(q) || s.en.toLowerCase().includes(q);
  });

  const renderDiagnosisPlanView = (activeDiag: DiagnosisResult) => {
    const summarySpeechText = [
      activeDiag.triage_title,
      ...(activeDiag.first_aid_steps || []),
      ...(activeDiag.recovery_plan?.natural_remedies || []),
    ].join('. ');

    return (
      <div className="space-y-5">
        {isFallbackResult && errorMsg && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2 flex-1 min-w-[200px]">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <span className="font-bold">
                  {language === 'bn'
                    ? 'সার্ভার ব্যস্ত থাকায় প্রাথমিক ক্লিনিক্যাল গাইড দেখানো হচ্ছে: '
                    : 'Showing instant clinical fallback guide while AI server is busy: '}
                </span>
                <span className="opacity-85">{errorMsg}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRunDiagnosis}
              disabled={loadingDiagnosis}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-semibold text-[11px] inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDiagnosis ? 'animate-spin' : ''}`} />
              <span>{language === 'bn' ? 'পুনরায় AI চেষ্টা করুন' : 'Retry AI'}</span>
            </button>
          </div>
        )}

        {/* 4-Tier Color-Coded Triage Output Banner */}
        <div
          className={`p-5 rounded-2xl border shadow-sm ${
            activeDiag.triage_color === 'red'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : activeDiag.triage_color === 'orange'
              ? 'bg-orange-50 border-orange-200 text-orange-900'
              : activeDiag.triage_color === 'yellow'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <div>
                <h3 className="font-bold text-sm sm:text-base">{activeDiag.triage_title}</h3>
                <p className="text-[11px] font-mono uppercase tracking-wider opacity-80">
                  Tier: {activeDiag.triage_tier}
                  {activeDiag.recommended_specialist ? ` · ${activeDiag.recommended_specialist}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => (isSpeaking ? stopSpeaking() : speakText(summarySpeechText))}
                className="px-2.5 py-1.5 bg-white/85 hover:bg-white rounded-xl text-[11px] font-semibold border border-current/15 inline-flex items-center gap-1 transition-colors"
              >
                {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>
                  {isSpeaking
                    ? language === 'bn'
                      ? 'থামুন'
                      : 'Stop'
                    : language === 'bn'
                      ? 'শুনুন'
                      : 'Listen'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('care');
                  setCareSubTab('doctors');
                  fetchNearbyDoctors(location, activeDiag.recommended_specialist || 'General Physician');
                }}
                className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-teal-400" />
                <span>{language === 'bn' ? 'ডাক্তার খুঁজুন' : 'Find Doctor'}</span>
              </button>
            </div>
          </div>

          {activeDiag.first_aid_steps?.length > 0 && (
            <ul className="mt-2.5 space-y-1 text-xs list-disc list-inside">
              {activeDiag.first_aid_steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          )}
          {activeDiag.recommended_tests?.length > 0 && (
            <div className="mt-3 pt-3 border-t border-current/15">
              <div className="text-[11px] font-bold mb-1.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'প্রস্তাবিত ল্যাব টেস্ট:' : 'Suggested Pre-Visit Lab Tests:'}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeDiag.recommended_tests.map((test, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 bg-white/80 rounded-lg text-[11px] font-mono font-semibold border border-current/15"
                  >
                    {test}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Condition-Based Suggestions Card (Emergency / Long-Term / Seasonal) */}
        {activeDiag.condition_specific_suggestions && (
          <div
            className={`rounded-2xl p-5 border shadow-sm space-y-3 ${
              activeDiag.condition_category === 'EMERGENCY'
                ? 'bg-rose-50/90 border-rose-200'
                : activeDiag.condition_category === 'LONG_TERM'
                  ? 'bg-sky-50/90 border-sky-200'
                  : 'bg-amber-50/70 border-amber-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wide ${
                    activeDiag.condition_category === 'EMERGENCY'
                      ? 'bg-rose-600 text-white'
                      : activeDiag.condition_category === 'LONG_TERM'
                        ? 'bg-sky-700 text-white'
                        : 'bg-amber-600 text-white'
                  }`}
                >
                  {activeDiag.condition_category === 'EMERGENCY'
                    ? language === 'bn'
                      ? '🚨 জরুরি অবস্থা (Emergency)'
                      : '🚨 Emergency Condition'
                    : activeDiag.condition_category === 'LONG_TERM'
                      ? language === 'bn'
                        ? '🩺 দীর্ঘমেয়াদী রোগ (Long-Term)'
                        : '🩺 Long-Term / Chronic'
                      : language === 'bn'
                        ? '🌦️ মৌসুমি ও সংক্রামক (Seasonal)'
                        : '🌦️ Seasonal / Acute'}
                </span>
                {activeDiag.condition_category_label && (
                  <span className="text-xs font-bold text-slate-900">
                    {activeDiag.condition_category_label}
                  </span>
                )}
              </div>
            </div>

            <p className="text-xs text-slate-800 leading-relaxed font-medium">
              {activeDiag.condition_specific_suggestions.category_summary}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {activeDiag.condition_specific_suggestions.immediate_recommendations?.length > 0 && (
                <div className="p-3 bg-white/90 rounded-xl border border-slate-200/80 space-y-1.5">
                  <div className="font-bold text-teal-900">
                    {language === 'bn' ? 'তাৎক্ষণিক করণীয় (Immediate Actions):' : 'Immediate Recommendations:'}
                  </div>
                  <ul className="list-disc list-inside text-slate-700 space-y-1">
                    {activeDiag.condition_specific_suggestions.immediate_recommendations.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeDiag.condition_specific_suggestions.lifestyle_and_monitoring?.length > 0 && (
                <div className="p-3 bg-white/90 rounded-xl border border-slate-200/80 space-y-1.5">
                  <div className="font-bold text-sky-900">
                    {language === 'bn' ? 'পর্যবেক্ষণ ও জীবনযাপন (Monitoring & Care):' : 'Monitoring & Care:'}
                  </div>
                  <ul className="list-disc list-inside text-slate-700 space-y-1">
                    {activeDiag.condition_specific_suggestions.lifestyle_and_monitoring.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeDiag.condition_specific_suggestions.seasonal_or_preventive_tips?.length > 0 && (
                <div className="p-3 bg-white/90 rounded-xl border border-slate-200/80 space-y-1.5">
                  <div className="font-bold text-amber-900">
                    {language === 'bn' ? 'প্রতিরোধমূলক পরামর্শ (Preventive Tips):' : 'Seasonal / Preventive Tips:'}
                  </div>
                  <ul className="list-disc list-inside text-slate-700 space-y-1">
                    {activeDiag.condition_specific_suggestions.seasonal_or_preventive_tips.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeDiag.condition_specific_suggestions.when_to_seek_emergency?.length > 0 && (
                <div className="p-3 bg-rose-100/70 rounded-xl border border-rose-200 space-y-1.5">
                  <div className="font-bold text-rose-900">
                    {language === 'bn' ? 'কখন জরুরি হাসপাতালে যাবেন (Red Flags):' : 'When to Seek Emergency ER:'}
                  </div>
                  <ul className="list-disc list-inside text-rose-900 space-y-1">
                    {activeDiag.condition_specific_suggestions.when_to_seek_emergency.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Probable Conditions List */}
        <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-3">
          <h4 className="font-bold text-xs uppercase text-slate-700 tracking-wider">
            {language === 'bn' ? 'সম্ভাব্য রোগ ও ক্লিনিক্যাল বিশ্লেষণ (ICD-11):' : 'Probable Conditions (ICD-11):'}
          </h4>
          <div className="space-y-2.5">
            {activeDiag.probable_conditions?.map((c, idx) => (
              <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{c.condition_name}</span>
                  <span className="px-2 py-0.5 bg-teal-100 text-teal-800 rounded font-mono text-[10px] shrink-0">
                    ICD-11: {c.icd11_code}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600">
                  {language === 'bn' ? 'আক্রান্ত অঙ্গ:' : 'Organ:'} <strong>{c.affected_organ}</strong> ·{' '}
                  {language === 'bn' ? 'সম্ভাবনা:' : 'Probability:'}{' '}
                  <strong className={c.probability === 'HIGH' ? 'text-rose-600' : 'text-amber-600'}>
                    {c.probability}
                  </strong>
                </div>
                <p className="text-[11px] text-slate-700 leading-relaxed">{c.epidemiological_context}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Module 4: 4-Tab Structured Recovery Plan */}
        <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-100">
            <div className="text-xs font-bold text-slate-900">
              {language === 'bn' ? '৪-ধাপের পূর্ণাঙ্গ রিকভারি গাইড' : '4-Part Holistic Recovery Plan'}
            </div>
            <div className="text-[11px] font-medium text-teal-700">
              {activeDiag.probable_conditions?.[0]?.condition_name}
            </div>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setRecoveryTab('diet')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg shrink-0 ${
                recoveryTab === 'diet' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {language === 'bn' ? '🥗 খাদ্যাভ্যাস (Diet)' : '🥗 Diet Plan'}
            </button>
            <button
              type="button"
              onClick={() => setRecoveryTab('remedies')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg shrink-0 ${
                recoveryTab === 'remedies' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {language === 'bn' ? '🌱 প্রাকৃতিক সমাধান (Remedies)' : '🌱 Natural Remedies'}
            </button>
            <button
              type="button"
              onClick={() => setRecoveryTab('routine')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg shrink-0 ${
                recoveryTab === 'routine' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {language === 'bn' ? '⏰ রুটিন ও ব্রিদিং (Routine)' : '⏰ Routine & Breathing'}
            </button>
            <button
              type="button"
              onClick={() => setRecoveryTab('dos')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg shrink-0 ${
                recoveryTab === 'dos' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {language === 'bn' ? '⚠️ করণীয় ও বর্জনীয়' : "⚠️ Do's & Don'ts"}
            </button>
          </div>

          {recoveryTab === 'diet' && activeDiag.recovery_plan?.diet && (
            <div className="p-4 bg-slate-50 rounded-xl text-xs space-y-3">
              <div>
                <div className="font-bold text-emerald-700 mb-1">
                  {language === 'bn' ? 'যা খাবেন (Foods to Eat):' : 'Foods to Eat:'}
                </div>
                <ul className="list-disc list-inside text-slate-700 space-y-1">
                  {activeDiag.recovery_plan.diet.eat?.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="pt-2">
                <div className="font-bold text-rose-700 mb-1">
                  {language === 'bn' ? 'যা বর্জন করবেন (Foods to Avoid):' : 'Foods to Avoid:'}
                </div>
                <ul className="list-disc list-inside text-slate-700 space-y-1">
                  {activeDiag.recovery_plan.diet.avoid?.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              {activeDiag.recovery_plan.diet.drug_food_warnings?.length > 0 && (
                <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-900 text-[11px]">
                  <strong>Drug-Food Interaction Warning:</strong>{' '}
                  {activeDiag.recovery_plan.diet.drug_food_warnings.join(', ')}
                </div>
              )}
            </div>
          )}

          {recoveryTab === 'remedies' && (
            <div className="p-4 bg-slate-50 rounded-xl text-xs space-y-2">
              <div className="font-bold text-teal-700 mb-1">
                {language === 'bn' ? 'প্রাকৃতিক ও ঘরোয়া সমাধান (Natural Remedies):' : 'Natural & Home Remedies:'}
              </div>
              <ul className="space-y-1.5 text-slate-700">
                {activeDiag.recovery_plan?.natural_remedies?.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {recoveryTab === 'routine' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500">Recommended Sleep</span>
                  <div className="font-bold text-slate-800 mt-0.5">
                    {activeDiag.recovery_plan?.routine_and_sleep?.sleep_hours}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500">Ideal Sleeping Posture</span>
                  <div className="font-bold text-slate-800 mt-0.5">
                    {activeDiag.recovery_plan?.routine_and_sleep?.sleep_posture}
                  </div>
                </div>
              </div>

              {activeDiag.recovery_plan?.routine_and_sleep?.hourly_schedule?.length > 0 && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-teal-600" />
                    <span>
                      {language === 'bn' ? 'দৈনিক রিকভারি সময়সূচী (Daily Schedule):' : 'Daily Recovery Schedule:'}
                    </span>
                  </div>
                  <ul className="space-y-1 text-slate-700">
                    {activeDiag.recovery_plan.routine_and_sleep.hourly_schedule.map((item, i) => (
                      <li key={i} className="font-mono text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-100">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Interactive 4-7-8 Breathing Timer Widget */}
              <div className="p-5 bg-teal-900 text-white rounded-2xl text-center space-y-3">
                <div className="text-xs font-bold text-teal-300">
                  4-7-8 Guided Breathing Timer ({language === 'bn' ? 'শ্বাস-প্রশ্বাস কোচ' : 'Breathing Coach'})
                </div>
                {breathingActive ? (
                  <div className="space-y-1">
                    <div className="text-2xl font-mono font-bold text-teal-200 tabular-nums">
                      {bState.phase.toUpperCase()} : {bState.count}s
                    </div>
                    <p className="text-xs text-teal-100">
                      {bState.phase === 'inhale'
                        ? t.breathingInhale
                        : bState.phase === 'hold'
                        ? t.breathingHold
                        : t.breathingExhale}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-teal-100">Inhale 4s · Hold 7s · Exhale 8s</p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setBreathingActive(!breathingActive);
                    setBreathingSeconds(0);
                  }}
                  className="px-5 py-2 bg-teal-400 hover:bg-teal-300 text-slate-900 text-xs font-bold rounded-xl shadow transition-colors"
                >
                  {breathingActive ? (language === 'bn' ? 'বিরতি দিন' : 'Pause / Stop') : (language === 'bn' ? 'শুরু করুন' : 'Start Breathing')}
                </button>
              </div>
            </div>
          )}

          {recoveryTab === 'dos' && activeDiag.recovery_plan?.dos_and_donts && (
            <div className="p-4 bg-slate-50 rounded-xl text-xs space-y-3">
              <div>
                <div className="font-bold text-emerald-700 mb-1">
                  {language === 'bn' ? "করণীয় (Do's):" : "Do's:"}
                </div>
                <ul className="list-disc list-inside text-slate-700 space-y-1">
                  {activeDiag.recovery_plan.dos_and_donts.dos?.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="pt-2">
                <div className="font-bold text-rose-700 mb-1">
                  {language === 'bn'
                    ? "বর্জনীয় (Don'ts — ডাক্তারের পরামর্শ ছাড়া অ্যান্টিবায়োটিক/NSAID নয়):"
                    : "Don'ts (Avoid unprescribed antibiotics/NSAIDs):"}
                </div>
                <ul className="list-disc list-inside text-slate-700 space-y-1">
                  {activeDiag.recovery_plan.dos_and_donts.donts?.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              {/* 48-Hour Follow-Up Checklist */}
              <div className="pt-3 border-t border-slate-200">
                <div className="font-bold text-teal-900 mb-2">
                  {language === 'bn' ? '৪৮-ঘণ্টা ফলো-আপ চেকলিস্ট (48-Hour Follow-up):' : '48-Hour Follow-Up Checklist:'}
                </div>
                <div className="space-y-1.5">
                  {activeDiag.recovery_plan.dos_and_donts.follow_up_checklist?.map((check, i) => {
                    const isDone = checklistState[i] || false;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setChecklistState({ ...checklistState, [i]: !isDone })}
                        className="w-full flex items-center gap-2 p-2.5 rounded-lg bg-white border border-slate-200 text-left text-xs text-slate-700"
                      >
                        {isDone ? (
                          <CheckSquare className="w-4 h-4 text-teal-600 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className={isDone ? 'line-through text-slate-400' : ''}>{check}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Grounding sources if returned */}
        {activeDiag.grounding_sources && activeDiag.grounding_sources.length > 0 && (
          <div className="bg-white rounded-2xl p-4 border border-slate-200 text-xs space-y-1.5">
            <div className="font-semibold text-slate-700">Clinical Reference Sources:</div>
            <div className="flex flex-wrap gap-2">
              {activeDiag.grounding_sources.map((chunk, idx) =>
                chunk.web?.uri ? (
                  <a
                    key={idx}
                    href={chunk.web.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-teal-700 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{chunk.web.title || 'Source'}</span>
                  </a>
                ) : null
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/60 via-sky-50/30 to-white text-slate-900 font-sans selection:bg-teal-500 selection:text-white pb-24">
      {/* Top Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-teal-100 shadow-sm print:hidden">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-600/30 shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate">
                {t.appName}
              </h1>
              <p className="text-[10px] text-teal-700 font-mono truncate">{t.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                isCloudSynced
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title={language === 'bn' ? 'অ্যাকাউন্ট / লগইন ও ক্লাউড সিঙ্ক' : 'Account, Login & Cloud Sync'}
            >
              {syncStatus === 'synced' ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              )}
              <span className="hidden sm:inline max-w-[96px] truncate">
                {user
                  ? user.displayName?.split(' ')[0] || userProfile.fullName || (language === 'bn' ? 'অ্যাকাউন্ট' : 'Account')
                  : language === 'bn'
                    ? 'অ্যাকাউন্ট / লগইন'
                    : 'Account / Sync'}
              </span>
              <span className="sm:hidden">
                {user ? (language === 'bn' ? 'সিঙ্ক' : 'Sync') : language === 'bn' ? 'লগইন' : 'Login'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="px-2 py-1.5 bg-teal-50 text-teal-800 rounded-xl text-xs font-medium border border-teal-200 flex items-center gap-1 whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5 text-teal-600" />
              <span>{age}y / {gender.slice(0, 1)}</span>
            </button>

            <button
              type="button"
              onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
              className="px-2.5 py-1.5 text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-xl border border-teal-200 transition-colors whitespace-nowrap"
            >
              {language === 'bn' ? 'EN' : 'বাংলা'}
            </button>
          </div>
        </div>

        {/* Collapsible Patient Profile & Real-Time Location Bar */}
        {isProfileOpen && (
          <div className="bg-sky-50/70 border-t border-teal-100 px-4 py-2.5 text-xs">
            <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-700">{t.ageLabel}:</span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={ageDraft !== null ? ageDraft : age}
                    onChange={(e) => setAgeDraft(e.target.value)}
                    onBlur={() => {
                      if (ageDraft !== null) {
                        const nextAge = Math.min(120, Math.max(1, parseInt(ageDraft, 10) || 34));
                        setAgeDraft(null);
                        void saveUserProfile({ age: nextAge });
                      }
                    }}
                    className="w-14 px-2 py-1 rounded-lg border border-teal-200 text-xs bg-white font-mono"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-700">{t.genderLabel}:</span>
                  <select
                    value={gender}
                    onChange={(e) => void saveUserProfile({ gender: e.target.value as 'Male' | 'Female' | 'Other' })}
                    className="px-2 py-1 rounded-lg border border-teal-200 text-xs bg-white"
                  >
                    <option value="Male">{language === 'bn' ? 'পুরুষ' : 'Male'}</option>
                    <option value="Female">{language === 'bn' ? 'মহিলা' : 'Female'}</option>
                    <option value="Other">{language === 'bn' ? 'অন্যান্য' : 'Other'}</option>
                  </select>
                </div>
                {userProfile.bloodGroup && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-bold font-mono">
                    {userProfile.bloodGroup}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 text-teal-800 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span className="truncate max-w-[130px]">{location}</span>
                </div>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={isDetectingLocation}
                  className="px-2.5 py-1 bg-teal-600 text-white rounded-lg text-[11px] font-medium hover:bg-teal-700 flex items-center gap-1"
                >
                  <Compass className="w-3 h-3" />
                  <span>{isDetectingLocation ? '...' : t.gpsBtn}</span>
                </button>
                <form onSubmit={handleManualCitySubmit} className="flex items-center gap-1">
                  <input
                    type="text"
                    placeholder={t.manualPlaceholder}
                    value={manualCity}
                    onChange={(e) => setManualCity(e.target.value)}
                    className="px-2 py-1 text-[11px] border border-teal-200 rounded-lg bg-white w-36"
                  />
                  {manualCity.trim() && (
                    <button
                      type="submit"
                      className="px-2 py-1 bg-slate-800 text-white rounded-lg text-[10px] font-medium"
                    >
                      Set
                    </button>
                  )}
                </form>
              </div>
            </div>
            {locationNotice && (
              <div className="max-w-3xl mx-auto mt-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                {locationNotice}
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Container */}
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <AnimatePresence mode="wait">
          {/* Tab 1: Checkup (Modules 2 & 3) */}
          {activeTab === 'checkup' && (
            <motion.div
              key="checkup"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              {/* AI Voice & Smart Assistant Hero Banner */}
              <div className="bg-gradient-to-r from-teal-600 via-teal-700 to-sky-800 text-white rounded-2xl p-5 shadow-lg space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 text-teal-200 animate-pulse" />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-bold">
                        {language === 'bn' ? 'এআই ভয়েস ও স্মার্ট হেলথ অ্যাসিস্ট্যান্ট' : 'AI Voice & Smart Health Assistant'}
                      </h2>
                      <p className="text-[11px] text-teal-100">
                        {language === 'bn'
                          ? 'আপনার সমস্যা মুখে বলুন বা লিখে সার্চ করুন — এআই স্বয়ংক্রিয়ভাবে রোগ নির্ণয়, প্রতিকার ও ডাক্তার খুঁজে দেবে।'
                          : 'Speak or type your symptoms — AI automatically analyzes diagnosis, remedies, and recommends specialists.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleVoiceInput('custom')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shrink-0 ${
                      voiceTarget === 'custom'
                        ? 'bg-rose-600 text-white animate-bounce'
                        : 'bg-white text-teal-800 hover:bg-teal-50'
                    }`}
                  >
                    {voiceTarget === 'custom' ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-rose-600" />}
                    <span>
                      {voiceTarget === 'custom'
                        ? language === 'bn'
                          ? 'শুনছি... (থামুন)'
                          : 'Listening... (Stop)'
                        : language === 'bn'
                          ? 'মুখে বলুন (Voice)'
                          : 'Speak (Voice)'}
                    </span>
                  </button>
                </div>

                {/* Instant Search Bar & Voice Input Integration */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleRunDiagnosis();
                  }}
                  className="flex items-center gap-2 bg-white/10 p-2 rounded-xl backdrop-blur border border-white/20"
                >
                  <Search className="w-4 h-4 text-teal-200 ml-1 shrink-0" />
                  <input
                    type="text"
                    value={customSymptom}
                    onChange={(e) => setCustomSymptom(e.target.value)}
                    placeholder={language === 'bn' ? 'আপনার সমস্যা এখানে লিখুন বা মুখে বলুন (যেমন: বুকে ব্যথা, মাথা ঘোরানো)...' : 'Type or speak your symptoms here (e.g., chest pain, dizziness)...'}
                    className="w-full bg-transparent text-white placeholder-teal-200/70 text-xs px-2 py-1.5 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loadingDiagnosis}
                    className="px-4 py-2 bg-white text-teal-800 hover:bg-teal-50 rounded-lg text-xs font-bold shadow-md transition-colors shrink-0 flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {loadingDiagnosis ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-teal-600" />}
                    <span>{language === 'bn' ? 'বিশ্লেষণ করুন' : 'Analyze'}</span>
                  </button>
                </form>

                {voiceTarget === 'custom' && (
                  <div className="p-2.5 bg-rose-900/80 border border-rose-400/40 rounded-xl text-xs text-white flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-ping shrink-0" />
                      <span className="font-semibold shrink-0">
                        {language === 'bn' ? 'শুনছি... কথা বলুন' : 'Listening... speak now'}
                      </span>
                      {voiceInterim && (
                        <span className="text-teal-100 italic truncate">&ldquo;{voiceInterim}&rdquo;</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Condition Type Selector (Emergency / Long-Term / Seasonal) & Quick Symptom Presets */}
                <div className="pt-1 space-y-2.5 border-t border-white/15">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { id: 'auto' as const, bn: 'স্বয়ংক্রিয় নির্ণয়', en: 'Auto-Detect' },
                        { id: 'emergency' as const, bn: 'জরুরি (Emergency)', en: 'Emergency' },
                        { id: 'long_term' as const, bn: 'দীর্ঘমেয়াদী (Long-Term)', en: 'Long-Term' },
                        { id: 'seasonal' as const, bn: 'মৌসুমি (Seasonal)', en: 'Seasonal' },
                      ].map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setConditionFocus(mode.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                            conditionFocus === mode.id
                              ? mode.id === 'emergency'
                                ? 'bg-rose-500 text-white shadow-sm'
                                : mode.id === 'long_term'
                                  ? 'bg-sky-400 text-slate-950 shadow-sm'
                                  : mode.id === 'seasonal'
                                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                                    : 'bg-white text-teal-900 shadow-sm'
                              : 'bg-white/10 text-teal-50 hover:bg-white/20'
                          }`}
                        >
                          {language === 'bn' ? mode.bn : mode.en}
                        </button>
                      ))}
                    </div>

                    <select
                      value={symptomDuration}
                      onChange={(e) => setSymptomDuration(e.target.value)}
                      className="px-2 py-1 rounded-lg bg-white/15 text-white border border-white/25 text-[11px] font-medium focus:outline-none"
                      aria-label={language === 'bn' ? 'উপসর্গের সময়কাল' : 'Symptom Duration'}
                    >
                      <option value="< 24 hours" className="text-slate-900">
                        {language === 'bn' ? 'সময়: ২৪ ঘণ্টার কম (হঠাৎ)' : 'Duration: < 24 hours'}
                      </option>
                      <option value="1-3 days" className="text-slate-900">
                        {language === 'bn' ? 'সময়: ১–৩ দিন' : 'Duration: 1–3 days'}
                      </option>
                      <option value="4-7 days" className="text-slate-900">
                        {language === 'bn' ? 'সময়: ৪–৭ দিন' : 'Duration: 4–7 days'}
                      </option>
                      <option value="1-4 weeks" className="text-slate-900">
                        {language === 'bn' ? 'সময়: ১–৪ সপ্তাহ' : 'Duration: 1–4 weeks'}
                      </option>
                      <option value="> 1 month" className="text-slate-900">
                        {language === 'bn' ? 'সময়: ১+ মাস (দীর্ঘমেয়াদী)' : 'Duration: > 1 month (Chronic)'}
                      </option>
                    </select>
                  </div>

                  {/* Quick Condition Presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      {
                        cat: 'emergency' as const,
                        dur: '< 24 hours',
                        sev: 9,
                        bn: '🚨 বুকে ব্যথা ও শ্বাসকষ্ট',
                        en: '🚨 Chest pain & breathlessness',
                        textBn: 'বুকের মাঝখানে চাপ ও ব্যথা, সাথে শ্বাসকষ্ট এবং ঘাম হচ্ছে',
                        textEn: 'Central chest pressure and pain with shortness of breath and sweating'
                      },
                      {
                        cat: 'seasonal' as const,
                        dur: '1-3 days',
                        sev: 6,
                        bn: '🌦️ উচ্চ জ্বর ও শরীর ব্যথা (ডেঙ্গু/মৌসুমি)',
                        en: '🌦️ High fever & body ache (Seasonal/Dengue)',
                        textBn: 'গত ৩ দিন ধরে উচ্চ জ্বর, চোখের পেছনে ও হাড়ে ব্যথা এবং দুর্বলতা',
                        textEn: 'High fever for 3 days with pain behind eyes, joint ache and fatigue'
                      },
                      {
                        cat: 'long_term' as const,
                        dur: '> 1 month',
                        sev: 5,
                        bn: '🩺 দীর্ঘদিনের উচ্চ রক্তচাপ / ডায়াবেটিস',
                        en: '🩺 Chronic blood pressure / diabetes',
                        textBn: 'দীর্ঘদিন ধরে অতিরিক্ত পিপাসা, ঘন ঘন প্রস্রাব, দুর্বলতা এবং মাথা ভার লাগা',
                        textEn: 'Long-term excessive thirst, frequent urination, fatigue and elevated blood pressure'
                      }
                    ].map((preset) => (
                      <button
                        key={preset.cat}
                        type="button"
                        onClick={() => {
                          setConditionFocus(preset.cat);
                          setSymptomDuration(preset.dur);
                          setSeverity(preset.sev);
                          setCustomSymptom(language === 'bn' ? preset.textBn : preset.textEn);
                          setErrorMsg(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10.5px] text-teal-50 font-medium transition-colors"
                      >
                        {language === 'bn' ? preset.bn : preset.en}
                      </button>
                    ))}
                  </div>
                </div>

                {loadingDiagnosis && (
                  <div className="p-2.5 bg-white/15 border border-white/25 rounded-xl text-xs text-white flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-200 shrink-0" />
                    <span>{t.analyzingText}</span>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3 bg-rose-950/90 text-rose-100 rounded-xl border border-rose-400/50 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-300 mt-0.5" />
                    <span className="flex-1">{errorMsg}</span>
                    <button
                      type="button"
                      onClick={() => setErrorMsg(null)}
                      className="text-rose-200 hover:text-white shrink-0"
                      aria-label="Dismiss error"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-5">
                <div>
                  <h2 className="text-base font-bold text-slate-900 mb-1">{t.zoneTitle}</h2>
                  <p className="text-xs text-slate-500">{t.zoneSubtitle}</p>
                </div>

                {/* Interactive Anatomical Human Body Diagram + 8-Zone Grid */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  {/* Clickable Human Body Silhouette Map */}
                  <div className="md:col-span-5 bg-sky-50/60 rounded-2xl border border-teal-100 p-4 flex flex-col items-center">
                    <svg
                      viewBox="0 0 200 340"
                      className="w-44 h-64 select-none"
                      aria-label="Interactive Anatomical Body Mapper"
                    >
                      {/* Body Base Outline */}
                      <circle cx="100" cy="40" r="24" className="fill-slate-100 stroke-slate-300" strokeWidth="2" />
                      <path
                        d="M70,74 Q100,66 130,74 L145,145 L130,148 L124,105 L124,195 L135,315 L112,315 L100,220 L88,315 L65,315 L76,195 L76,105 L70,148 L55,145 Z"
                        className="fill-slate-100 stroke-slate-300"
                        strokeWidth="2"
                      />

                      {/* Zone 1: Head & Nervous */}
                      <circle
                        cx="100"
                        cy="40"
                        r="21"
                        onClick={() => selectZoneById('head')}
                        className={`cursor-pointer transition-colors ${
                          selectedZone.id === 'head'
                            ? 'fill-teal-500/80 stroke-teal-700'
                            : 'fill-teal-200/40 hover:fill-teal-300/60 stroke-teal-400'
                        }`}
                        strokeWidth="1.5"
                      />
                      {/* Zone 2: Chest & Respiratory */}
                      <rect
                        x="77"
                        y="76"
                        width="46"
                        height="42"
                        rx="8"
                        onClick={() => selectZoneById('chest')}
                        className={`cursor-pointer transition-colors ${
                          selectedZone.id === 'chest'
                            ? 'fill-teal-500/80 stroke-teal-700'
                            : 'fill-sky-200/40 hover:fill-teal-300/60 stroke-teal-400'
                        }`}
                        strokeWidth="1.5"
                      />
                      {/* Zone 3: Abdomen & Digestive */}
                      <rect
                        x="77"
                        y="121"
                        width="46"
                        height="44"
                        rx="8"
                        onClick={() => selectZoneById('abdomen')}
                        className={`cursor-pointer transition-colors ${
                          selectedZone.id === 'abdomen'
                            ? 'fill-teal-500/80 stroke-teal-700'
                            : 'fill-sky-200/40 hover:fill-teal-300/60 stroke-teal-400'
                        }`}
                        strokeWidth="1.5"
                      />
                      {/* Zone 4: Kidney & Urinary */}
                      <rect
                        x="78"
                        y="168"
                        width="44"
                        height="30"
                        rx="8"
                        onClick={() => selectZoneById('kidney')}
                        className={`cursor-pointer transition-colors ${
                          selectedZone.id === 'kidney'
                            ? 'fill-teal-500/80 stroke-teal-700'
                            : 'fill-sky-200/40 hover:fill-teal-300/60 stroke-teal-400'
                        }`}
                        strokeWidth="1.5"
                      />
                      {/* Zone 5: Bones, Muscles & Joints (Legs/Limbs) */}
                      <rect
                        x="68"
                        y="212"
                        width="24"
                        height="85"
                        rx="6"
                        onClick={() => selectZoneById('bones')}
                        className={`cursor-pointer transition-colors ${
                          selectedZone.id === 'bones'
                            ? 'fill-teal-500/80 stroke-teal-700'
                            : 'fill-sky-200/40 hover:fill-teal-300/60 stroke-teal-400'
                        }`}
                        strokeWidth="1.5"
                      />
                      <rect
                        x="108"
                        y="212"
                        width="24"
                        height="85"
                        rx="6"
                        onClick={() => selectZoneById('bones')}
                        className={`cursor-pointer transition-colors ${
                          selectedZone.id === 'bones'
                            ? 'fill-teal-500/80 stroke-teal-700'
                            : 'fill-sky-200/40 hover:fill-teal-300/60 stroke-teal-400'
                        }`}
                        strokeWidth="1.5"
                      />
                      {/* Zone 6: Skin / Arm */}
                      <rect
                        x="54"
                        y="85"
                        width="16"
                        height="58"
                        rx="6"
                        onClick={() => selectZoneById('skin')}
                        className={`cursor-pointer transition-colors ${
                          selectedZone.id === 'skin'
                            ? 'fill-teal-500/80 stroke-teal-700'
                            : 'fill-sky-200/40 hover:fill-teal-300/60 stroke-teal-400'
                        }`}
                        strokeWidth="1.5"
                      />
                      {/* Zone 7: Blood / Heart pulse point */}
                      <circle
                        cx="138"
                        cy="115"
                        r="9"
                        onClick={() => selectZoneById('blood')}
                        className={`cursor-pointer transition-colors ${
                          selectedZone.id === 'blood'
                            ? 'fill-rose-500/85 stroke-rose-700'
                            : 'fill-rose-200/60 hover:fill-rose-300/80 stroke-rose-400'
                        }`}
                        strokeWidth="1.5"
                      />
                      {/* Zone 8: Mental & Sleep (Crown halo) */}
                      <path
                        d="M78,16 Q100,4 122,16"
                        fill="none"
                        onClick={() => selectZoneById('mental')}
                        className={`cursor-pointer ${
                          selectedZone.id === 'mental' ? 'stroke-teal-600' : 'stroke-indigo-300 hover:stroke-teal-500'
                        }`}
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="text-[11px] font-medium text-teal-800 mt-1 text-center">
                      {language === 'bn' ? selectedZone.nameBn : selectedZone.nameEn}
                    </span>
                  </div>

                  {/* 8 Visual Organ Cards */}
                  <div className="md:col-span-7 grid grid-cols-2 gap-2.5">
                    {ANATOMICAL_ZONES.map((zone) => {
                      const isSelected = selectedZone.id === zone.id;
                      const zoneSelectedCount = zone.symptoms.filter((sym) =>
                        selectedSymptoms.includes(language === 'bn' ? sym.bn : sym.en)
                      ).length;
                      return (
                        <button
                          key={zone.id}
                          type="button"
                          onClick={() => selectZoneById(zone.id)}
                          className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                            isSelected
                              ? 'bg-teal-600 text-white border-teal-600 shadow-md shadow-teal-600/25'
                              : 'bg-slate-50 hover:bg-teal-50/60 border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="font-bold text-xs leading-snug line-clamp-2">
                            {language === 'bn' ? zone.nameBn : zone.nameEn}
                          </div>
                          <div className="flex items-center justify-between gap-1 mt-1.5">
                            <span className={`text-[10px] font-mono ${isSelected ? 'text-teal-100' : 'text-slate-400'}`}>
                              {isSelected
                                ? language === 'bn'
                                  ? 'নির্বাচিত'
                                  : 'Active'
                                : language === 'bn'
                                  ? `${zone.symptoms.length}টি লক্ষণ`
                                  : `${zone.symptoms.length} symptoms`}
                            </span>
                            {zoneSelectedCount > 0 && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold ${
                                  isSelected ? 'bg-white text-teal-700' : 'bg-teal-600 text-white'
                                }`}
                              >
                                {zoneSelectedCount}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Abdomen 9-Quadrant Selector */}
                {selectedZone.id === 'abdomen' && (
                  <div className="p-3.5 bg-teal-50/70 rounded-xl border border-teal-200 space-y-2">
                    <label className="block text-xs font-semibold text-teal-900">
                      {language === 'bn'
                        ? 'পেটের ব্যথার নির্দিষ্ট স্থান (৯-কোয়াড্র্যান্ট সিলেক্টর):'
                        : 'Abdominal 9-Quadrant Pain Location:'}
                    </label>
                    <select
                      value={quadrant}
                      onChange={(e) => setQuadrant(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-teal-300 bg-white"
                    >
                      <option value="Right Hypochondriac (Liver/Gallbladder)">Right Hypochondriac (Liver / Gallbladder)</option>
                      <option value="Epigastric (Stomach/Acid)">Epigastric (Stomach / Acid Reflux)</option>
                      <option value="Left Hypochondriac (Spleen/Stomach)">Left Hypochondriac (Spleen / Stomach)</option>
                      <option value="Right Lumbar (Right Kidney/Colon)">Right Lumbar (Right Kidney / Colon)</option>
                      <option value="Umbilical (Navel/Small Intestine)">Umbilical (Navel / Small Intestine)</option>
                      <option value="Left Lumbar (Left Kidney/Colon)">Left Lumbar (Left Kidney / Colon)</option>
                      <option value="Right Iliac (Appendix)">Right Iliac (Appendix)</option>
                      <option value="Hypogastric / Pelvic (Bladder/Reproductive)">Hypogastric / Pelvic (Bladder / Reproductive)</option>
                      <option value="Left Iliac (Sigmoid Colon)">Left Iliac (Sigmoid Colon)</option>
                    </select>
                  </div>
                )}

                {/* Symptom Checklist & Qualifiers */}
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>
                        {language === 'bn'
                          ? `${selectedZone.nameBn} - নির্দিষ্ট লক্ষণসমূহ (${filteredZoneSymptoms.length}/${selectedZone.symptoms.length}):`
                          : `Symptoms in ${selectedZone.nameEn} (${filteredZoneSymptoms.length}/${selectedZone.symptoms.length}):`}
                      </span>
                    </h3>
                    {selectedSymptoms.length > 0 && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2.5 py-0.5 bg-teal-600 text-white rounded-full text-[10px] font-mono">
                          {selectedSymptoms.length} {language === 'bn' ? 'নির্বাচিত' : 'selected'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedSymptoms([])}
                          className="text-[10px] text-rose-600 hover:underline font-medium"
                        >
                          {language === 'bn' ? 'সব মুছুন' : 'Clear'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Search Symptom Filter Bar with Native Voice Input */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={symptomSearch}
                          onChange={(e) => setSymptomSearch(e.target.value)}
                          placeholder={
                            language === 'bn'
                              ? 'লক্ষণ খুঁজুন বা মুখে বলুন (বাংলা / English)...'
                              : 'Search Symptom or speak (English / বাংলা)...'
                          }
                          className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-teal-200 bg-slate-50/80 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                        />
                        {symptomSearch && (
                          <button
                            type="button"
                            onClick={() => setSymptomSearch('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
                            aria-label="Clear symptom search"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleVoiceInput('search')}
                        className={`px-2.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors ${
                          voiceTarget === 'search'
                            ? 'bg-rose-600 text-white animate-pulse shadow-sm shadow-rose-500/30'
                            : 'bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200'
                        }`}
                        title={language === 'bn' ? 'মুখে বলে লক্ষণ খুঁজুন' : 'Voice search symptom'}
                      >
                        {voiceTarget === 'search' ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-rose-600" />}
                        <span className="hidden sm:inline">
                          {voiceTarget === 'search'
                            ? language === 'bn'
                              ? 'থামান'
                              : 'Stop'
                            : language === 'bn'
                              ? 'বলুন'
                              : 'Voice'}
                        </span>
                      </button>
                    </div>
                    {voiceTarget === 'search' && (
                      <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping inline-block" />
                        <span>
                          {language === 'bn'
                            ? `শুনছি... কথা বলুন (${language === 'bn' ? 'বাংলা' : 'English'})`
                            : 'Listening... Speak a symptom name'}
                        </span>
                        {voiceInterim && <span className="text-slate-600 italic truncate">&ldquo;{voiceInterim}&rdquo;</span>}
                      </p>
                    )}
                  </div>

                  {/* 20-Symptom Scrollable Clinical Checklist */}
                  {filteredZoneSymptoms.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                      {language === 'bn'
                        ? `"${symptomSearch}" দিয়ে কোনো লক্ষণ পাওয়া যায়নি। নিচে "অন্যান্য লক্ষণ লিখুন" বক্সে লিখতে পারেন।`
                        : `No symptoms matched "${symptomSearch}". You can add it in the Custom Symptom Input box below.`}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                      {filteredZoneSymptoms.map((s) => {
                        const sText = language === 'bn' ? s.bn : s.en;
                        const checked = selectedSymptoms.includes(sText);
                        return (
                          <label
                            key={s.en}
                            className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors text-xs ${
                              checked
                                ? 'bg-teal-50 border-teal-300 text-teal-900'
                                : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSymptom(sText)}
                              className="w-4 h-4 text-teal-600 rounded border-slate-300 focus:ring-teal-500 shrink-0"
                            />
                            <span className="font-medium leading-snug">{sText}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* Selected Symptoms Chips Summary */}
                  {selectedSymptoms.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedSymptoms.map((sym) => (
                        <span
                          key={sym}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-[11px]"
                        >
                          <span>{sym}</span>
                          <button
                            type="button"
                            onClick={() => toggleSymptom(sym)}
                            className="text-teal-600 hover:text-rose-600"
                            aria-label={`Remove ${sym}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Severity Slider */}
                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>{t.severityLabel}</span>
                      <span className="px-2.5 py-0.5 bg-teal-100 text-teal-800 rounded-full font-mono font-bold text-xs">
                        {severity} / 10
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={severity}
                      onChange={(e) => setSeverity(parseInt(e.target.value, 10))}
                      className="w-full accent-teal-600 cursor-pointer"
                    />
                  </div>

                  {/* Custom Symptom + Real-Time Web Speech API Voice Input */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-slate-700">{t.customPlaceholder}</label>
                      <button
                        type="button"
                        onClick={() => handleVoiceInput('custom')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                          voiceTarget === 'custom'
                            ? 'bg-rose-600 text-white animate-pulse shadow-md shadow-rose-500/30'
                            : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                        }`}
                        title={t.voiceBtn}
                      >
                        {voiceTarget === 'custom' ? (
                          <MicOff className="w-3.5 h-3.5" />
                        ) : (
                          <Mic className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
                        )}
                        <span>
                          {voiceTarget === 'custom'
                            ? language === 'bn'
                              ? 'রেকর্ডিং থামান'
                              : 'Stop Listening'
                            : language === 'bn'
                              ? 'মুখে বলুন'
                              : 'Speak'}
                        </span>
                      </button>
                    </div>
                    <textarea
                      value={customSymptom}
                      onChange={(e) => setCustomSymptom(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void handleRunDiagnosis();
                        }
                      }}
                      rows={3}
                      placeholder={
                        language === 'bn'
                          ? 'আপনার যেকোনো লক্ষণ বা স্বাস্থ্য সমস্যার বিস্তারিত লিখুন (যেমন: ২ দিন ধরে পেটে তীব্র জ্বালাপোড়া ও বমি ভাব, অথবা বুকে চাপ)... Enter চাপলে সরাসরি রোগ নির্ণয় শুরু হবে।'
                          : 'Describe any symptom or health condition in detail (e.g. severe burning stomach pain & nausea for 2 days)... Press Enter to diagnose.'
                      }
                      className={`w-full p-3 rounded-xl border text-xs focus:outline-none focus:ring-2 transition-colors ${
                        voiceTarget === 'custom'
                          ? 'border-rose-300 bg-rose-50/20 focus:ring-rose-500/40'
                          : 'border-slate-200 focus:ring-teal-500'
                      }`}
                    />
                    {voiceTarget === 'custom' && (
                      <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping shrink-0" />
                          <span className="font-semibold shrink-0">
                            {language === 'bn' ? 'শুনছি... কথা বলুন' : 'Listening...'}
                          </span>
                          <span className="text-[10px] font-mono bg-white px-1.5 py-0.5 rounded border border-rose-200 shrink-0">
                            {language === 'bn' ? 'bn-BD' : 'en-US'}
                          </span>
                          {voiceInterim && (
                            <span className="text-slate-600 italic truncate">&ldquo;{voiceInterim}&rdquo;</span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Quick Symptom Chips for Instant 1-Tap Entry */}
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                        <span>{language === 'bn' ? 'দ্রুত লক্ষণ যোগ করুন (১-ক্লিক সাজেশন):' : 'Quick Symptom Suggestions:'}</span>
                        {customSymptom && (
                          <button
                            type="button"
                            onClick={() => setCustomSymptom('')}
                            className="text-[10px] text-rose-600 hover:underline font-mono"
                          >
                            {language === 'bn' ? 'মুছে ফেলুন (Clear)' : 'Clear Text'}
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { bn: 'বুকে চাপ ও শ্বাসকষ্ট', en: 'Chest pressure & shortness of breath' },
                          { bn: 'পেটে তীব্র জ্বালাপোড়া ও বমি ভাব', en: 'Severe burning stomach pain & nausea' },
                          { bn: 'জ্বর, সর্দি ও শরীর ব্যথা', en: 'Fever, cold & body aches' },
                          { bn: 'একপাশে তীব্র মাথাব্যথা', en: 'One-sided migraine headache' },
                          { bn: 'কাশি ও গলার খুসখুস', en: 'Persistent cough & throat irritation' },
                          { bn: 'প্রস্রাবে জ্বালাপোড়া', en: 'Burning urination' },
                          { bn: 'ত্বকে চুলকানি ও অ্যালার্জি', en: 'Skin itching & allergic rash' },
                          { bn: 'কোমর ও হাঁটু ব্যথা', en: 'Lower back & knee pain' },
                          { bn: 'দাঁতে তীব্র ব্যথা', en: 'Severe toothache' },
                          { bn: 'ঘুম না আসা ও দুশ্চিন্তা', en: 'Insomnia & anxiety' },
                        ].map((chip) => {
                          const chipLabel = language === 'bn' ? chip.bn : chip.en;
                          return (
                            <button
                              key={chip.en}
                              type="button"
                              onClick={() => {
                                setCustomSymptom((prev) => {
                                  const trimmed = prev.trim();
                                  if (!trimmed) return chipLabel;
                                  if (trimmed.includes(chipLabel)) return trimmed;
                                  return `${trimmed}, ${chipLabel}`;
                                });
                              }}
                              className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200/80 text-[11px] font-medium transition-colors"
                            >
                              + {chipLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Dedicated Direct Action Bar inside Custom Symptom Card */}
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 bg-teal-50/60 p-2.5 rounded-xl border border-teal-100">
                      <span className="text-[11px] text-teal-900 font-medium leading-snug">
                        {language === 'bn'
                          ? '💡 কোনো জোন না বেছেও শুধু এখানে যেকোনো লক্ষণ লিখে সরাসরি রোগ নির্ণয়, ডায়েট ও সমাধান পাবেন।'
                          : '💡 Type any symptom here directly (even without picking a zone) to get full diagnosis & solution.'}
                      </span>
                      <button
                        type="button"
                        onClick={handleRunDiagnosis}
                        disabled={loadingDiagnosis}
                        className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 shrink-0"
                      >
                        {loadingDiagnosis ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>{t.analyzingText}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{language === 'bn' ? 'রোগ নির্ণয় ও সমাধান দেখুন' : 'Diagnose & View Solution'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Skin / Lab Report Image Upload */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t.uploadLabel}</label>
                    <div className="border border-dashed border-slate-300 rounded-xl p-3 text-center bg-slate-50/50">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            setImageFile(e.target.files[0]);
                          }
                        }}
                        className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 cursor-pointer"
                      />
                      {imageFile && <p className="mt-1.5 text-xs font-mono text-teal-600">{imageFile.name}</p>}
                    </div>
                  </div>

                  {/* Submit CTA */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleRunDiagnosis}
                      disabled={loadingDiagnosis}
                      className="w-full py-3.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-teal-600/25 transition-all flex items-center justify-center gap-2"
                    >
                      {loadingDiagnosis ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>{t.analyzingText}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>{t.diagnoseBtn}</span>
                          {selectedSymptoms.length > 0 && (
                            <span className="px-2 py-0.5 bg-white text-teal-700 rounded-full font-mono text-[10px]">
                              {selectedSymptoms.length}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  </div>

                  {errorMsg && !diagnosisResult && (
                    <div className="p-3 bg-rose-50 text-rose-800 rounded-xl border border-rose-200 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* On-screen Diagnosis & Solution inside Checkup Tab */}
              {diagnosisResult && (
                <div id="diagnosis-results" className="scroll-mt-24 space-y-4 pt-3">
                  <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-sky-700 text-white p-4 sm:p-5 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5 text-teal-100" />
                      </div>
                      <div>
                        <div className="text-[11px] font-mono text-teal-200 uppercase tracking-wider">
                          {language === 'bn' ? 'রোগ বিশ্লেষণ ও ৪-ধাপের সমাধান' : 'Diagnosis & 4-Part Recovery Solution'}
                        </div>
                        <h3 className="font-bold text-sm sm:text-base">
                          {diagnosisResult.probable_conditions?.[0]?.condition_name || 'AI Clinical Analysis'}
                        </h3>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('care');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-3.5 py-1.5 bg-white text-teal-800 hover:bg-teal-50 rounded-xl text-xs font-bold transition-colors shadow-sm"
                    >
                      {language === 'bn' ? 'সুস্থতা ও ডাক্তার ট্যাবে দেখুন →' : 'Care & Doctors Tab →'}
                    </button>
                  </div>

                  {renderDiagnosisPlanView(diagnosisResult)}
                </div>
              )}
            </motion.div>
          )}

          {/* Tab 5: Care & Doctors (Holistic Recovery, Breathing Timer & Geo Doctor Finder) */}
          {activeTab === 'care' && (
            <motion.div
              key="care"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-5"
            >
              {/* Care & Doctors Sub-Navigation Switcher */}
              <div className="bg-white rounded-2xl p-1.5 border border-teal-100 shadow-sm grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setCareSubTab('recovery')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    careSubTab === 'recovery'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {language === 'bn' ? 'হোলিস্টিক রিকভারি ও ব্রিদিং' : 'Recovery & Breathing'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCareSubTab('doctors');
                    const spec = diagnosisResult?.recommended_specialist || 'General Physician';
                    const key = `${location}::${spec}`;
                    if (lastFetchedQuery !== key && !loadingDoctors) {
                      fetchNearbyDoctors(location, spec);
                    }
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    careSubTab === 'doctors'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                  }`}
                >
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {language === 'bn' ? 'নিকটস্থ ডাক্তার ও হাসপাতাল' : 'Nearby Doctors & Maps'}
                  </span>
                </button>
              </div>

              {careSubTab === 'recovery' &&
                (() => {
                const activeDiag = diagnosisResult || getDefaultRecoveryResult(language);

                return (
                  <div className="space-y-5">
                    {/* Direct Condition & Symptom-Based Recovery Plan Generator */}
                    <div className="bg-white rounded-2xl p-4 border border-teal-200 shadow-sm space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {language === 'bn'
                              ? 'রোগ ও উপসর্গ অনুযায়ী রিকভারি সাজেশন তৈরি করুন'
                              : 'Symptom-Based Recovery Plan Generator'}
                          </h3>
                          <p className="text-[11px] text-slate-600">
                            {diagnosisResult
                              ? language === 'bn'
                                ? `বর্তমান সক্রিয় বিশ্লেষণ: ${activeAnalyzedCondition || activeDiag.probable_conditions?.[0]?.condition_name}`
                                : `Active plan for: ${activeAnalyzedCondition || activeDiag.probable_conditions?.[0]?.condition_name}`
                              : language === 'bn'
                                ? 'যে কোনো রোগ বা লক্ষণ লিখুন বা বাছাই করুন — খাদ্যাভ্যাস, প্রাকৃতিক সমাধান, রুটিন ও করণীয় স্বয়ংক্রিয়ভাবে আপডেট হবে।'
                                : 'Type or pick any condition/symptoms below to tailor Diet, Natural Remedies, Routine & Do’s/Don’ts.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('checkup')}
                          className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-xl text-[11px] font-semibold shrink-0 transition-colors"
                        >
                          {language === 'bn' ? 'বডি ম্যাপ চেকআপ' : 'Full Body Checkup'}
                        </button>
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleGenerateRecoveryForCondition(recoveryQueryInput);
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={recoveryQueryInput}
                          onChange={(e) => setRecoveryQueryInput(e.target.value)}
                          placeholder={
                            language === 'bn'
                              ? 'রোগ বা লক্ষণ লিখুন (যেমন: ডেঙ্গু জ্বর, গ্যাস্ট্রিক, ডায়াবেটিস, কাশি)...'
                              : 'Enter condition or symptoms (e.g. fever, acid reflux, diabetes)...'
                          }
                          className="flex-1 px-3 py-2 text-xs rounded-xl border border-teal-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                        />
                        <button
                          type="submit"
                          disabled={loadingRecoveryPlan}
                          className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shrink-0 inline-flex items-center gap-1.5 transition-colors"
                        >
                          {loadingRecoveryPlan ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>{language === 'bn' ? 'তৈরি হচ্ছে...' : 'Loading...'}</span>
                            </>
                          ) : (
                            <span>{language === 'bn' ? 'সাজেশন পান' : 'Get Plan'}</span>
                          )}
                        </button>
                      </form>

                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { bn: 'জ্বর ও ডেঙ্গু', en: 'Fever & Dengue', query: 'জ্বর, মাথাব্যথা ও শরীর ব্যথা (Fever/Dengue)' },
                          { bn: 'গ্যাস্ট্রিক ও এসিডিটি', en: 'Gastric & Acidity', query: 'পেটে গ্যাস, বুকজ্বালা ও এসিডিটি (Gastric/GERD)' },
                          { bn: 'সর্দি-কাশি ও শ্বাসকষ্ট', en: 'Cough & Breathing', query: 'সর্দি, কাশি ও শ্বাসকষ্ট (Respiratory)' },
                          { bn: 'উচ্চ রক্তচাপ', en: 'High Blood Pressure', query: 'উচ্চ রক্তচাপ ও মাথা ঘোরানো (Hypertension)' },
                          { bn: 'ডায়াবেটিস', en: 'Diabetes', query: 'ডায়াবেটিস ও রক্তে শর্করা নিয়ন্ত্রণ (Diabetes)' },
                          { bn: 'মাইগ্রেন ও মাথাব্যথা', en: 'Migraine', query: 'তীব্র মাথাব্যথা ও মাইগ্রেন (Migraine)' },
                          { bn: 'প্রস্রাবে জ্বালাপোড়া (UTI)', en: 'UTI / Kidney', query: 'প্রস্রাবে জ্বালাপোড়া ও কোমর ব্যথা (UTI)' },
                          { bn: 'ত্বকের অ্যালার্জি', en: 'Skin Allergy', query: 'ত্বকে চুলকানি ও র‍্যাশ (Skin Rash/Allergy)' },
                        ].map((preset) => (
                          <button
                            key={preset.en}
                            type="button"
                            disabled={loadingRecoveryPlan}
                            onClick={() => {
                              setRecoveryQueryInput(language === 'bn' ? preset.bn : preset.en);
                              void handleGenerateRecoveryForCondition(preset.query);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-200 text-[11px] font-medium transition-colors disabled:opacity-50"
                          >
                            {language === 'bn' ? preset.bn : preset.en}
                          </button>
                        ))}
                      </div>

                      {recoveryPlanError && !isFallbackResult && (
                        <div className="p-3 bg-rose-50 text-rose-800 rounded-xl border border-rose-200 text-xs flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                          <span>{recoveryPlanError}</span>
                        </div>
                      )}
                    </div>

                    {renderDiagnosisPlanView(activeDiag)}
                  </div>
                );
              })()}

              {careSubTab === 'doctors' && (
                <div className="space-y-4">
              <div className="bg-white rounded-2xl p-4 border border-teal-100 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-slate-900 truncate">
                      {language === 'bn' ? `নিকটস্থ ডাক্তার ও হাসপাতাল (${location})` : `Nearby Doctors & Hospitals (${location})`}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {language === 'bn'
                        ? `বিশেষজ্ঞ বিভাগ: ${diagnosisResult?.recommended_specialist || 'General Physician'}`
                        : `Specialty: ${diagnosisResult?.recommended_specialist || 'General Physician'}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      fetchNearbyDoctors(location, diagnosisResult?.recommended_specialist || 'General Physician')
                    }
                    disabled={loadingDoctors}
                    className="px-2.5 py-1.5 bg-teal-50 text-teal-700 border border-teal-200 rounded-lg text-xs font-medium flex items-center gap-1 shrink-0"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingDoctors ? 'animate-spin' : ''}`} />
                    <span>{language === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
                  </button>
                </div>

                {/* In-Tab Location Search & GPS Bar */}
                <form onSubmit={handleDoctorTabLocationSubmit} className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <MapPin className="w-3.5 h-3.5 text-teal-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={doctorLocationInput}
                      onChange={(e) => setDoctorLocationInput(e.target.value)}
                      placeholder={
                        language === 'bn'
                          ? 'এলাকা বা শহরের নাম লিখুন (যেমন: নোয়াখালী, ঢাকা, চট্টগ্রাম)'
                          : 'Enter city or district (e.g. Noakhali, Dhaka, Sylhet)'
                      }
                      className="w-full pl-8 pr-3 py-1.5 text-xs border border-teal-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loadingDoctors || !doctorLocationInput.trim()}
                    className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-lg text-xs font-medium shrink-0"
                  >
                    {language === 'bn' ? 'খুঁজুন' : 'Search'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={isDetectingLocation || loadingDoctors}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-medium flex items-center gap-1 shrink-0"
                    title={language === 'bn' ? 'বর্তমান জিপিএস লোকেশন ব্যবহার করুন' : 'Use current GPS location'}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isDetectingLocation ? '...' : t.gpsBtn}</span>
                  </button>
                </form>

                {/* Quick City Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                    {language === 'bn' ? 'শহর:' : 'Cities:'}
                  </span>
                  {[
                    { labelBn: 'নোয়াখালী', labelEn: 'Noakhali', value: 'Noakhali, Bangladesh' },
                    { labelBn: 'ঢাকা', labelEn: 'Dhaka', value: 'Dhaka, Bangladesh' },
                    { labelBn: 'চট্টগ্রাম', labelEn: 'Chattogram', value: 'Chattogram, Bangladesh' },
                    { labelBn: 'সিলেট', labelEn: 'Sylhet', value: 'Sylhet, Bangladesh' },
                    { labelBn: 'কুমিল্লা', labelEn: 'Cumilla', value: 'Cumilla, Bangladesh' },
                    { labelBn: 'রাজশাহী', labelEn: 'Rajshahi', value: 'Rajshahi, Bangladesh' },
                    { labelBn: 'খুলনা', labelEn: 'Khulna', value: 'Khulna, Bangladesh' },
                  ].map((city) => {
                    const isActive = location.toLowerCase().includes(city.labelEn.toLowerCase());
                    return (
                      <button
                        key={city.labelEn}
                        type="button"
                        onClick={() => {
                          void saveUserProfile({ location: city.value });
                          setLocationNotice(null);
                          fetchNearbyDoctors(city.value, diagnosisResult?.recommended_specialist || 'General Physician');
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium shrink-0 transition-colors ${
                          isActive
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-100 hover:bg-teal-50 text-slate-700'
                        }`}
                      >
                        {language === 'bn' ? city.labelBn : city.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setDoctorFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg shrink-0 ${
                    doctorFilter === 'all' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {language === 'bn' ? 'সবগুলো' : 'All'}
                </button>
                <button
                  type="button"
                  onClick={() => setDoctorFilter('specialists')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg shrink-0 ${
                    doctorFilter === 'specialists' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {language === 'bn' ? 'বিশেষজ্ঞ ডাক্তার' : 'Specialists'}
                </button>
                <button
                  type="button"
                  onClick={() => setDoctorFilter('public')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg shrink-0 ${
                    doctorFilter === 'public' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {language === 'bn' ? 'সরকারি হাসপাতাল' : 'Public Hospitals'}
                </button>
                <button
                  type="button"
                  onClick={() => setDoctorFilter('diagnostic')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg shrink-0 ${
                    doctorFilter === 'diagnostic' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {language === 'bn' ? 'ডায়াগনস্টিক সেন্টার' : 'Diagnostic Centers'}
                </button>
              </div>

              {doctorsNotice && (
                <div className="p-3 bg-amber-50 text-amber-900 rounded-xl border border-amber-200 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {language === 'bn'
                      ? `লোকেশন (${location}) অনুযায়ী OpenStreetMap এবং আঞ্চলিক ডিরেক্টরি থেকে হাসপাতাল ও ডাক্তারের তালিকা দেখানো হচ্ছে।`
                      : doctorsNotice}
                  </span>
                </div>
              )}

              {doctorsError && (
                <div className="p-3 bg-rose-50 text-rose-800 rounded-xl border border-rose-200 text-xs flex items-center justify-between gap-2">
                  <span>{doctorsError}</span>
                  <button
                    type="button"
                    onClick={() =>
                      fetchNearbyDoctors(location, diagnosisResult?.recommended_specialist || 'General Physician')
                    }
                    className="px-2.5 py-1 bg-rose-600 text-white rounded-lg text-[11px] font-medium shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {loadingDoctors ? (
                <div className="p-8 text-center text-xs text-slate-500 font-mono bg-white rounded-2xl border border-teal-100">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-600" />
                  {language === 'bn' ? 'নিকটস্থ ডাক্তার ও হাসপাতাল খোঁজা হচ্ছে...' : 'Searching nearby hospitals and specialists...'}
                </div>
              ) : filteredDoctors.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border border-teal-100">
                  {language === 'bn'
                    ? 'এই ফিল্টারে কোনো তথ্য পাওয়া যায়নি। "সবগুলো" বা অন্য শহর নির্বাচন করুন।'
                    : 'No facilities matched this filter. Try All or update your city.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredDoctors.map((doc, idx) => {
                    const hasCallablePhone = /\d{3,}/.test(doc.phone || '');
                    return (
                      <div
                        key={idx}
                        className="p-4 bg-white rounded-xl border border-teal-100 shadow-sm space-y-2.5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-bold text-xs text-slate-900">{doc.name}</span>
                            <span className="px-2 py-0.5 bg-teal-50 text-teal-800 rounded text-[10px] font-mono font-semibold border border-teal-200 shrink-0">
                              {doc.type}
                            </span>
                          </div>
                          <p className="text-[11px] font-semibold text-teal-700">{doc.specialty}</p>
                          <p className="text-[11px] text-slate-600 mt-0.5">{doc.address}</p>
                          <p className="text-[10px] font-mono text-slate-500 mt-0.5">Hours: {doc.visiting_hours}</p>
                          <p className="text-[10px] font-mono text-slate-500 mt-0.5">Tel: {doc.phone}</p>
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                          {hasCallablePhone ? (
                            <a
                              href={`tel:${doc.phone.replace(/[^\d+]/g, '')}`}
                              className="flex-1 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-medium rounded-lg text-center flex items-center justify-center gap-1 transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>{language === 'bn' ? 'কল করুন' : 'Call Now'}</span>
                            </a>
                          ) : (
                            <a
                              href={`https://www.google.com/search?q=${encodeURIComponent(`${doc.name} ${doc.address} phone`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-medium rounded-lg text-center flex items-center justify-center gap-1 transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>{language === 'bn' ? 'নম্বর খুঁজুন' : 'Find Phone'}</span>
                            </a>
                          )}
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              doc.maps_query || `${doc.name} ${doc.address}`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium rounded-lg flex items-center gap-1 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-teal-600" />
                            <span>{language === 'bn' ? 'ম্যাপে দেখুন' : 'Maps'}</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {doctorSources.length > 0 && (
                <div className="bg-white rounded-xl p-3 border border-slate-200 text-[11px] space-y-1">
                  <div className="font-semibold text-slate-700">Verified Directory Sources:</div>
                  <div className="flex flex-wrap gap-2">
                    {doctorSources.map((src, i) =>
                      src.web?.uri ? (
                        <a
                          key={i}
                          href={src.web.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 hover:underline inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{src.web.title || 'Source'}</span>
                        </a>
                      ) : null
                    )}
                  </div>
                </div>
              )}
                </div>
              )}
            </motion.div>
          )}

          {/* Tab 4: Monthly Profile (Module 6) */}
          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <MonthlyHealthTracker
                language={language}
                age={age}
                gender={gender}
                location={location}
                symptomCheckups={monthlyRecords}
              />
            </motion.div>
          )}

          {/* Tab 5: Hospital Departments & Specialty Diagnostic Hub (Module 7) */}
          {activeTab === 'departments' && (
            <motion.div
              key="departments"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <HospitalDepartmentsHub
                language={language}
                age={age}
                gender={gender}
                location={location}
                onOpenFullRecovery={(symptomsSummary) => {
                  setRecoveryQueryInput(symptomsSummary);
                  void handleGenerateRecoveryForCondition(symptomsSummary);
                }}
              />
            </motion.div>
          )}

          {/* Tab 6: Maternal Health, Pregnancy & Delivery Care Hub (Module 8) */}
          {activeTab === 'maternal' && (
            <motion.div
              key="maternal"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <MaternalHealthHub
                language={language}
                age={age}
                location={location}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Disclaimer Banner */}
      <footer className="max-w-3xl mx-auto px-4 mt-6 mb-20 text-center print:hidden">
        <div className="bg-slate-900 text-slate-300 rounded-xl p-4 text-[11px] leading-relaxed shadow-sm">
          <span className="font-semibold text-white">Medical Disclaimer: </span>
          {t.disclaimer}
        </div>
      </footer>

      {/* Bottom Navigation Bar (5 Clean Tabs) */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-teal-100 shadow-lg print:hidden">
        <div className="max-w-3xl mx-auto px-1 h-16 grid grid-cols-5 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('checkup')}
            className={`flex flex-col items-center justify-center gap-1 px-0.5 min-w-0 transition-colors ${
              activeTab === 'checkup' ? 'text-teal-600' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <Activity className="w-5 h-5 shrink-0" />
            <span className="text-[9.5px] sm:text-[10px] font-semibold truncate max-w-full">{t.tabCheckup}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('departments')}
            className={`flex flex-col items-center justify-center gap-1 px-0.5 min-w-0 transition-colors ${
              activeTab === 'departments' ? 'text-teal-600' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <Building2 className="w-5 h-5 shrink-0" />
            <span className="text-[9.5px] sm:text-[10px] font-semibold truncate max-w-full">{t.tabDepartments}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('maternal')}
            className={`flex flex-col items-center justify-center gap-1 px-0.5 min-w-0 transition-colors ${
              activeTab === 'maternal' ? 'text-rose-600' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <Baby className="w-5 h-5 shrink-0" />
            <span className="text-[9.5px] sm:text-[10px] font-semibold truncate max-w-full">{t.tabMaternal}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex flex-col items-center justify-center gap-1 px-0.5 min-w-0 transition-colors ${
              activeTab === 'profile' ? 'text-teal-600' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <Calendar className="w-5 h-5 shrink-0" />
            <span className="text-[9.5px] sm:text-[10px] font-semibold truncate max-w-full">{t.tabProfile}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('care');
              if (careSubTab === 'doctors') {
                const spec = diagnosisResult?.recommended_specialist || 'General Physician';
                const key = `${location}::${spec}`;
                if (lastFetchedQuery !== key && !loadingDoctors) {
                  fetchNearbyDoctors(location, spec);
                }
              }
            }}
            className={`flex flex-col items-center justify-center gap-1 px-0.5 min-w-0 transition-colors ${
              activeTab === 'care' ? 'text-teal-600' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <Sparkles className="w-5 h-5 shrink-0" />
            <span className="text-[9.5px] sm:text-[10px] font-semibold truncate max-w-full">{t.tabCare}</span>
          </button>
        </div>
      </nav>
      {/* Polite Non-Intrusive Voice Input Fallback Toast */}
      <AnimatePresence>
        {voiceToast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 flex items-start gap-2.5 text-xs"
            role="status"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1.5 leading-relaxed">
              <div>{voiceToast}</div>
              {typeof window !== 'undefined' && window.self !== window.top && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-[11px] font-bold"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{language === 'bn' ? 'নতুন ট্যাবে খুলুন' : 'Open in New Tab'}</span>
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setVoiceToast(null)}
              className="text-slate-400 hover:text-white shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Account, Login & Cloud Sync Modal (Module 9) */}
      {accountModalOpen && (
        <AccountAuthModal
          isOpen={accountModalOpen}
          onClose={() => setAccountModalOpen(false)}
          language={language}
        />
      )}

      {/* Floating AI Voice Robot Assistant (Seba) */}
      <VoiceHealthRobot
        language={language}
        location={location}
        age={age}
        gender={gender}
      />
    </div>
  );
}
