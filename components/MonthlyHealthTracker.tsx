'use client';

import React, { useState, useMemo } from 'react';

import {
  HeartPulse,
  Droplets,
  Scale,
  Activity,
  Wind,
  Upload,
  FileText,
  TrendingUp,
  TrendingDown,
  Minus,
  Trash2,
  Printer,
  Download,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Plus,
  X,
  RotateCcw,
  Cloud,
  CloudOff,
  ShieldCheck,
  History,
  Building2,
  Baby,
  Stethoscope
} from 'lucide-react';
import { useHealthCloud } from './FirebaseAuthProvider';
import {
  DoctorClinicalReportModal,
  StructuredJsonExportModal
} from './StructuredReportModals';
import { unifyDiagnosisRows } from '../lib/reportGenerator';
import type { LabBiomarker, MonthlyVitalEntry, SymptomCheckupRecord } from '../lib/healthTypes';

export type { LabBiomarker, MonthlyVitalEntry, SymptomCheckupRecord };

interface MonthlyHealthTrackerProps {
  language: 'bn' | 'en';
  age: number;
  gender: string;
  location: string;
  symptomCheckups: SymptomCheckupRecord[];
}

function getPastMonthStr(monthsAgo: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  return d.toISOString().slice(0, 7);
}

function computeClinicalWellnessScore(params: {
  systolic: number;
  diastolic: number;
  fastingSugarMmol: number;
  bmi: number;
  heartRate: number;
  spo2: number;
  biomarkers: LabBiomarker[];
}): number {
  let score = 100;

  // Blood pressure scoring
  if (params.systolic >= 180 || params.diastolic >= 120) score -= 28;
  else if (params.systolic >= 140 || params.diastolic >= 90) score -= 16;
  else if (params.systolic >= 130 || params.diastolic >= 80) score -= 8;
  else if (params.systolic >= 120 && params.diastolic < 80) score -= 3;
  else if (params.systolic < 90 || params.diastolic < 60) score -= 12;

  // Fasting blood glucose scoring (mmol/L)
  if (params.fastingSugarMmol >= 10.0) score -= 22;
  else if (params.fastingSugarMmol >= 7.0) score -= 14;
  else if (params.fastingSugarMmol >= 5.6) score -= 7;
  else if (params.fastingSugarMmol > 0 && params.fastingSugarMmol < 3.9) score -= 16;

  // BMI scoring
  if (params.bmi >= 30) score -= 11;
  else if (params.bmi >= 25) score -= 5;
  else if (params.bmi > 0 && params.bmi < 18.5) score -= 7;

  // Heart rate scoring
  if (params.heartRate > 110 || (params.heartRate > 0 && params.heartRate < 50)) score -= 10;
  else if (params.heartRate > 100 || (params.heartRate > 0 && params.heartRate < 60)) score -= 4;

  // SpO2 scoring
  if (params.spo2 > 0 && params.spo2 < 92) score -= 24;
  else if (params.spo2 > 0 && params.spo2 < 95) score -= 11;

  // Lab biomarker flags
  let labPenalty = 0;
  for (const b of params.biomarkers) {
    const st = (b.status || '').toUpperCase();
    if (st === 'HIGH' || st === 'LOW') labPenalty += 5;
    else if (st === 'BORDERLINE') labPenalty += 2;
  }
  score -= Math.min(20, labPenalty);

  return Math.max(1, Math.min(100, Math.round(score)));
}

function getBmiCategory(bmi: number, language: 'bn' | 'en'): { label: string; colorClass: string } {
  if (!bmi || bmi <= 0) return { label: '-', colorClass: 'bg-slate-100 text-slate-600' };
  if (bmi < 18.5) {
    return {
      label: language === 'bn' ? 'কম ওজন (Underweight)' : 'Underweight',
      colorClass: 'bg-sky-100 text-sky-800'
    };
  }
  if (bmi < 25) {
    return {
      label: language === 'bn' ? 'স্বাভাবিক (Normal)' : 'Normal',
      colorClass: 'bg-emerald-100 text-emerald-800'
    };
  }
  if (bmi < 30) {
    return {
      label: language === 'bn' ? 'অতিরিক্ত ওজন (Overweight)' : 'Overweight',
      colorClass: 'bg-amber-100 text-amber-800'
    };
  }
  return {
    label: language === 'bn' ? 'স্থূলতা (Obese)' : 'Obese',
    colorClass: 'bg-rose-100 text-rose-800'
  };
}

