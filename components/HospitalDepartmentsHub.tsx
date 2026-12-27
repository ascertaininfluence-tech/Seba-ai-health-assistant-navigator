'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Stethoscope,
  HeartPulse,
  Utensils,
  Brain,
  Wind,
  Droplets,
  Bone,
  Baby,
  Smile,
  Sparkles,
  Ear,
  Eye,
  Activity,
  Moon,
  Search,
  X,
  ArrowLeft,
  Mic,
  MicOff,
  RefreshCw,
  AlertTriangle,
  ShieldAlert,
  FileText,
  Phone,
  ExternalLink,
  MapPin,
  CheckCircle2,
  ArrowRightLeft,
  Clock
} from 'lucide-react';
import { useHealthCloud } from './FirebaseAuthProvider';

interface DepartmentItem {
  id: string;
  nameBn: string;
  nameEn: string;
  descBn: string;
  descEn: string;
  specialistQuery: string;
  iconName:
    | 'medicine'
    | 'cardiology'
    | 'gastro'
    | 'neurology'
    | 'pulmonology'
    | 'nephrology'
    | 'orthopedics'
    | 'gynecology'
    | 'pediatrics'
    | 'dermatology'
    | 'ent'
    | 'ophthalmology'
    | 'endocrinology'
    | 'psychiatry';
  symptoms: { bn: string; en: string }[];
}