function buildLongitudinalFallback(
  current: MonthlyVitalEntry,
  previous: MonthlyVitalEntry | undefined,
  language: 'bn' | 'en'
): { summary: string; highlights: string[]; warnings: string[]; trend: 'IMPROVING' | 'STABLE' | 'WARNING' } {
  const highlights: string[] = [];
  const warnings: string[] = [];

  if (current.systolic >= 140 || current.diastolic >= 90) {
    warnings.push(
      language === 'bn'
        ? `উচ্চ রক্তচাপ (${current.systolic}/${current.diastolic} mmHg)`
        : `Elevated Blood Pressure (${current.systolic}/${current.diastolic} mmHg)`
    );
  } else if (current.systolic <= 125 && current.diastolic <= 82) {
    highlights.push(
      language === 'bn'
        ? `রক্তচাপ স্বাভাবিক সীমায় (${current.systolic}/${current.diastolic} mmHg)`
        : `Blood Pressure within healthy range (${current.systolic}/${current.diastolic} mmHg)`
    );
  }

  if (current.fastingSugarMmol >= 7.0) {
    warnings.push(
      language === 'bn'
        ? `ফাস্টিং সুগার বেশি (${current.fastingSugarMmol.toFixed(1)} mmol/L)`
        : `High Fasting Sugar (${current.fastingSugarMmol.toFixed(1)} mmol/L)`
    );
  } else if (current.fastingSugarMmol >= 3.9 && current.fastingSugarMmol <= 5.5) {
    highlights.push(
      language === 'bn'
        ? `ফাস্টিং সুগার স্বাভাবিক (${current.fastingSugarMmol.toFixed(1)} mmol/L)`
        : `Normal Fasting Sugar (${current.fastingSugarMmol.toFixed(1)} mmol/L)`
    );
  }

  if (current.spo2 > 0 && current.spo2 < 95) {
    warnings.push(language === 'bn' ? `অক্সিজেন মাত্রা কম (${current.spo2}%)` : `Low SpO2 (${current.spo2}%)`);
  }

  let trend: 'IMPROVING' | 'STABLE' | 'WARNING' = warnings.length > 0 ? 'WARNING' : 'STABLE';
  if (previous) {
    const scoreDiff = current.healthScore - previous.healthScore;
    if (scoreDiff >= 3) {
      trend = 'IMPROVING';
      highlights.unshift(
        language === 'bn'
          ? `গত মাসের তুলনায় হেলথ স্কোর +${scoreDiff} পয়েন্ট বেড়েছে`
          : `Health Score improved by +${scoreDiff} pts vs previous month`
      );
    } else if (scoreDiff <= -4) {
      trend = 'WARNING';
      warnings.unshift(
        language === 'bn'
          ? `গত মাসের তুলনায় হেলথ স্কোর ${scoreDiff} পয়েন্ট কমেছে`
          : `Health Score declined by ${scoreDiff} pts vs previous month`
      );
    }
  }

  const summary =
    language === 'bn'
      ? `${current.monthYear} মাসের হেলথ স্কোর ${current.healthScore}/100। ${
          warnings.length > 0
            ? `সতর্কতা: ${warnings.join(', ')}।`
            : 'আপনার গুরুত্বপূর্ণ ভাইটালগুলো স্থিতিশীল ও ভালো অবস্থানে রয়েছে।'
        }`
      : `Wellness Score for ${current.monthYear} is ${current.healthScore}/100. ${
          warnings.length > 0
            ? `Attention needed: ${warnings.join(', ')}.`
            : 'Your key vitals are stable and trending well.'
        }`;

  return { summary, highlights, warnings, trend };
}