interface DepartmentDiagnosisResult {
  primary_department: string;
  secondary_department: string;
  is_mismatch: boolean;
  recommended_redirect_department_id: string;
  cross_department_alert: string;
  condition_category?: string;
  condition_category_label?: string;
  urgency_level: string;
  urgency_title: string;
  specialist_query: string;
  probable_conditions: Array<{
    condition_name: string;
    icd11_code: string;
    probability: string;
    clinical_reasoning: string;
  }>;
  essential_tests: string[];
  holistic_recovery_summary: {
    diet_advice: string[];
    immediate_precautions: string[];
  };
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

interface HospitalDepartmentsHubProps {
  language: 'bn' | 'en';
  age: number;
  gender: string;
  location: string;
  onOpenFullRecovery?: (symptomsSummary: string) => void;
}

const HOSPITAL_DEPARTMENTS: DepartmentItem[] = [
  {
    id: 'medicine',
    nameBn: '১. মেডিসিন বিভাগ',
    nameEn: '1. Internal Medicine',
    descBn: 'জ্বর, ডেঙ্গু, টাইফয়েড, সংক্রমণ ও সাধারণ শারীরিক রোগ',
    descEn: 'Fever, Dengue, Typhoid, systemic infections & general adult care',
    specialistQuery: 'Internal Medicine Specialist',
    iconName: 'medicine',
    symptoms: [
      { bn: 'উচ্চ মাত্রার জ্বর বা কাঁপুনি', en: 'High fever with chills' },
      { bn: 'তীব্র শারীরিক দুর্বলতা ও অবসাদ', en: 'Severe generalized fatigue' },
      { bn: 'সন্ধ্যায় হালকা জ্বর জ্বর ভাব', en: 'Evening low-grade fever' },
      { bn: 'শরীর ও হাড়ে তীব্র ব্যথা (ডেঙ্গু/ভাইরাল লক্ষণ)', en: 'Severe body and bone ache' },
      { bn: 'চোখের পেছনে ব্যথা ও ত্বকে লালচে র‍্যাশ', en: 'Retro-orbital pain and skin rash' },
      { bn: 'কারণ ছাড়াই ওজন কমে যাওয়া', en: 'Unexplained weight loss' },
      { bn: 'গলা বা বগলের গ্রন্থি ফুলে যাওয়া', en: 'Swollen lymph nodes' },
      { bn: 'অবিরাম ক্ষুধামন্দা ও বমি ভাব', en: 'Persistent loss of appetite & nausea' },
      { bn: 'রক্তশূন্যতা বা ফ্যাকাসে ত্বক', en: 'Pale skin / suspected anemia' },
      { bn: 'রাত্রে অতিরিক্ত ঘাম হওয়া', en: 'Night sweats' },
      { bn: 'বহু অঙ্গ জুড়ে অস্পষ্ট ব্যথা', en: 'Multi-system generalized discomfort' }
    ]
  },
  {
    id: 'cardiology',
    nameBn: '২. হৃদরোগ বিভাগ',
    nameEn: '2. Cardiology',
    descBn: 'বুকে ব্যথা, উচ্চ রক্তচাপ, বুক ধড়ফড় ও হার্টের সমস্যা',
    descEn: 'Chest pain, hypertension, palpitations & heart conditions',
    specialistQuery: 'Cardiologist',
    iconName: 'cardiology',
    symptoms: [
      { bn: 'বুকের মাঝখানে বা বাম দিকে চাপ ও ব্যথা', en: 'Central or left-sided chest pain/pressure' },
      { bn: 'বাম হাত, কাঁধ, পিঠ বা চোয়ালে ছড়ানো ব্যথা', en: 'Pain radiating to left arm, jaw, or back' },
      { bn: 'বুকে ব্যথার সাথে প্রচণ্ড ঠান্ডা ঘাম হওয়া', en: 'Chest pain with profuse cold sweating' },
      { bn: 'অল্প পরিশ্রমে বা সিঁড়ি ভাঙলে শ্বাসকষ্ট', en: 'Exertional shortness of breath' },
      { bn: 'চিত হয়ে শুলে শ্বাসকষ্ট বেড়ে যাওয়া (অর্থোপনিয়া)', en: 'Difficulty breathing lying flat (Orthopnea)' },
      { bn: 'অনিয়মিত বা অতিরিক্ত বুক ধড়ফড় করা', en: 'Irregular heartbeat or palpitations' },
      { bn: 'উচ্চ রক্তচাপ (১৪০/৯০ mmHg বা বেশি)', en: 'Uncontrolled high blood pressure' },
      { bn: 'হঠাৎ মাথা ঘুরে পড়ে যাওয়া বা অজ্ঞান হওয়া', en: 'Sudden syncope or fainting spells' },
      { bn: 'পায়ের গোড়ালি ও পাতা ফুলে যাওয়া', en: 'Bilateral ankle/leg swelling (Edema)' },
      { bn: 'ঠোঁট বা আঙুলের ডগা নীলচে হয়ে যাওয়া', en: 'Bluish lips or fingertips (Cyanosis)' }
    ]
  },
  {
    id: 'gastro',
    nameBn: '৩. পরিপাকতন্ত্র ও লিভার',
    nameEn: '3. Gastroenterology & Hepatology',
    descBn: 'গ্যাস্ট্রিক, আলসার, আইবিএস, জন্ডিস ও লিভারের রোগ',
    descEn: 'Acid reflux, ulcers, IBS, fatty liver, jaundice & GI disorders',
    specialistQuery: 'Gastroenterologist',
    iconName: 'gastro',
    symptoms: [
      { bn: 'বুকজ্বালা বা টক ঢেঁকুর ওঠা (এসিড রিফ্লাক্স)', en: 'Heartburn or acid regurgitation' },
      { bn: 'পেটের উপরের মাঝখানে জ্বালাপোড়া বা ব্যথা', en: 'Epigastric burning or ulcer pain' },
      { bn: 'খাওয়ার পর পেট ফাঁপা ও ভারী লাগা', en: 'Post-meal bloating and fullness' },
      { bn: 'ডান পাঁজরের নিচে ব্যথা (লিভার/পিত্তথলি)', en: 'Right upper quadrant pain (Liver/Gallbladder)' },
      { bn: 'চোখ ও প্রস্রাব হলুদ হওয়া (জন্ডিস)', en: 'Jaundice (yellow eyes/urine)' },
      { bn: 'রক্তবমি হওয়া বা আলকাতরার মতো কালো পায়খানা', en: 'Vomiting blood or black tarry stool' },
      { bn: 'দীর্ঘস্থায়ী ডায়রিয়া বা পায়খানার সাথে আম যাওয়া', en: 'Chronic diarrhea or mucus in stool' },
      { bn: 'মলদ্বারে ব্যথা বা তাজা লাল রক্তপাত', en: 'Rectal bleeding or anal pain' },
      { bn: 'খাবার গিলতে কষ্ট বা গলায় আটকে যাওয়া', en: 'Difficulty swallowing (Dysphagia)' },
      { bn: 'পেটে পানি জমা বা পেট অস্বাভাবিক ফুলে যাওয়া', en: 'Abdominal fluid swelling (Ascites)' },
      { bn: 'ক্রনিক কোষ্ঠকাঠিন্য ও মলত্যাগে পরিবর্তন', en: 'Chronic constipation or altered bowel habits' }
    ]
  },
  {
    id: 'neurology',
    nameBn: '৪. স্নায়ুরোগ বিভাগ',
    nameEn: '4. Neurology',
    descBn: 'মাইগ্রেন, স্ট্রোক, খিঁচুনি, মাথা ঘোরা ও নার্ভের ব্যথা',
    descEn: 'Migraine, stroke signs, seizures, vertigo & neuropathy',
    specialistQuery: 'Neurologist',
    iconName: 'neurology',
    symptoms: [
      { bn: 'একপাশে দপদপ করা তীব্র মাথাব্যথা (মাইগ্রেন)', en: 'Severe throbbing one-sided headache' },
      { bn: 'হঠাৎ শরীরের একপাশ অবশ বা দুর্বল হয়ে যাওয়া', en: 'Sudden one-sided weakness or numbness' },
      { bn: 'কথা জড়িয়ে যাওয়া বা অস্পষ্ট কথা বলা', en: 'Slurred speech or difficulty speaking' },
      { bn: 'মুখের একপাশ বেঁকে যাওয়া', en: 'Facial drooping' },
      { bn: 'খিঁচুনি বা মৃগী রোগের অ্যাটাক', en: 'Seizures or convulsions' },
      { bn: 'চারপাশ ঘুরে যাওয়ার মতো ভার্টিগো', en: 'Spinning vertigo or severe dizziness' },
      { bn: 'হাত ও পা ঝিনঝিন করা বা জ্বালাপোড়া (নিউরোপ্যাথি)', en: 'Tingling/burning peripheral neuropathy' },
      { bn: 'হাঁটার সময় ভারসাম্য হারানো', en: 'Loss of balance or unsteady gait' },
      { bn: 'হাত-পা কাঁপা (ট্রেমর / পারকিনসন লক্ষণ)', en: 'Resting hand tremors' },
      { bn: 'স্মৃতিশক্তি কমে যাওয়া বা বিভ্রান্তি', en: 'Progressive memory loss or confusion' },
      { bn: 'ঘাড় শক্ত হয়ে যাওয়ার সাথে তীব্র মাথাব্যথা', en: 'Severe headache with stiff neck' }
    ]
  },
  {
    id: 'pulmonology',
    nameBn: '৫. বক্ষব্যাধি ও শ্বাসতন্ত্র',
    nameEn: '5. Pulmonology',
    descBn: 'অ্যাজমা, সিওপিডি, নিউমোনিয়া, যক্ষ্মা ও ফুসফুসের রোগ',
    descEn: 'Asthma, COPD, pneumonia, tuberculosis & chronic cough',
    specialistQuery: 'Pulmonologist',
    iconName: 'pulmonology',
    symptoms: [
      { bn: '৩ সপ্তাহের বেশি স্থায়ী কাশি', en: 'Persistent cough > 3 weeks' },
      { bn: 'শ্বাস নেওয়ার সময় বুকে শোঁ শোঁ শব্দ (হাঁপানি)', en: 'Audible wheezing or asthma flare' },
      { bn: 'কাশির সাথে রক্ত বা লালচে কফ যাওয়া', en: 'Coughing up blood (Hemoptysis)' },
      { bn: 'সন্ধ্যায় জ্বর, রাতে ঘাম ও ওজন হ্রাস', en: 'Evening fever, night sweats & weight loss' },
      { bn: 'হলুদ বা সবুজ রঙের ঘন কফ ওঠা', en: 'Thick yellow/green sputum production' },
      { bn: 'শ্বাস নিলে বুকে সুঁচ ফোটানো ব্যথা (প্লুরিসি)', en: 'Sharp pain on deep breathing' },
      { bn: 'বিশ্রামের সময়ও তীব্র শ্বাসকষ্ট', en: 'Shortness of breath even at rest' },
      { bn: 'ঘুমের মধ্যে শ্বাস বন্ধ হয়ে জেগে ওঠা', en: 'Waking up gasping for air' },
      { bn: 'ধুলোবালি বা ঠান্ডায় শ্বাসকষ্ট বেড়ে যাওয়া', en: 'Dust or cold-triggered dyspnea' },
      { bn: 'অক্সিজেন মাত্রা (SpO2) ৯৪%-এর নিচে নামা', en: 'Low oxygen saturation (SpO2 < 94%)' }
    ]
  },
  {
    id: 'nephrology',
    nameBn: '৬. কিডনি ও মূত্রতন্ত্র',
    nameEn: '6. Nephrology & Urology',
    descBn: 'কিডনি পাথর, ইউটিআই, প্রোস্টেট ও কিডনি জটিলতা',
    descEn: 'Kidney stones, UTI, CKD, proteinuria & prostate issues',
    specialistQuery: 'Nephrologist',
    iconName: 'nephrology',
    symptoms: [
      { bn: 'প্রস্রাবে তীব্র জ্বালাপোড়া বা ব্যথা', en: 'Burning or painful urination' },
      { bn: 'প্রস্রাবের সাথে রক্ত যাওয়া', en: 'Visible blood in urine' },
      { bn: 'কোমরের পেছন থেকে কুঁচকিতে ছড়ানো তীব্র ব্যথা', en: 'Severe flank pain radiating to groin' },
      { bn: 'সকালে চোখের পাতা ও পা ফুলে যাওয়া', en: 'Morning puffy eyelids & ankle swelling' },
      { bn: 'অতিরিক্ত ফেনাযুক্ত প্রস্রাব (প্রোটিন যাওয়া)', en: 'Persistently foamy urine' },
      { bn: 'প্রস্রাবের পরিমাণ হঠাৎ কমে যাওয়া', en: 'Markedly reduced urine output' },
      { bn: 'রাতে বারবার প্রস্রাবের বেগ ও ফোঁটায় ফোঁটায় পড়া', en: 'Nocturia, weak stream or dribbling' },
      { bn: 'প্রস্রাব আটকে যাওয়া বা তলপেটে চাপ', en: 'Urinary retention or bladder fullness' },
      { bn: 'কিডনি রোগের সাথে উচ্চ রক্তচাপ ও বমি ভাব', en: 'Nausea & resistant high BP' },
      { bn: 'অণ্ডকোষে ব্যথা বা ফুলে যাওয়া', en: 'Scrotal or testicular pain/swelling' }
    ]
  },
  {
    id: 'orthopedics',
    nameBn: '৭. হাড় ও অর্থোপেডিক্স',
    nameEn: '7. Orthopedics',
    descBn: 'হাঁটু-কোমর ব্যথা, বাত, ফ্র্যাকচার ও স্পোর্টস ইনজুরি',
    descEn: 'Back pain, arthritis, fractures, disc prolapse & joint care',
    specialistQuery: 'Orthopedic Specialist',
    iconName: 'orthopedics',
    symptoms: [
      { bn: 'কোমরের নিচে ব্যথা ও পায়ের দিকে ছড়িয়ে পড়া (PLID/সায়াটিকা)', en: 'Lower back pain radiating down leg' },
      { bn: 'হাঁটু ফুলে যাওয়া, ব্যথা বা কটকট শব্দ', en: 'Swollen, painful, or clicking knee' },
      { bn: 'সকালে ঘুম থেকে উঠে জয়েন্ট শক্ত হয়ে থাকা', en: 'Morning joint stiffness > 30 mins' },
      { bn: 'আঘাতের পর হাড়ে তীব্র ব্যথা বা নাড়াতে না পারা', en: 'Post-injury severe bone pain / fracture sign' },
      { bn: 'পায়ে বা আঙুলের গোড়ায় লাল ও গরম হয়ে ব্যথা (গাউট)', en: 'Acute red/hot swollen joint (Gout)' },
      { bn: 'ঘাড় ব্যথা ও হাতে ঝিনঝিন ভাব', en: 'Neck pain radiating to arm/fingers' },
      { bn: 'কাঁধ তুলতে না পারা (ফ্রোজেন শোল্ডার)', en: 'Restricted shoulder movement' },
      { bn: 'সকালে পা ফেলার সাথে সাথে গোড়ালিতে ব্যথা', en: 'Morning heel pain on first steps' },
      { bn: 'কব্জি ব্যথা ও আঙুল অবশ হওয়া (কার্পাল টানেল)', en: 'Wrist pain & finger numbness' },
      { bn: 'পেশী ও হাড়ে দীর্ঘস্থায়ী দুর্বলতা', en: 'Chronic bone ache & muscle weakness' }
    ]
  },
  {
    id: 'gynecology',
    nameBn: '৮. স্ত্রীরোগ ও প্রসূতি',
    nameEn: '8. Gynecology & Obstetrics',
    descBn: 'মাসিক সমস্যা, পিসিওএস, গর্ভকালীন সেবা ও স্তন স্বাস্থ্য',
    descEn: 'Menstrual disorders, PCOS, prenatal care & women’s health',
    specialistQuery: 'Gynecologist',
    iconName: 'gynecology',
    symptoms: [
      { bn: 'অনিয়মিত বা দীর্ঘদিন মাসিক বন্ধ থাকা', en: 'Irregular or missed periods' },
      { bn: 'মাসিকের সময় অতিরিক্ত রক্তস্রাব', en: 'Heavy menstrual bleeding' },
      { bn: 'মাসিকের সময় অসহনীয় তলপেট ব্যথা', en: 'Severe menstrual cramps (Dysmenorrhea)' },
      { bn: 'অস্বাভাবিক সাদাস্রাব বা দুর্গন্ধ ও চুলকানি', en: 'Abnormal vaginal discharge or itching' },
      { bn: 'গর্ভাবস্থায় রক্তপাত বা তীব্র পেট ব্যথা', en: 'Pregnancy bleeding or severe abdominal pain' },
      { bn: 'গর্ভাবস্থায় উচ্চ রক্তচাপ, তীব্র মাথাব্যথা বা পা ফোলা', en: 'Pregnancy high BP, headache or swelling' },
      { bn: 'স্তনে চাকা অনুভব করা বা ব্যথা', en: 'Breast lump, pain, or nipple discharge' },
      { bn: 'পিসিওএস লক্ষণ (ওজন বৃদ্ধি, মুখে লোম)', en: 'PCOS signs (weight gain, facial hair)' },
      { bn: 'তলপেটে দীর্ঘস্থায়ী ব্যথা বা চাপ', en: 'Chronic pelvic pain or pressure' },
      { bn: 'মেনোপজ সংক্রান্ত গরম ভাপ বা অস্বস্তি', en: 'Menopausal hot flashes or bleeding' }
    ]
  },
  {
    id: 'pediatrics',
    nameBn: '৯. শিশুরোগ বিভাগ',
    nameEn: '9. Pediatrics',
    descBn: 'নবজাতক ও শিশুদের জ্বর, কাশি, ডায়রিয়া ও বৃদ্ধিজনিত সমস্যা',
    descEn: 'Child fever, cough, diarrhea, nutrition & developmental care',
    specialistQuery: 'Pediatrician',
    iconName: 'pediatrics',
    symptoms: [
      { bn: 'শিশুর উচ্চ জ্বর (১০২°F বা বেশি)', en: 'High fever in child (>= 102°F)' },
      { bn: 'শিশু খেতে না চাওয়া বা বুকের দুধ টানতে না পারা', en: 'Poor feeding or refusal to feed' },
      { bn: 'দ্রুত শ্বাস নেওয়া বা পাঁজরের নিচে ডেবে যাওয়া', en: 'Fast breathing or chest indrawing' },
      { bn: 'বারবার পাতলা পায়খানা ও পানিশূন্যতার লক্ষণ', en: 'Frequent watery diarrhea & dehydration' },
      { bn: 'শিশুর শরীরে লালচে দানা বা ফুসকুড়ি', en: 'Skin rash or measles-like spots' },
      { bn: 'জ্বরের সাথে খিঁচুনি হওয়া', en: 'Febrile seizures / convulsions' },
      { bn: 'শিশুর কানে ব্যথা বা কান ধরে কান্নাকাটি', en: 'Ear tugging, crying, or ear discharge' },
      { bn: 'বয়স অনুযায়ী ওজন বা উচ্চতা না বাড়া', en: 'Poor weight gain / growth delay' },
      { bn: 'নবজাতকের চোখ বা ত্বক হলুদ হওয়া (জন্ডিস)', en: 'Newborn jaundice (yellow skin/eyes)' },
      { bn: 'অস্বাভাবিক ঝিমানো ভাব বা নিস্তেজ হয়ে পড়া', en: 'Unusual lethargy or excessive sleepiness' }
    ]
  },
  {
    id: 'dermatology',
    nameBn: '১০. চর্ম ও যৌনরোগ',
    nameEn: '10. Dermatology',
    descBn: 'একজিমা, দাদ, সোরিয়াসিস, চুল পড়া ও এলার্জি',
    descEn: 'Eczema, fungal infections, acne, vitiligo, hair fall & allergies',
    specialistQuery: 'Dermatologist',
    iconName: 'dermatology',
    symptoms: [
      { bn: 'তীব্র চুলকানি ও লাল চাকা (আর্টিকেরিয়া)', en: 'Severe itching and hives (Urticaria)' },
      { bn: 'গোল আকৃতির দাদ বা ছত্রাক সংক্রমণ', en: 'Ring-shaped fungal rash (Ringworm)' },
      { bn: 'ত্বক শুষ্ক, খসখসে হয়ে ফেটে যাওয়া (একজিমা)', en: 'Dry, scaly, cracked patches (Eczema)' },
      { bn: 'অতিরিক্ত চুল পড়া বা টাক পড়া', en: 'Excessive hair fall or patchy hair loss' },
      { bn: 'মুখে তীব্র ব্রণ ও দাগ', en: 'Severe inflammatory acne' },
      { bn: 'ত্বকে সাদা দাগ (শ্বেতী রোগ)', en: 'Depigmented white patches (Vitiligo)' },
      { bn: 'পুঁজযুক্ত ফোসকা বা ফোঁড়া', en: 'Blisters, pustules, or recurring boils' },
      { bn: 'তিলের আকার, রঙ বা আকৃতি পরিবর্তন', en: 'Changing mole size, color, or bleeding' },
      { bn: 'নখের রঙ পরিবর্তন বা ভেঙে যাওয়া', en: 'Thickened, discolored, or brittle nails' },
      { bn: 'অস্বাভাবিক ঘা বা দীর্ঘদিন না শুকানো ক্ষত', en: 'Non-healing skin ulcer or lesion' }
    ]
  },
  {
    id: 'ent',
    nameBn: '১১. নাক, কান ও গলা',
    nameEn: '11. ENT (Otolaryngology)',
    descBn: 'সাইনাস, টনসিল, কানে ব্যথা, নাক ডাকা ও গলার স্বর পরিবর্তন',
    descEn: 'Sinusitis, tonsillitis, ear infection, vertigo & voice disorders',
    specialistQuery: 'ENT Specialist',
    iconName: 'ent',
    symptoms: [
      { bn: 'কানে তীব্র ব্যথা বা পুঁজ/পানি পড়া', en: 'Severe earache or ear discharge' },
      { bn: 'কানে কম শোনা বা কানে ভোঁ ভোঁ শব্দ (টিনিটাস)', en: 'Hearing loss or ringing in ears' },
      { bn: 'টনসিল ফুলে যাওয়া ও গিলতে তীব্র ব্যথা', en: 'Swollen tonsils & painful swallowing' },
      { bn: 'নাক বন্ধ থাকা ও কপাল-গালে সাইনাসের ব্যথা', en: 'Nasal blockage & facial sinus pressure' },
      { bn: 'বারবার নাক দিয়ে রক্ত পড়া', en: 'Recurrent nosebleeds (Epistaxis)' },
      { bn: 'দুই সপ্তাহের বেশি গলার স্বর বসে থাকা', en: 'Hoarseness lasting > 2 weeks' },
      { bn: 'ঘ্রাণশক্তি কমে যাওয়া বা না পাওয়া', en: 'Loss of sense of smell' },
      { bn: 'সকালে হাঁচি, নাক দিয়ে পানি পড়া (নাকের এলার্জি)', en: 'Allergic sneezing & watery nasal drip' },
      { bn: 'গলায় মাংসপিণ্ড বা চাকা অনুভব করা', en: 'Lump sensation in throat or neck' },
      { bn: 'রাতে তীব্র নাক ডাকা', en: 'Loud chronic snoring' }
    ]
  },
  {
    id: 'ophthalmology',
    nameBn: '১২. চক্ষু বিভাগ',
    nameEn: '12. Ophthalmology',
    descBn: 'দৃষ্টিশক্তি হ্রাস, ছানি, গ্লুকোমা, চোখ লাল ও অ্যালার্জি',
    descEn: 'Blurred vision, cataract, glaucoma, red eyes & retinal care',
    specialistQuery: 'Ophthalmologist',
    iconName: 'ophthalmology',
    symptoms: [
      { bn: 'হঠাৎ বা ধীরে ধীরে চোখে ঝাপসা দেখা', en: 'Sudden or gradual blurred vision' },
      { bn: 'চোখ লাল হওয়া, ব্যথা ও পানি পড়া', en: 'Red, painful, watery eyes' },
      { bn: 'চোখে আলোর ঝলকানি বা ভাসমান কালো বিন্দু দেখা', en: 'Flashes of light or floaters' },
      { bn: 'রাতে বা কম আলোতে দেখতে অসুবিধা', en: 'Night vision difficulty' },
      { bn: 'একটি জিনিস দুটি দেখা (ডাবল ভিশন)', en: 'Double vision (Diplopia)' },
      { bn: 'চোখে ভারী চাপ ও আলোর চারপাশে রঙিন বলয় দেখা', en: 'Eye pressure & halos around lights' },
      { bn: 'চোখে তীব্র জ্বালাপোড়া ও শুষ্কতা', en: 'Severe dry eyes or burning sensation' },
      { bn: 'সকালে ঘুম থেকে উঠে চোখের পাতা লেগে থাকা', en: 'Sticky yellow eye discharge' },
      { bn: 'চোখের পাতায় গোটা বা অঞ্জনি হওয়া', en: 'Painful eyelid swelling (Stye/Chalazion)' },
      { bn: 'ডায়াবেটিস রোগীর দৃষ্টিশক্তি কমে যাওয়া', en: 'Diabetic vision changes' }
    ]
  },
  {
    id: 'endocrinology',
    nameBn: '১৩. হরমোন ও ডায়াবেটিস',
    nameEn: '13. Endocrinology',
    descBn: 'ডায়াবেটিস, থাইরয়েড, গলগণ্ড ও হরমোন ভারসাম্যহীনতা',
    descEn: 'Diabetes, thyroid disorders, PCOS, pituitary & adrenal care',
    specialistQuery: 'Endocrinologist',
    iconName: 'endocrinology',
    symptoms: [
      { bn: 'অতিরিক্ত পিপাসা ও ঘন ঘন প্রস্রাব হওয়া', en: 'Excessive thirst & frequent urination' },
      { bn: 'কারণ ছাড়াই দ্রুত ওজন কমে যাওয়া বা বেড়ে যাওয়া', en: 'Rapid unexplained weight loss or gain' },
      { bn: 'গলার সামনের দিক ফুলে যাওয়া (গলগণ্ড)', en: 'Neck swelling (Goiter / Thyroid nodule)' },
      { bn: 'অতিরিক্ত গরম বা ঠান্ডা সহ্য করতে না পারা', en: 'Severe heat or cold intolerance' },
      { bn: 'বুক ধড়ফড় করা ও হাত কাঁপা (হাইপারথাইরয়েড)', en: 'Hand tremors & racing pulse' },
      { bn: 'রক্তে সুগার কমে ঘাম ও মাথা ঘোরা (হাইপোগ্লাইসেমিয়া)', en: 'Hypoglycemia episodes (sweating/dizziness)' },
      { bn: 'অতিরিক্ত ক্লান্তি, শুষ্ক ত্বক ও চুল পড়া', en: 'Extreme fatigue, dry skin & hair loss' },
      { bn: 'ঘাড় বা বগলের ত্বক কালো ও পুরু হয়ে যাওয়া', en: 'Dark thickened neck creases (Insulin resistance)' },
      { bn: 'নারীদের মুখে অতিরিক্ত লোম ও অনিয়মিত মাসিক', en: 'Hirsutism & irregular periods' },
      { bn: 'অস্বাভাবিক ক্ষুধা লাগা সত্ত্বেও দুর্বলতা', en: 'Excessive hunger with weakness' }
    ]
  },
  {
    id: 'psychiatry',
    nameBn: '১৪. মনোরোগ ও মানসিক স্বাস্থ্য',
    nameEn: '14. Psychiatry',
    descBn: 'উদ্বেগ, বিষণ্ণতা, প্যানিক অ্যাটাক, অনিদ্রা ও ওসিডি',
    descEn: 'Anxiety, depression, panic disorder, insomnia & OCD care',
    specialistQuery: 'Psychiatrist',
    iconName: 'psychiatry',
    symptoms: [
      { bn: 'টানা ২ সপ্তাহের বেশি মন খারাপ বা বিষণ্ণতা', en: 'Persistent sadness > 2 weeks' },
      { bn: 'অতিরিক্ত দুশ্চিন্তা বা নিয়ন্ত্রণহীন উদ্বেগ', en: 'Uncontrollable excessive worry' },
      { bn: 'হঠাৎ তীব্র আতঙ্ক, শ্বাসকষ্ট ও বুক ধড়ফড় (প্যানিক অ্যাটাক)', en: 'Sudden panic attacks' },
      { bn: 'রাতে ঘুম না আসা বা বারবার ঘুম ভেঙে যাওয়া', en: 'Chronic insomnia or broken sleep' },
      { bn: 'কোনো কাজে আগ্রহ বা আনন্দ না পাওয়া', en: 'Loss of interest or pleasure' },
      { bn: 'একই চিন্তা বা কাজ বারবার করার প্রবণতা (ওসিডি)', en: 'Intrusive repetitive thoughts/rituals (OCD)' },
      { bn: 'তীব্র মানসিক অবসাদ ও মনোযোগের অভাব', en: 'Mental burnout & poor concentration' },
      { bn: 'খিটখিটে মেজাজ বা হঠাৎ রাগের বিস্ফোরণ', en: 'Severe irritability or anger outbursts' },
      { bn: 'অতীতের ট্রমা বা দুঃস্বপ্নে আতঙ্কিত হওয়া', en: 'Nightmares or trauma flashbacks' },
      { bn: 'নিজেকে মূল্যহীন মনে হওয়া বা চরম হতাশা', en: 'Feelings of worthlessness or hopelessness' }
    ]
  }
];

function renderDeptIcon(iconName: DepartmentItem['iconName'], className = 'w-5 h-5') {
  switch (iconName) {
    case 'medicine':
      return <Stethoscope className={className} />;
    case 'cardiology':
      return <HeartPulse className={className} />;
    case 'gastro':
      return <Utensils className={className} />;
    case 'neurology':
      return <Brain className={className} />;
    case 'pulmonology':
      return <Wind className={className} />;
    case 'nephrology':
      return <Droplets className={className} />;
    case 'orthopedics':
      return <Bone className={className} />;
    case 'gynecology':
      return <Baby className={className} />;
    case 'pediatrics':
      return <Smile className={className} />;
    case 'dermatology':
      return <Sparkles className={className} />;
    case 'ent':
      return <Ear className={className} />;
    case 'ophthalmology':
      return <Eye className={className} />;
    case 'endocrinology':
      return <Activity className={className} />;
    case 'psychiatry':
      return <Moon className={className} />;
  }
}

export default function HospitalDepartmentsHub({
  language,
  age,
  gender,
  location,
  onOpenFullRecovery
}: HospitalDepartmentsHubProps) {
  const { saveDiagnosisRecord } = useHealthCloud();
  const [deptSearch, setDeptSearch] = useState<string>('');
  const [selectedDept, setSelectedDept] = useState<DepartmentItem | null>(null);

  // Consultation form state
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [duration, setDuration] = useState<string>('1-3 days');
  const [severity, setSeverity] = useState<number>(5);
  const [customNotes, setCustomNotes] = useState<string>('');

  // Voice input state
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceInterim, setVoiceInterim] = useState<string>('');
  const [voiceToast, setVoiceToast] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Diagnosis & Real-time doctors state
  const [loadingDiagnosis, setLoadingDiagnosis] = useState<boolean>(false);
  const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
  const [diagnosisResult, setDiagnosisResult] = useState<DepartmentDiagnosisResult | null>(null);