export default function MonthlyHealthTracker({
  language,
  age,
  gender,
  location,
  symptomCheckups
}: MonthlyHealthTrackerProps) {
  const {
    user,
    isCloudSynced,
    userProfile,
    monthlyCheckups,
    diagnosisHistory,
    pregnancyLog,
    saveMonthlyCheckup,
    deleteMonthlyCheckup,
    clearSampleMonthlyCheckups,
    restoreSampleMonthlyCheckups,
    deleteDiagnosisRecord,
    deleteAllUserData
  } = useHealthCloud();

  const [confirmPrivacyDelete, setConfirmPrivacyDelete] = useState(false);
  const [deletingAllData, setDeletingAllData] = useState(false);

  const records: MonthlyVitalEntry[] = useMemo(() => {
    return [...monthlyCheckups].sort((a, b) => a.monthYear.localeCompare(b.monthYear));
  }, [monthlyCheckups]);

  // Form inputs state
  const [monthYear, setMonthYear] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [systolic, setSystolic] = useState<string>('120');
  const [diastolic, setDiastolic] = useState<string>('80');
  const [sugarUnit, setSugarUnit] = useState<'mmol/L' | 'mg/dL'>('mmol/L');
  const [sugarValue, setSugarValue] = useState<string>('5.5');
  const [weightKg, setWeightKg] = useState<string>('71.5');
  const [heightCm, setHeightCm] = useState<string>('170');
  const [heartRate, setHeartRate] = useState<string>('74');
  const [spo2, setSpo2] = useState<string>('98');

  // Lab OCR scanning state
  const [scanningLab, setScanningLab] = useState<boolean>(false);
  const [scannedLabName, setScannedLabName] = useState<string | null>(null);
  const [extractedBiomarkers, setExtractedBiomarkers] = useState<LabBiomarker[]>([]);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);

  // Save & AI analysis state
  const [savingEntry, setSavingEntry] = useState<boolean>(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [showDoctorReport, setShowDoctorReport] = useState<boolean>(false);
  const [showJsonExport, setShowJsonExport] = useState<boolean>(false);

  // Live auto-calculated BMI
  const computedBmi = useMemo(() => {
    const w = parseFloat(weightKg);
    const hCm = parseFloat(heightCm);
    if (!w || !hCm || hCm <= 0) return 0;
    const hM = hCm / 100;
    return Number((w / (hM * hM)).toFixed(1));
  }, [weightKg, heightCm]);

  const bmiInfo = getBmiCategory(computedBmi, language);

  const hasSampleData = records.some((r) => r.isSample);
  const latestRecord = records.length > 0 ? records[records.length - 1] : null;
  const previousRecord = records.length > 1 ? records[records.length - 2] : null;

  const handleToggleSugarUnit = (nextUnit: 'mmol/L' | 'mg/dL') => {
    if (nextUnit === sugarUnit) return;
    const val = parseFloat(sugarValue);
    if (!Number.isNaN(val) && val > 0) {
      if (nextUnit === 'mg/dL') {
        setSugarValue(Math.round(val * 18.0182).toString());
      } else {
        setSugarValue((val / 18.0182).toFixed(1));
      }
    }
    setSugarUnit(nextUnit);
  };

  const handleLabReportUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanningLab(true);
    setOcrError(null);
    setScanSummary(null);
    setScannedLabName(file.name);

    try {
      const formData = new FormData();
      formData.append('action', 'scan_lab');
      formData.append('language', language);
      formData.append('lab_report', file);

      const res = await fetch('/api/monthly-checkup', {
        method: 'POST',
        body: formData
      });
      const text = await res.text();
      let data: {
        error?: string;
        detected_vitals?: {
          systolic?: number;
          diastolic?: number;
          fasting_sugar_mmol?: number;
          weight_kg?: number;
          heart_rate?: number;
          spo2?: number;
        };
        biomarkers?: LabBiomarker[];
        scan_summary?: string;
      } = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { error: `Server returned status ${res.status}` };
      }

      if (!res.ok) {
        throw new Error(data.error || 'Failed to scan lab report.');
      }

      const vitals = data.detected_vitals;
      if (vitals) {
        if (vitals.systolic && vitals.systolic > 0) setSystolic(String(Math.round(vitals.systolic)));
        if (vitals.diastolic && vitals.diastolic > 0) setDiastolic(String(Math.round(vitals.diastolic)));
        if (vitals.fasting_sugar_mmol && vitals.fasting_sugar_mmol > 0) {
          if (sugarUnit === 'mg/dL') {
            setSugarValue(Math.round(vitals.fasting_sugar_mmol * 18.0182).toString());
          } else {
            setSugarValue(vitals.fasting_sugar_mmol.toFixed(1));
          }
        }
        if (vitals.weight_kg && vitals.weight_kg > 0) setWeightKg(String(vitals.weight_kg));
        if (vitals.heart_rate && vitals.heart_rate > 0) setHeartRate(String(Math.round(vitals.heart_rate)));
        if (vitals.spo2 && vitals.spo2 > 0) setSpo2(String(Math.round(vitals.spo2)));
      }

      if (Array.isArray(data.biomarkers)) {
        setExtractedBiomarkers(data.biomarkers);
      }
      if (data.scan_summary) {
        setScanSummary(data.scan_summary);
      }
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Failed to extract lab report biomarkers.');
    } finally {
      setScanningLab(false);
    }
  };

  const handleSaveMonthlyEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEntry(true);
    setSaveNotice(null);

    const sysNum = parseInt(systolic, 10) || 120;
    const diaNum = parseInt(diastolic, 10) || 80;
    const rawSugar = parseFloat(sugarValue) || 5.5;
    const sugarMmol = sugarUnit === 'mg/dL' ? Number((rawSugar / 18.0182).toFixed(1)) : Number(rawSugar.toFixed(1));
    const weightNum = parseFloat(weightKg) || 70;
    const heightNum = parseFloat(heightCm) || 170;
    const bmiNum = computedBmi || Number((weightNum / Math.pow(heightNum / 100, 2)).toFixed(1));
    const hrNum = parseInt(heartRate, 10) || 74;
    const spo2Num = parseInt(spo2, 10) || 98;

    const baselineScore = computeClinicalWellnessScore({
      systolic: sysNum,
      diastolic: diaNum,
      fastingSugarMmol: sugarMmol,
      bmi: bmiNum,
      heartRate: hrNum,
      spo2: spo2Num,
      biomarkers: extractedBiomarkers
    });

    const entryDraft: MonthlyVitalEntry = {
      id: `rec_${Date.now()}`,
      monthYear,
      systolic: sysNum,
      diastolic: diaNum,
      fastingSugarMmol: sugarMmol,
      weightKg: weightNum,
      heightCm: heightNum,
      bmi: bmiNum,
      heartRate: hrNum,
      spo2: spo2Num,
      healthScore: baselineScore,
      biomarkers: extractedBiomarkers,
      isSample: false,
      createdAt: new Date().toISOString()
    };

    const previousHistory = records.filter((r) => r.monthYear !== monthYear);
    const prevEntry = previousHistory.length > 0 ? previousHistory[previousHistory.length - 1] : undefined;

    try {
      const res = await fetch('/api/monthly-checkup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          age,
          gender,
          location,
          current_record: entryDraft,
          previous_records: previousHistory
        })
      });

      const text = await res.text();
      let data: {
        error?: string;
        health_score?: number;
        trend_direction?: string;
        progress_summary?: string;
        key_highlights?: string[];
        warning_flags?: string[];
        recommended_actions?: string[];
      } = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = {};
      }

      if (res.ok && data.progress_summary) {
        entryDraft.healthScore =
          typeof data.health_score === 'number' && data.health_score >= 1 && data.health_score <= 100
            ? Math.round(data.health_score)
            : baselineScore;
        entryDraft.trendDirection = data.trend_direction || 'STABLE';
        entryDraft.aiSummary = data.progress_summary;
        entryDraft.aiHighlights = data.key_highlights || [];
        entryDraft.aiWarnings = data.warning_flags || [];
        entryDraft.aiActions = data.recommended_actions || [];
        setSaveNotice(
          language === 'bn'
            ? `${monthYear} মাসের রেকর্ড ও AI বিশ্লেষণ সফলভাবে সংরক্ষিত হয়েছে।`
            : `Saved ${monthYear} monthly checkup with AI longitudinal analysis.`
        );
      } else {
        const fb = buildLongitudinalFallback(entryDraft, prevEntry, language);
        entryDraft.aiSummary = fb.summary;
        entryDraft.aiHighlights = fb.highlights;
        entryDraft.aiWarnings = fb.warnings;
        entryDraft.trendDirection = fb.trend;
        setSaveNotice(
          language === 'bn'
            ? `${monthYear} মাসের রেকর্ড সংরক্ষিত হয়েছে (AI বিশ্লেষণ সাময়িকভাবে অনুপলব্ধ: ${data.error || 'Quota limit'})।`
            : `Saved ${monthYear} locally. AI summary unavailable (${data.error || 'API notice'}).`
        );
      }
    } catch {
      const fb = buildLongitudinalFallback(entryDraft, prevEntry, language);
      entryDraft.aiSummary = fb.summary;
      entryDraft.aiHighlights = fb.highlights;
      entryDraft.aiWarnings = fb.warnings;
      entryDraft.trendDirection = fb.trend;
      setSaveNotice(
        language === 'bn'
          ? `${monthYear} মাসের রেকর্ড ব্রাউজারে সংরক্ষিত হয়েছে।`
          : `Saved ${monthYear} entry to browser storage.`
      );
    } finally {
      await saveMonthlyCheckup(entryDraft);
      setSavingEntry(false);
    }
  };

  const handleClearSampleData = () => {
    clearSampleMonthlyCheckups();
    setSaveNotice(
      language === 'bn'
        ? 'নমুনা ডেটা মুছে ফেলা হয়েছে।'
        : 'Sample pre-loaded data cleared.'
    );
  };

  const handleRestoreSampleData = () => {
    restoreSampleMonthlyCheckups();
  };

  const handleDeleteRecord = async (id: string) => {
    await deleteMonthlyCheckup(id);
  };

  const handlePrivacyDeleteAll = async () => {
    setDeletingAllData(true);
    try {
      await deleteAllUserData();
      setConfirmPrivacyDelete(false);
      setSaveNotice(
        language === 'bn'
          ? 'আপনার সকল সংরক্ষিত স্বাস্থ্য তথ্য স্থায়ীভাবে মুছে ফেলা হয়েছে।'
          : 'All stored health records and profile data have been permanently deleted.'
      );
    } finally {
      setDeletingAllData(false);
    }
  };

  const chartData = useMemo(
    () =>
      records.map((r) => ({
        month: r.monthYear,
        score: r.healthScore,
        systolic: r.systolic,
        diastolic: r.diastolic,
        sugar: r.fastingSugarMmol,
        weight: r.weightKg,
        bmi: r.bmi
      })),
    [records]
  );

  const unifiedDiagnosisRows = useMemo(
    () => unifyDiagnosisRows(diagnosisHistory, symptomCheckups),
    [diagnosisHistory, symptomCheckups]
  );

  const scoreDelta =
    latestRecord && previousRecord ? latestRecord.healthScore - previousRecord.healthScore : null;
  const sysDelta =
    latestRecord && previousRecord ? latestRecord.systolic - previousRecord.systolic : null;
  const sugarDelta =
    latestRecord && previousRecord
      ? Number((latestRecord.fastingSugarMmol - previousRecord.fastingSugarMmol).toFixed(1))
      : null;
  const weightDelta =
    latestRecord && previousRecord
      ? Number((latestRecord.weightKg - previousRecord.weightKg).toFixed(1))
      : null;

  return (
    <div className="space-y-5">
      {/* Module Header & Export CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h3 className="font-bold text-base text-slate-900">
            {language === 'bn'
              ? 'মাসিক স্বাস্থ্য ট্র্যাকার, AI ল্যাব স্ক্যানার ও বিশ্লেষণ'
              : 'Monthly Health Tracker, AI Lab Scanner & Analytics'}
          </h3>
          <p className="text-xs text-slate-500">
            {language === 'bn'
              ? 'ভাইটালস লগ করুন, ল্যাব রিপোর্ট স্ক্যান করুন এবং মাসিক স্বাস্থ্য উন্নতি ট্র্যাক করুন'
              : 'Log vitals, scan lab reports with Gemini AI, and track longitudinal progress'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowDoctorReport(true)}
          className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
        >
          <Printer className="w-3.5 h-3.5 text-teal-400" />
          <span>
            {language === 'bn' ? 'ডাক্তারের জন্য রিপোর্ট ডাউনলোড/প্রিন্ট করুন' : 'Export Doctor Summary'}
          </span>
        </button>
      </div>

      {/* 1. Log Monthly Checkup & AI Lab Report OCR Card */}
      <form
        onSubmit={handleSaveMonthlyEntry}
        className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-4 print:hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900">
                {language === 'bn' ? 'নতুন মাসিক চেকআপ যোগ করুন' : 'Log Monthly Checkup'}
              </h4>
              <p className="text-[11px] text-slate-500">
                {language === 'bn' ? 'মাস ও সাল নির্বাচন করে ভাইটালস বা ল্যাব রিপোর্ট যুক্ত করুন' : 'Select month and enter vitals or scan a lab sheet'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-teal-600" />
            <input
              type="month"
              value={monthYear}
              onChange={(e) => setMonthYear(e.target.value)}
              required
              className="px-2.5 py-1.5 text-xs font-mono border border-teal-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>
        </div>

        {/* AI Lab Report OCR Upload */}
        <div className="p-3.5 bg-gradient-to-r from-teal-50/80 to-sky-50/80 rounded-xl border border-dashed border-teal-300 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal-700 shrink-0" />
              <div>
                <span className="text-xs font-bold text-teal-950 block">
                  {language === 'bn'
                    ? 'ল্যাব রিপোর্টের ছবি আপলোড করুন (AI OCR স্ক্যানার)'
                    : 'Upload Lab Report Image/PDF (AI OCR Scanner)'}
                </span>
                <span className="text-[10px] text-teal-700">
                  {language === 'bn'
                    ? 'Hemoglobin, HbA1c, Cholesterol, Creatinine, SGPT স্বয়ংক্রিয়ভাবে বের করবে'
                    : 'Auto-extracts Hemoglobin, HbA1c, Cholesterol, Creatinine, SGPT & vitals'}
                </span>
              </div>
            </div>
            <label className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 shadow-sm transition-colors">
              {scanningLab ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>
                {scanningLab
                  ? language === 'bn'
                    ? 'স্ক্যান হচ্ছে...'
                    : 'Scanning...'
                  : language === 'bn'
                    ? 'রিপোর্ট আপলোড'
                    : 'Upload Report'}
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleLabReportUpload}
                disabled={scanningLab}
                className="hidden"
              />
            </label>
          </div>

          {scannedLabName && !ocrError && (
            <div className="text-[11px] font-mono text-teal-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">{scannedLabName}</span>
            </div>
          )}

          {ocrError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{ocrError}</span>
            </div>
          )}

          {scanSummary && (
            <div className="p-2.5 bg-white/90 rounded-lg border border-teal-200 text-xs text-slate-700">
              <strong className="text-teal-800">{language === 'bn' ? 'AI রিপোর্ট সারসংক্ষেপ:' : 'AI Scan Summary:'}</strong>{' '}
              {scanSummary}
            </div>
          )}

          {extractedBiomarkers.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-semibold text-slate-700">
                {language === 'bn' ? 'শনাক্তকৃত বায়োমার্কারসমূহ:' : 'Extracted Lab Biomarkers:'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {extractedBiomarkers.map((bio, idx) => {
                  const st = (bio.status || 'NORMAL').toUpperCase();
                  const badgeClass =
                    st === 'HIGH'
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : st === 'LOW'
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : st === 'BORDERLINE'
                          ? 'bg-yellow-50 border-yellow-300 text-yellow-900'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800';
                  return (
                    <span
                      key={idx}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-mono inline-flex items-center gap-1.5 ${badgeClass}`}
                    >
                      <span className="font-semibold">{bio.name}:</span>
                      <span>
                        {bio.value} {bio.unit || ''}
                      </span>
                      <span className="px-1 py-0.5 rounded bg-white/70 text-[9px] font-bold">{st}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Quick Vitals Input Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Blood Pressure */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
              <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
              <span>{language === 'bn' ? 'রক্তচাপ (BP mmHg)' : 'Blood Pressure (mmHg)'}</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={60}
                max={260}
                value={systolic}
                onChange={(e) => setSystolic(e.target.value)}
                placeholder="Sys"
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                required
              />
              <span className="text-slate-400 font-bold">/</span>
              <input
                type="number"
                min={40}
                max={160}
                value={diastolic}
                onChange={(e) => setDiastolic(e.target.value)}
                placeholder="Dia"
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                required
              />
            </div>
          </div>

          {/* Fasting Blood Sugar with Unit Toggle */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-sky-600" />
                <span>{language === 'bn' ? 'ফাস্টিং সুগার' : 'Fasting Sugar'}</span>
              </label>
              <div className="flex bg-white rounded-md border border-slate-300 overflow-hidden text-[10px] font-mono">
                <button
                  type="button"
                  onClick={() => handleToggleSugarUnit('mmol/L')}
                  className={`px-1.5 py-0.5 ${sugarUnit === 'mmol/L' ? 'bg-teal-600 text-white font-bold' : 'text-slate-600'}`}
                >
                  mmol/L
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleSugarUnit('mg/dL')}
                  className={`px-1.5 py-0.5 ${sugarUnit === 'mg/dL' ? 'bg-teal-600 text-white font-bold' : 'text-slate-600'}`}
                >
                  mg/dL
                </button>
              </div>
            </div>
            <input
              type="number"
              step="0.1"
              min={1}
              max={600}
              value={sugarValue}
              onChange={(e) => setSugarValue(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              required
            />
          </div>

          {/* Weight & Auto BMI */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-teal-600" />
                <span>{language === 'bn' ? 'ওজন (kg) ও উচ্চতা' : 'Weight (kg) & Height'}</span>
              </label>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${bmiInfo.colorClass}`}>
                BMI {computedBmi || '-'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                step="0.1"
                min={10}
                max={300}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="kg"
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                required
              />
              <input
                type="number"
                min={60}
                max={250}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="cm"
                className="w-20 px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                title="Height (cm)"
              />
            </div>
          </div>

          {/* Heart Rate */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-amber-600" />
              <span>{language === 'bn' ? 'হৃদস্পন্দন (Heart Rate bpm)' : 'Heart Rate (bpm)'}</span>
            </label>
            <input
              type="number"
              min={30}
              max={220}
              value={heartRate}
              onChange={(e) => setHeartRate(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              required
            />
          </div>

          {/* SpO2 */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
              <Wind className="w-3.5 h-3.5 text-indigo-600" />
              <span>{language === 'bn' ? 'অক্সিজেন মাত্রা (SpO2 %)' : 'Blood Oxygen (SpO2 %)'}</span>
            </label>
            <input
              type="number"
              min={50}
              max={100}
              value={spo2}
              onChange={(e) => setSpo2(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              required
            />
          </div>

          {/* Live BMI Category Status Box */}
          <div className="p-3 bg-teal-50/60 rounded-xl border border-teal-100 flex flex-col justify-center">
            <span className="text-[10px] font-semibold text-teal-800 uppercase">
              {language === 'bn' ? 'স্বয়ংক্রিয় BMI স্ট্যাটাস' : 'Auto-Calculated BMI'}
            </span>
            <div className="flex items-center justify-between mt-1">
              <span className="text-lg font-mono font-bold text-slate-900 tabular-nums">{computedBmi || '--'}</span>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${bmiInfo.colorClass}`}>
                {bmiInfo.label}
              </span>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingEntry}
          className="w-full py-3 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-teal-600/20 flex items-center justify-center gap-2 transition-colors"
        >
          {savingEntry ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>
            {savingEntry
              ? language === 'bn'
                ? 'সংরক্ষণ ও AI বিশ্লেষণ চলছে...'
                : 'Saving & Analyzing Trends...'
              : language === 'bn'
                ? 'মাসিক চেকআপ সংরক্ষণ ও AI বিশ্লেষণ করুন'
                : 'Save Checkup & Run AI Progress Analysis'}
          </span>
        </button>

        {saveNotice && (
          <div className="p-2.5 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}
      </form>

      {/* 2. AI Health Score & Longitudinal Comparison Card */}
      {latestRecord && (
        <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase text-teal-700 font-semibold">
                {language === 'bn'
                  ? `সর্বশেষ মূল্যায়ন (${latestRecord.monthYear})`
                  : `Latest Monthly Assessment (${latestRecord.monthYear})`}
              </span>
              <h4 className="font-bold text-sm text-slate-900">
                {language === 'bn' ? 'AI হেলথ স্কোর ও মাসিক তুলনা' : 'AI Health Wellness Score & Longitudinal Comparison'}
              </h4>
            </div>

            <div className="flex items-center gap-2.5 bg-slate-900 text-white px-4 py-2 rounded-2xl">
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">Health Score</span>
                <span className="text-xl font-mono font-bold tabular-nums">{latestRecord.healthScore}/100</span>
              </div>
              {scoreDelta !== null && (
                <span
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold inline-flex items-center gap-0.5 ${
                    scoreDelta > 0
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : scoreDelta < 0
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {scoreDelta > 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : scoreDelta < 0 ? (
                    <TrendingDown className="w-3 h-3" />
                  ) : (
                    <Minus className="w-3 h-3" />
                  )}
                  {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta}
                </span>
              )}
            </div>
          </div>

          {/* Month-over-month metric comparison strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 block">
                {language === 'bn' ? 'রক্তচাপ (BP)' : 'Blood Pressure'}
              </span>
              <span className="text-sm font-mono font-bold text-slate-900">
                {latestRecord.systolic}/{latestRecord.diastolic}
              </span>
              {sysDelta !== null && (
                <span className={`text-[10px] font-mono block ${sysDelta <= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {sysDelta > 0 ? `+${sysDelta}` : sysDelta} sys vs prev
                </span>
              )}
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 block">
                {language === 'bn' ? 'ফাস্টিং সুগার' : 'Fasting Sugar'}
              </span>
              <span className="text-sm font-mono font-bold text-slate-900">
                {latestRecord.fastingSugarMmol} mmol/L
              </span>
              {sugarDelta !== null && (
                <span className={`text-[10px] font-mono block ${sugarDelta <= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {sugarDelta > 0 ? `+${sugarDelta}` : sugarDelta} vs prev
                </span>
              )}
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 block">
                {language === 'bn' ? 'ওজন ও BMI' : 'Weight & BMI'}
              </span>
              <span className="text-sm font-mono font-bold text-slate-900">
                {latestRecord.weightKg} kg ({latestRecord.bmi})
              </span>
              {weightDelta !== null && (
                <span className="text-[10px] font-mono text-slate-500 block">
                  {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg vs prev
                </span>
              )}
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 block">
                {language === 'bn' ? 'হৃদস্পন্দন / SpO2' : 'HR / SpO2'}
              </span>
              <span className="text-sm font-mono font-bold text-slate-900">
                {latestRecord.heartRate} bpm · {latestRecord.spo2}%
              </span>
              <span className="text-[10px] font-mono text-emerald-600 block">
                {latestRecord.spo2 >= 95 ? (language === 'bn' ? 'স্বাভাবিক' : 'Optimal') : 'Check SpO2'}
              </span>
            </div>
          </div>

          {/* AI Longitudinal Summary */}
          {latestRecord.aiSummary && (
            <div className="p-3.5 bg-teal-50/70 rounded-xl border border-teal-200 space-y-2 text-xs">
              <div className="font-bold text-teal-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
                <span>{language === 'bn' ? 'AI অগ্রগতি সারসংক্ষেপ:' : 'AI Longitudinal Progress Summary:'}</span>
              </div>
              <p className="text-slate-700 leading-relaxed">{latestRecord.aiSummary}</p>
              {((latestRecord.aiHighlights && latestRecord.aiHighlights.length > 0) ||
                (latestRecord.aiWarnings && latestRecord.aiWarnings.length > 0)) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {latestRecord.aiHighlights && latestRecord.aiHighlights.length > 0 && (
                    <div className="p-2.5 bg-emerald-50 rounded-lg border border-emerald-200 space-y-1">
                      <span className="font-bold text-[11px] text-emerald-800 block">
                        {language === 'bn' ? 'ইতিবাচক পরিবর্তন:' : 'Improvements:'}
                      </span>
                      <ul className="list-disc list-inside text-[11px] text-emerald-900 space-y-0.5">
                        {latestRecord.aiHighlights.map((h, i) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {latestRecord.aiWarnings && latestRecord.aiWarnings.length > 0 && (
                    <div className="p-2.5 bg-rose-50 rounded-lg border border-rose-200 space-y-1">
                      <span className="font-bold text-[11px] text-rose-800 block">
                        {language === 'bn' ? 'সতর্কতামূলক লক্ষণ:' : 'Watch / Warning Trends:'}
                      </span>
                      <ul className="list-disc list-inside text-[11px] text-rose-900 space-y-0.5">
                        {latestRecord.aiWarnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. Interactive Health Trend Charts (Recharts) */}
      <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-bold text-sm text-slate-900">
              {language === 'bn' ? 'মাসিক স্বাস্থ্য ট্রেন্ড চার্ট' : 'Interactive Health Trend Analytics'}
            </h4>
            <p className="text-[11px] text-slate-500">
              {language === 'bn'
                ? 'সময়ের সাথে হেলথ স্কোর, রক্তচাপ, রক্তের শর্করা ও ওজনের পরিবর্তন'
                : 'Month-over-month progression across core clinical metrics'}
            </p>
          </div>
          {hasSampleData ? (
            <button
              type="button"
              onClick={handleClearSampleData}
              className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-semibold flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>{language === 'bn' ? 'নমুনা ডেটা মুছুন' : 'Clear Sample Data'}</span>
            </button>
          ) : records.length === 0 ? (
            <button
              type="button"
              onClick={handleRestoreSampleData}
              className="px-2.5 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 rounded-lg text-[11px] font-semibold flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{language === 'bn' ? 'নমুনা ডেটা লোড করুন' : 'Load Sample Data'}</span>
            </button>
          ) : null}
        </div>

        {chartData.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            {language === 'bn'
              ? 'চার্ট দেখার জন্য উপরের ফর্ম থেকে অন্তত ১টি মাসিক চেকআপ যোগ করুন।'
              : 'Log a monthly checkup above to visualize your health trend graphs.'}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Visual Chart 1: Overall Health Wellness Score */}
            <div className="space-y-2.5 bg-slate-50/80 p-4 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-800">
                  {language === 'bn' ? '১. সামগ্রিক হেলথ ওয়েলনেস স্কোর (১–১০০)' : '1. Overall Health Wellness Score (1–100)'}
                </div>
                <span className="text-[11px] font-mono font-semibold text-teal-700">
                  {chartData[chartData.length - 1]?.score || 0}/100
                </span>
              </div>
              <div className="space-y-2">
                {chartData.map((d, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600 font-mono">
                      <span>{d.month}</span>
                      <span className="font-bold text-teal-800">{d.score} pts</span>
                    </div>
                    <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          d.score >= 80 ? 'bg-teal-500' : d.score >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(5, d.score))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Visual Chart 2: Blood Pressure (Systolic vs Diastolic) */}
            <div className="space-y-2.5 bg-slate-50/80 p-4 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-800">
                  {language === 'bn' ? '২. রক্তচাপ অগ্রগতি (Systolic বনাম Diastolic mmHg)' : '2. Blood Pressure Trends (Systolic vs Diastolic)'}
                </div>
                <span className="text-[10px] font-mono text-slate-500">Normal: 120/80 mmHg</span>
              </div>
              <div className="space-y-3">
                {chartData.map((d, i) => (
                  <div key={i} className="p-2.5 bg-white rounded-lg border border-slate-150 space-y-1.5">
                    <div className="flex justify-between text-[11px] font-medium text-slate-700">
                      <span className="font-mono text-slate-500">{d.month}</span>
                      <span className="font-mono font-bold text-slate-900">{d.systolic} / {d.diastolic} mmHg</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div>
                        <div className="flex justify-between text-rose-700 mb-0.5">
                          <span>Systolic</span>
                          <span className="font-mono">{d.systolic}</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${d.systolic > 130 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                            style={{ width: `${Math.min(100, Math.max(10, (d.systolic / 180) * 100))}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-sky-700 mb-0.5">
                          <span>Diastolic</span>
                          <span className="font-mono">{d.diastolic}</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${d.diastolic > 85 ? 'bg-amber-500' : 'bg-sky-500'}`}
                            style={{ width: `${Math.min(100, Math.max(10, (d.diastolic / 120) * 100))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Visual Chart 3: Blood Sugar, Weight & BMI */}
            <div className="space-y-2.5 bg-slate-50/80 p-4 rounded-xl border border-slate-200">
              <div className="text-xs font-bold text-slate-800">
                {language === 'bn' ? '৩. ফাস্টিং সুগার, ওজন ও বডি মাস ইনডেক্স (BMI)' : '3. Fasting Glucose, Weight & BMI'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {chartData.map((d, i) => (
                  <div key={i} className="p-3 bg-white rounded-xl border border-slate-150 space-y-2">
                    <div className="font-mono font-bold text-slate-700 text-[11px] border-b pb-1">
                      {d.month}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-amber-800 font-medium">Sugar:</span>
                      <span className="font-mono font-bold text-amber-900">{d.sugar} mmol/L</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-indigo-800 font-medium">Weight:</span>
                      <span className="font-mono font-bold text-indigo-900">{d.weight} kg</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-teal-800 font-medium">BMI:</span>
                      <span className="font-mono font-bold text-teal-900">{d.bmi} kg/m²</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Saved Monthly History Cards */}
      {records.length > 0 && (
        <div className="space-y-3 print:hidden">
          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-600">
            {language === 'bn' ? 'সংরক্ষিত মাসিক ইতিহাস' : 'Saved Monthly Checkup Timeline'}
          </h4>
          <div className="space-y-2.5">
            {[...records].reverse().map((rec) => (
              <div
                key={rec.id}
                className="p-4 bg-white rounded-xl border border-teal-100 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded font-mono text-xs font-bold">
                      {rec.monthYear}
                    </span>
                    {rec.isSample && (
                      <span className="px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded text-[10px] font-mono">
                        Sample
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-mono font-bold text-slate-900">
                      {rec.healthScore}/100
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(rec.id)}
                      className="text-slate-400 hover:text-rose-600 transition-colors"
                      title={language === 'bn' ? 'মুছুন' : 'Delete entry'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-[11px] text-slate-600 font-mono flex flex-wrap gap-x-3 gap-y-1">
                  <span>BP: {rec.systolic}/{rec.diastolic} mmHg</span>
                  <span>Sugar: {rec.fastingSugarMmol} mmol/L</span>
                  <span>Weight: {rec.weightKg} kg (BMI {rec.bmi})</span>
                  <span>HR: {rec.heartRate} bpm</span>
                  <span>SpO2: {rec.spo2}%</span>
                </div>
                {rec.biomarkers.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {rec.biomarkers.map((b, i) => (
                      <span
                        key={i}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                          b.status === 'HIGH' || b.status === 'LOW'
                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                            : b.status === 'BORDERLINE'
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        }`}
                      >
                        {b.name}: {b.value} {b.unit || ''} ({b.status})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Module 9: Permanent Profile Summary & Cloud Sync Status */}
      <div className="bg-white rounded-2xl p-4 border border-teal-100 shadow-sm flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {isCloudSynced ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                <Cloud className="w-3 h-3" />
                {language === 'bn' ? 'ক্লাউড সিঙ্ক সক্রিয়' : 'Cloud Sync Active'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-bold">
                <CloudOff className="w-3 h-3" />
                {language === 'bn' ? 'গেস্ট / লোকাল মোড' : 'Guest / Local Mode'}
              </span>
            )}
            {userProfile.bloodGroup && (
              <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold font-mono">
                {userProfile.bloodGroup}
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-slate-800">
            {userProfile.fullName || (language === 'bn' ? 'গেস্ট প্রোফাইল' : 'Guest Profile')} · {age}y / {gender} · {location}
          </p>
          {(userProfile.preExistingConditions || userProfile.emergencyContact) && (
            <p className="text-[11px] text-slate-500">
              {userProfile.preExistingConditions ? `${userProfile.preExistingConditions} · ` : ''}
              {userProfile.emergencyContact ? `Emergency: ${userProfile.emergencyContact}` : ''}
            </p>
          )}
        </div>
      </div>

      {/* Module 9: Chronological Health History Timeline (All AI Checkups) */}
      <div className="bg-white rounded-2xl p-5 border border-teal-100 shadow-sm space-y-3 print:hidden">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-teal-600" />
            <span>
              {language === 'bn'
                ? 'পূর্ববর্তী ইতিহাস (Health History Timeline)'
                : 'Health History Timeline (Saved AI Checkups)'}
            </span>
          </h4>
          <span className="text-[11px] font-mono text-slate-400">
            {diagnosisHistory.length + symptomCheckups.length}
          </span>
        </div>

        {diagnosisHistory.length === 0 && symptomCheckups.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-200">
            {language === 'bn'
              ? 'এখনো কোনো AI রোগ নির্ণয়ের ইতিহাস সংরক্ষিত হয়নি। বডি ম্যাপ, হাসপাতাল বিভাগ বা মাতৃস্বাস্থ্য ট্যাব থেকে চেকআপ করলে তা এখানে ক্রমানুসারে সংরক্ষিত হবে।'
              : 'No saved AI diagnostic reports yet. Run a checkup in Body Map, Departments, or Maternal Care to build your chronological timeline.'}
          </p>
        ) : (
          <div className="relative pl-4 border-l-2 border-teal-100 space-y-3">
            {diagnosisHistory.map((item) => {
              const tierUpper = (item.triageTier || '').toUpperCase();
              const isEmergency = tierUpper.includes('EMERGENCY') || tierUpper.includes('CRITICAL');
              const isUrgent = tierUpper.includes('SPECIALIST') || tierUpper.includes('URGENT');
              return (
                <div
                  key={item.id}
                  className="relative bg-slate-50/80 rounded-xl p-3.5 border border-slate-200 space-y-1.5"
                >
                  <span
                    className={`absolute -left-[21px] top-4 w-2.5 h-2.5 rounded-full border-2 border-white ${
                      isEmergency ? 'bg-rose-600' : isUrgent ? 'bg-amber-500' : 'bg-teal-600'
                    }`}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-700">
                          {item.sourceType === 'department' ? (
                            <Building2 className="w-3 h-3 text-teal-600" />
                          ) : item.sourceType === 'maternal' ? (
                            <Baby className="w-3 h-3 text-rose-600" />
                          ) : (
                            <Stethoscope className="w-3 h-3 text-sky-600" />
                          )}
                          {item.sourceType === 'department'
                            ? language === 'bn'
                              ? 'বিভাগীয় চেকআপ'
                              : 'Department'
                            : item.sourceType === 'maternal'
                              ? language === 'bn'
                                ? 'মাতৃস্বাস্থ্য'
                                : 'Maternal Care'
                              : language === 'bn'
                                ? 'বডি ম্যাপ'
                                : 'Body Map'}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">{item.createdAtLabel}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isEmergency
                              ? 'bg-rose-100 text-rose-800'
                              : isUrgent
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.triageTitle || item.triageTier}
                        </span>
                      </div>
                      <h5 className="font-bold text-xs text-slate-900">{item.title}</h5>
                      {item.subtitle && <p className="text-[11px] text-teal-700 font-medium">{item.subtitle}</p>}
                    </div>

                    <button
                      type="button"
                      onClick={() => void deleteDiagnosisRecord(item.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded shrink-0"
                      aria-label="Delete history item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {item.clinicalSummary && (
                    <p className="text-[11px] text-slate-600 leading-relaxed">{item.clinicalSummary}</p>
                  )}

                  {(item.icd11Codes.length > 0 || item.recommendedSpecialist) && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {item.icd11Codes.map((code, idx) => (
                        <span
                          key={idx}
                          className="px-1.5 py-0.5 rounded bg-white border border-teal-200 text-[10px] font-mono text-teal-800"
                        >
                          ICD-11: {code}
                        </span>
                      ))}
                      {item.recommendedSpecialist && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-[10px] font-semibold text-sky-800">
                          {item.recommendedSpecialist}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {diagnosisHistory.length === 0 &&
              symptomCheckups.map((rec, i) => (
                <div
                  key={i}
                  className="relative p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                >
                  <span className="absolute -left-[21px] top-4 w-2.5 h-2.5 rounded-full bg-teal-600 border-2 border-white" />
                  <div>
                    <span className="text-[10px] font-mono text-slate-400">{rec.date}</span>
                    <h4 className="font-bold text-xs text-slate-900">{rec.summary}</h4>
                    <p className="text-[11px] text-teal-700">{rec.triage}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-base font-mono font-bold text-slate-900 tabular-nums">{rec.score}</span>
                    <span className="text-[10px] text-slate-400 block">Score</span>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Module 9: Data Privacy Controls (Export / Delete My Data) */}
      <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 shadow-sm space-y-3 print:hidden">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              <span>
                {language === 'bn'
                  ? 'ডেটা এক্সপোর্ট বা মুছুন (Privacy & Control)'
                  : 'Export or Delete My Health Data (HIPAA/GDPR)'}
              </span>
            </h4>
            <p className="text-[11px] text-slate-300 mt-0.5">
              {language === 'bn'
                ? 'আপনার সকল প্রোফাইল, মাসিক চেকআপ, ডায়াগনোসিস ইতিহাস ও মাতৃস্বাস্থ্য ডেটা CSV বা PDF রিপোর্টে ডাউনলোড অথবা স্থায়ীভাবে মুছে ফেলুন।'
                : 'Download a portable CSV or PDF report of all your health data (with AI HEALTH ASSISTANT title) or permanently erase it.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowJsonExport(true)}
            className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {language === 'bn'
                ? 'সকল ডেটা এক্সপোর্ট করুন (CSV ও PDF)'
                : 'Export All Data (CSV & PDF)'}
            </span>
          </button>

          {!confirmPrivacyDelete ? (
            <button
              type="button"
              onClick={() => setConfirmPrivacyDelete(true)}
              className="px-3.5 py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-200 border border-rose-500/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {language === 'bn' ? 'সকল ডেটা স্থায়ীভাবে মুছুন' : 'Delete All My Data'}
              </span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 bg-rose-950/90 border border-rose-500/60 px-3 py-1.5 rounded-xl">
              <span className="text-[11px] font-semibold text-rose-200">
                {language === 'bn' ? 'সব তথ্য মুছে ফেলতে নিশ্চিত?' : 'Permanently delete everything?'}
              </span>
              <button
                type="button"
                onClick={() => void handlePrivacyDeleteAll()}
                disabled={deletingAllData}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[11px] font-bold"
              >
                {deletingAllData ? '...' : language === 'bn' ? 'হ্যাঁ, মুছুন' : 'Confirm Delete'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmPrivacyDelete(false)}
                className="px-2 py-1 bg-slate-800 text-slate-200 rounded-lg text-[11px]"
              >
                {language === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4. Structured Printable / Exportable Doctor Clinical Report Modal */}
      {showDoctorReport && (
        <DoctorClinicalReportModal
          language={language}
          isCloudSynced={isCloudSynced}
          userProfile={userProfile}
          age={age}
          gender={gender}
          location={location}
          records={records}
          diagnosisRows={unifiedDiagnosisRows}
          pregnancyLog={pregnancyLog}
          onLoadSampleData={handleRestoreSampleData}
          onClose={() => setShowDoctorReport(false)}
        />
      )}

      {/* 5. Structured JSON Data Export Report & Viewer Modal */}
      {showJsonExport && (
        <StructuredJsonExportModal
          language={language}
          isCloudSynced={isCloudSynced}
          uid={user?.uid || null}
          userProfile={userProfile}
          age={age}
          gender={gender}
          location={location}
          records={records}
          diagnosisRows={unifiedDiagnosisRows}
          pregnancyLog={pregnancyLog}
          onClose={() => setShowJsonExport(false)}
        />
      )}
    </div>
  );
}