  const [doctorsList, setDoctorsList] = useState<DoctorCardItem[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState<boolean>(false);
  const [doctorsNotice, setDoctorsNotice] = useState<string | null>(null);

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

  const filteredDepartments = HOSPITAL_DEPARTMENTS.filter((dept) => {
    const q = deptSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      dept.nameBn.toLowerCase().includes(q) ||
      dept.nameEn.toLowerCase().includes(q) ||
      dept.descBn.toLowerCase().includes(q) ||
      dept.descEn.toLowerCase().includes(q)
    );
  });

  const fetchDepartmentDoctors = useCallback(async (locQuery: string, specialtyQuery: string) => {
    setLoadingDoctors(true);
    setDoctorsNotice(null);
    try {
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
        setDoctorsList(data.doctors);
        setDoctorsNotice(data.notice || null);
      } else {
        setDoctorsList([]);
        setDoctorsNotice(data.error || 'Could not load department specialists.');
      }
    } catch {
      setDoctorsList([]);
    } finally {
      setLoadingDoctors(false);
    }
  }, []);

  const openDepartment = (dept: DepartmentItem, preserveNotes = false) => {
    setSelectedDept(dept);
    setSelectedSymptoms([]);
    setDiagnosisResult(null);
    setDiagnosisError(null);
    setDoctorsList([]);
    setDoctorsNotice(null);
    if (!preserveNotes) {
      setCustomNotes('');
      setSeverity(5);
      setDuration('1-3 days');
    }
  };

  const toggleSymptom = (symText: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symText) ? prev.filter((item) => item !== symText) : [...prev, symText]
    );
  };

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
          ? 'আপনার ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়। অনুগ্রহ করে টাইপ করে লিখুন।'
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
          const item = event.results[i];
          const t = item?.[0]?.transcript || '';
          if (item.isFinal) finalText += t;
          else interimText += t;
        }
        if (finalText.trim()) {
          const clean = finalText.trim();
          setCustomNotes((prev) => (prev.trim() ? `${prev.trim()} ${clean}` : clean));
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
              ? 'মাইক্রোফোন অনুমতি বা ভয়েস ইনপুটে সমস্যা হয়েছে। অনুগ্রহ করে টাইপ করুন।'
              : 'Microphone permission unavailable or voice error. Please type manually.'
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
          : 'Could not start voice recognition. Please type manually.'
      );
    }
  };

  const handleRunDepartmentDiagnosis = async () => {
    if (!selectedDept) return;
    setLoadingDiagnosis(true);
    setDiagnosisError(null);
    setDiagnosisResult(null);

    try {
      const res = await fetch('/api/department-diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          age,
          gender,
          location,
          department_id: selectedDept.id,
          department_name_en: selectedDept.nameEn,
          department_name_bn: selectedDept.nameBn,
          selected_symptoms: selectedSymptoms,
          duration,
          severity,
          custom_notes: customNotes
        })
      });

      const text = await res.text();
      let data: DepartmentDiagnosisResult & { error?: string };
      try {
        data = JSON.parse(text);
      } catch {
        data = { error: `Server returned status ${res.status}` } as DepartmentDiagnosisResult & { error?: string };
      }

      if (!res.ok) {
        throw new Error(data.error || 'Specialty diagnosis failed.');
      }

      setDiagnosisResult(data);
      void saveDiagnosisRecord({
        id: `dept_${Date.now()}`,
        sourceType: 'department',
        title:
          data.probable_conditions?.[0]?.condition_name ||
          (language === 'bn' ? selectedDept.nameBn : selectedDept.nameEn),
        subtitle: language === 'bn' ? selectedDept.nameBn : selectedDept.nameEn,
        triageTier: data.urgency_level || 'SPECIALIST',
        triageTitle: data.urgency_title || (language === 'bn' ? 'বিভাগীয় মূল্যায়ন' : 'Department Assessment'),
        score: (data.urgency_level || '').toUpperCase().includes('EMERGENCY') ? 45 : 70,
        symptomsSummary: [...selectedSymptoms, customNotes].filter(Boolean).join(', '),
        icd11Codes: (data.probable_conditions || [])
          .map((c) => c.icd11_code)
          .filter(Boolean)
          .slice(0, 6),
        recommendedSpecialist: data.specialist_query || selectedDept.specialistQuery,
        clinicalSummary: data.probable_conditions?.[0]?.clinical_reasoning || data.cross_department_alert || '',
        recommendedTests: (data.essential_tests || []).slice(0, 10),
        createdAtLabel: new Date().toLocaleDateString(),
      });
      const specQuery = data.specialist_query || selectedDept.specialistQuery;
      fetchDepartmentDoctors(location, specQuery);
    } catch (err) {
      setDiagnosisError(err instanceof Error ? err.message : 'Failed to run specialty AI diagnosis.');
      // Still load department doctors for convenience so the user gets immediate local specialist access
      fetchDepartmentDoctors(location, selectedDept.specialistQuery);
    } finally {
      setLoadingDiagnosis(false);
    }
  };

  // Grid View of 14 Hospital Specialty Departments
  if (!selectedDept) {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {language === 'bn'
                  ? 'হাসপাতাল বিভাগসমূহ ও বিশেষজ্ঞ ডায়াগনস্টিক হাব'
                  : 'Hospital Departments & Specialty Diagnostic Hub'}
              </h2>
              <p className="text-xs text-slate-500">
                {language === 'bn'
                  ? '১৪টি বিশেষায়িত হাসপাতাল বিভাগ থেকে আপনার প্রয়োজনীয় বিভাগ নির্বাচন করুন'
                  : 'Select from 14 medical specialties for targeted AI triage, lab tests & nearby specialists'}
              </p>
            </div>
            <span className="px-2.5 py-1 bg-teal-50 text-teal-800 border border-teal-200 rounded-lg text-[11px] font-mono font-semibold">
              14 {language === 'bn' ? 'টি বিভাগ' : 'Departments'}
            </span>
          </div>

          {/* Search Departments Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={deptSearch}
              onChange={(e) => setDeptSearch(e.target.value)}
              placeholder={
                language === 'bn'
                  ? 'বিভাগ খুঁজুন (যেমন: হৃদরোগ, গ্যাস্ট্রো, কিডনি, চর্ম, Cardiology)...'
                  : 'Search department (e.g. Cardiology, Gastro, ENT, Neurology)...'
              }
              className="w-full pl-9 pr-8 py-2.5 text-xs rounded-xl border border-teal-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
            {deptSearch && (
              <button
                type="button"
                onClick={() => setDeptSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* 14 Departments Responsive Grid */}
          {filteredDepartments.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
              {language === 'bn' ? 'কোনো বিভাগ খুঁজে পাওয়া যায়নি।' : 'No matching department found.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredDepartments.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => openDepartment(dept)}
                  className="p-4 bg-slate-50/70 hover:bg-teal-50/80 border border-slate-200 hover:border-teal-300 rounded-2xl text-left transition-all flex items-start gap-3 group shadow-xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-white border border-teal-200 text-teal-700 group-hover:bg-teal-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors shadow-xs">
                    {renderDeptIcon(dept.iconName, 'w-5 h-5')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-teal-900">
                      {language === 'bn' ? dept.nameBn : dept.nameEn}
                    </h3>
                    <p className="text-[10px] font-mono text-teal-700 mt-0.5">
                      {language === 'bn' ? dept.nameEn : dept.nameBn}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                      {language === 'bn' ? dept.descBn : dept.descEn}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Dedicated Department Consultation View
  const redirectDept = diagnosisResult?.recommended_redirect_department_id
    ? HOSPITAL_DEPARTMENTS.find((d) => d.id === diagnosisResult.recommended_redirect_department_id)
    : null;

  return (
    <div className="space-y-5">
      {/* Back Button & Department Header */}
      <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <button
            type="button"
            onClick={() => setSelectedDept(null)}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'সকল বিভাগ' : 'All Departments'}</span>
          </button>

          <button
            type="button"
            onClick={() => fetchDepartmentDoctors(location, selectedDept.specialistQuery)}
            className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5 text-teal-600" />
            <span>
              {language === 'bn' ? `${selectedDept.specialistQuery} খুঁজুন` : `Find ${selectedDept.specialistQuery}`}
            </span>
          </button>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-teal-600/25">
            {renderDeptIcon(selectedDept.iconName, 'w-6 h-6')}
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {language === 'bn' ? selectedDept.nameBn : selectedDept.nameEn}
            </h2>
            <p className="text-xs text-teal-700 font-mono">
              {language === 'bn' ? selectedDept.nameEn : selectedDept.nameBn}
            </p>
            <p className="text-xs text-slate-600 mt-1">
              {language === 'bn' ? selectedDept.descBn : selectedDept.descEn}
            </p>
          </div>
        </div>

        {/* Hallmark Clinical Symptoms Checkboxes (10-11 items) */}
        <div className="space-y-2.5 pt-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-800">
              {language === 'bn'
                ? 'এই বিভাগের প্রধান ক্লিনিক্যাল লক্ষণসমূহ নির্বাচন করুন:'
                : 'Select Hallmark Clinical Symptoms for this Department:'}
            </label>
            {selectedSymptoms.length > 0 && (
              <span className="px-2 py-0.5 bg-teal-600 text-white rounded-full text-[10px] font-mono">
                {selectedSymptoms.length} selected
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {selectedDept.symptoms.map((sym) => {
              const sText = language === 'bn' ? sym.bn : sym.en;
              const checked = selectedSymptoms.includes(sText);
              return (
                <label
                  key={sym.en}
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
                    className="w-4 h-4 text-teal-600 rounded border-slate-300 shrink-0"
                  />
                  <span className="font-medium leading-snug">{sText}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Duration & Severity Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-teal-600" />
              <span>{language === 'bn' ? 'সমস্যার সময়কাল (Duration)' : 'Symptom Duration'}</span>
            </label>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-teal-200 bg-slate-50 focus:bg-white"
            >
              <option value="< 24 hours">{language === 'bn' ? '২৪ ঘন্টার কম' : 'Less than 24 hours'}</option>
              <option value="1-3 days">{language === 'bn' ? '১ থেকে ৩ দিন' : '1–3 days'}</option>
              <option value="4-7 days">{language === 'bn' ? '৪ থেকে ৭ দিন' : '4–7 days'}</option>
              <option value="1-4 weeks">{language === 'bn' ? '১ থেকে ৪ সপ্তাহ' : '1–4 weeks'}</option>
              <option value="> 1 month">{language === 'bn' ? '১ মাসের বেশি' : 'More than 1 month'}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>{language === 'bn' ? 'তীব্রতা (Severity 1–10)' : 'Severity Level (1–10)'}</span>
              <span className="px-2 py-0.5 bg-teal-100 text-teal-800 rounded-full font-mono font-bold">
                {severity} / 10
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={severity}
              onChange={(e) => setSeverity(parseInt(e.target.value, 10))}
              className="w-full accent-teal-600 cursor-pointer mt-2"
            />
          </div>
        </div>

        {/* Custom Voice & Text Box */}
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              {language === 'bn'
                ? 'অতিরিক্ত বিবরণ লিখুন বা মুখে বলুন:'
                : 'Additional Details (Text or Voice Input):'}
            </label>
            <button
              type="button"
              onClick={handleVoiceToggle}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse shadow-md shadow-rose-500/30'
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
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
            placeholder={
              language === 'bn'
                ? 'রোগীর লক্ষণ, পূর্বের রোগ বা ওষুধের তথ্য লিখুন...'
                : 'Describe onset, triggers, or prior medical history...'
            }
            className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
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
              <button type="button" onClick={() => setVoiceToast(null)} className="text-amber-700">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="button"
          onClick={handleRunDepartmentDiagnosis}
          disabled={loadingDiagnosis || (selectedSymptoms.length === 0 && !customNotes.trim())}
          className="w-full py-3.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-teal-600/25 flex items-center justify-center gap-2 transition-colors"
        >
          {loadingDiagnosis ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>{language === 'bn' ? 'বিভাগীয় AI বিশ্লেষণ চলছে...' : 'Running Specialty AI Analysis...'}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>
                {language === 'bn' ? 'এই বিভাগের AI রোগ নির্ণয় করুন' : 'Run Specialty AI Diagnosis'}
              </span>
            </>
          )}
        </button>

        {diagnosisError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{diagnosisError}</span>
          </div>
        )}
      </div>

      {/* Specialty AI Output */}
      {diagnosisResult && (
        <div className="space-y-4">
          {/* Department Match Indicator & Cross-Department Referral Alert */}
          <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 bg-teal-600 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {language === 'bn' ? 'প্রাথমিক বিভাগ:' : 'Primary Department:'} {diagnosisResult.primary_department}
                </span>
              </span>
              {diagnosisResult.secondary_department && diagnosisResult.secondary_department.toLowerCase() !== 'none' && (
                <span className="px-3 py-1 bg-sky-50 text-sky-800 border border-sky-200 rounded-lg text-xs font-semibold">
                  {language === 'bn' ? 'সহযোগী বিভাগ:' : 'Secondary Department:'} {diagnosisResult.secondary_department}
                </span>
              )}
            </div>

            {diagnosisResult.is_mismatch ? (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl space-y-2 text-xs text-amber-950">
                <div className="flex items-start gap-2 font-bold text-amber-900">
                  <ArrowRightLeft className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    {language === 'bn'
                      ? 'বিভাগ পরিবর্তনের পরামর্শ (Cross-Department Referral Alert)'
                      : 'Cross-Department Referral Alert'}
                  </span>
                </div>
                <p className="leading-relaxed">{diagnosisResult.cross_department_alert}</p>
                {redirectDept && redirectDept.id !== selectedDept.id && (
                  <button
                    type="button"
                    onClick={() => openDepartment(redirectDept, true)}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>
                      {language === 'bn'
                        ? `${redirectDept.nameBn}-এ যান`
                        : `Switch to ${redirectDept.nameEn}`}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                {diagnosisResult.cross_department_alert}
              </p>
            )}

            {/* Urgency Banner */}
            <div
              className={`p-3.5 rounded-xl border text-xs ${
                diagnosisResult.urgency_level === 'EMERGENCY'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : diagnosisResult.urgency_level === 'SPECIALIST'
                    ? 'bg-orange-50 border-orange-200 text-orange-900'
                    : diagnosisResult.urgency_level === 'ACUTE'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    [{diagnosisResult.urgency_level}] {diagnosisResult.urgency_title}
                  </span>
                </div>
                {diagnosisResult.condition_category && (
                  <span className="px-2 py-0.5 rounded bg-white/80 text-slate-900 font-mono text-[10px] border border-current/20">
                    {diagnosisResult.condition_category_label || diagnosisResult.condition_category}
                  </span>
                )}
              </div>
            </div>

            {/* Probable Conditions (ICD-11) */}
            <div className="space-y-2 pt-1">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                {language === 'bn' ? 'সম্ভাব্য রোগ ও ICD-11 কোড' : 'Department Probable Conditions (ICD-11)'}
              </h4>
              {diagnosisResult.probable_conditions?.map((cond, idx) => (
                <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{cond.condition_name}</span>
                    <span className="px-2 py-0.5 bg-teal-100 text-teal-800 rounded font-mono text-[10px]">
                      ICD-11: {cond.icd11_code} · {cond.probability}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{cond.clinical_reasoning}</p>
                </div>
              ))}
            </div>

            {/* Essential Diagnostic Tests */}
            {diagnosisResult.essential_tests?.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <h4 className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-teal-600" />
                  <span>
                    {language === 'bn'
                      ? 'এই বিভাগের বিশেষজ্ঞ কর্তৃক প্রয়োজনীয় ডায়াগনস্টিক টেস্ট:'
                      : 'Essential Department Diagnostic Tests:'}
                  </span>
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {diagnosisResult.essential_tests.map((test, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 bg-teal-50 text-teal-900 border border-teal-200 rounded-lg text-[11px] font-mono font-semibold"
                    >
                      {test}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Holistic Recovery Summary (Diet & Immediate Precautions) */}
            {diagnosisResult.holistic_recovery_summary && (
              <div className="space-y-3 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-emerald-50/80 rounded-xl border border-emerald-200 space-y-1.5">
                    <h5 className="font-bold text-xs text-emerald-900">
                      {language === 'bn' ? '🥗 খাদ্যাভ্যাস পরামর্শ (Diet)' : '🥗 Diet Guidance'}
                    </h5>
                    <ul className="list-disc list-inside text-[11px] text-slate-700 space-y-1">
                      {diagnosisResult.holistic_recovery_summary.diet_advice?.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200 space-y-1.5">
                    <h5 className="font-bold text-xs text-amber-900">
                      {language === 'bn' ? '⚠️ তাৎক্ষণিক সতর্কতা (Precautions)' : '⚠️ Immediate Precautions'}
                    </h5>
                    <ul className="list-disc list-inside text-[11px] text-slate-700 space-y-1">
                      {diagnosisResult.holistic_recovery_summary.immediate_precautions?.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                {onOpenFullRecovery && (
                  <button
                    type="button"
                    onClick={() => {
                      const condTitle = diagnosisResult.probable_conditions?.[0]?.condition_name || '';
                      const symSummary = [
                        condTitle,
                        ...selectedSymptoms,
                        customNotes
                      ]
                        .filter(Boolean)
                        .join(', ');
                      onOpenFullRecovery(symSummary || selectedDept.nameEn);
                    }}
                    className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
                  >
                    <HeartPulse className="w-4 h-4" />
                    <span>
                      {language === 'bn'
                        ? 'এই রোগের সম্পূর্ণ রিকভারি প্ল্যান (খাদ্যাভ্যাস, প্রাকৃতিক সমাধান, রুটিন ও করণীয়) দেখুন'
                        : 'Open Full Recovery Plan (Diet, Remedies, Routine & Do’s/Don’ts)'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Real-Time Department Specialists Near User's Location */}
      {(loadingDoctors || doctorsList.length > 0) && (
        <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="font-bold text-sm text-slate-900">
                {language === 'bn'
                  ? `নিকটস্থ ${diagnosisResult?.specialist_query || selectedDept.specialistQuery} ও হাসপাতাল (${location})`
                  : `Nearby ${diagnosisResult?.specialist_query || selectedDept.specialistQuery} & Hospitals (${location})`}
              </h4>
              {doctorsNotice && <p className="text-[11px] text-amber-800 mt-0.5">{doctorsNotice}</p>}
            </div>
            <button
              type="button"
              onClick={() =>
                fetchDepartmentDoctors(location, diagnosisResult?.specialist_query || selectedDept.specialistQuery)
              }
              disabled={loadingDoctors}
              className="px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-200 rounded-lg text-xs font-medium flex items-center gap-1 shrink-0"
            >
              <RefreshCw className={`w-3 h-3 ${loadingDoctors ? 'animate-spin' : ''}`} />
              <span>{language === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
          </div>

          {loadingDoctors ? (
            <div className="p-6 text-center text-xs text-slate-500 font-mono">
              <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-1.5 text-teal-600" />
              {language === 'bn' ? 'বিভাগীয় বিশেষজ্ঞ ডাক্তার খোঁজা হচ্ছে...' : 'Loading department specialists...'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {doctorsList.map((doc, idx) => {
                const hasPhone = /\d{3,}/.test(doc.phone || '');
                return (
                  <div
                    key={idx}
                    className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200 space-y-2 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-slate-900">{doc.name}</span>
                        <span className="px-1.5 py-0.5 bg-teal-50 text-teal-800 rounded text-[10px] font-mono border border-teal-200 shrink-0">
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
                          className="flex-1 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-medium rounded-lg flex items-center justify-center gap-1"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{language === 'bn' ? 'কল করুন' : 'Call Now'}</span>
                        </a>
                      ) : (
                        <a
                          href={`https://www.google.com/search?q=${encodeURIComponent(`${doc.name} ${doc.address} phone`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-medium rounded-lg flex items-center justify-center gap-1"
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
                        className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-medium rounded-lg flex items-center gap-1"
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
