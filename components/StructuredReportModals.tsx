'use client';

import React, { useMemo, useState } from 'react';
import {
  Printer,
  ExternalLink,
  Download,
  Copy,
  Check,
  X,
  FileSpreadsheet,
  FileText,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Baby,
  HeartPulse,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import type { UserProfileData } from '../lib/firebase';
import type { MonthlyVitalEntry, MaternalStorageState } from '../lib/healthTypes';
import {
  buildDoctorReportHtml,
  buildStructuredCsvExport,
  buildStructuredExportPayload,
  classifyBpStatus,
  classifySugarStatus,
  classifyBmiLabel,
  generateReportId,
  printHtmlReportAsPdf,
  savePendingPrintReport,
  triggerSafeBlobDownload,
  type UnifiedDiagnosisRow,
} from '../lib/reportGenerator';
import { downloadHtmlReportAsPdf } from '../lib/pdfExport';

function badgeToneClass(tone: 'emerald' | 'amber' | 'rose' | 'sky'): string {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'amber':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'rose':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-sky-50 text-sky-800 border-sky-200';
  }
}

interface DoctorClinicalReportModalProps {
  language: 'bn' | 'en';
  isCloudSynced: boolean;
  userProfile: UserProfileData;
  age: number;
  gender: string;
  location: string;
  records: MonthlyVitalEntry[];
  diagnosisRows: UnifiedDiagnosisRow[];
  pregnancyLog: MaternalStorageState;
  onLoadSampleData: () => void;
  onClose: () => void;
}

export function DoctorClinicalReportModal({
  language,
  isCloudSynced,
  userProfile,
  age,
  gender,
  location,
  records,
  diagnosisRows,
  pregnancyLog,
  onLoadSampleData,
  onClose,
}: DoctorClinicalReportModalProps) {
  const bn = language === 'bn';
  const [reportId] = useState<string>(() => generateReportId());
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);
  const [generatedPdfUrl, setGeneratedPdfUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => a.monthYear.localeCompare(b.monthYear)),
    [records]
  );
  const latestRecord =
    sortedRecords.length > 0 ? sortedRecords[sortedRecords.length - 1] : null;
  const previousRecord =
    sortedRecords.length > 1 ? sortedRecords[sortedRecords.length - 2] : null;
  const hasSampleData = sortedRecords.some((r) => Boolean(r.isSample));

  const labRows = useMemo(
    () =>
      sortedRecords.flatMap((r) =>
        (r.biomarkers || []).map((b) => ({ monthYear: r.monthYear, ...b }))
      ),
    [sortedRecords]
  );

  const hasMaternalActivity =
    (pregnancyLog.kickHistory && pregnancyLog.kickHistory.length > 0) ||
    (pregnancyLog.ancChecked && pregnancyLog.ancChecked.length > 0) ||
    pregnancyLog.kickCount > 0 ||
    Boolean(userProfile.pregnancyLmpDate);

  const doctorReportHtml = useMemo(
    () =>
      buildDoctorReportHtml({
        reportId,
        language,
        isCloudSynced,
        userProfile,
        age,
        gender,
        location,
        records: sortedRecords,
        diagnosisRows,
        pregnancyLog,
      }),
    [
      age,
      diagnosisRows,
      gender,
      isCloudSynced,
      language,
      location,
      pregnancyLog,
      reportId,
      sortedRecords,
      userProfile,
    ]
  );

  const handlePreparePrintTab = () => {
    savePendingPrintReport({
      reportId,
      language,
      isCloudSynced,
      userProfile,
      age,
      gender,
      location,
      records: sortedRecords,
      diagnosisRows,
      pregnancyLog,
      generatedAt: new Date().toISOString(),
    });
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setActionNotice(null);
    setGeneratedPdfUrl(null);
    const filename = `ai-health-assistant-clinical-report-${new Date().toISOString().slice(0, 10)}.pdf`;
    const result = await downloadHtmlReportAsPdf(doctorReportHtml, filename);
    setDownloadingPdf(false);
    if (result.blobUrl) {
      setGeneratedPdfUrl(result.blobUrl);
    }
    if (result.ok) {
      setActionNotice(
        bn
          ? `PDF ফাইল (${result.filename}) তৈরি ও ডাউনলোড শুরু হয়েছে।`
          : `PDF file (${result.filename}) generated and download started.`
      );
    } else {
      setActionNotice(
        bn
          ? `PDF ডাউনলোড সম্পন্ন হয়নি (${result.error || 'অজানা ত্রুটি'})। "নতুন ট্যাবে প্রিন্ট" বাটনে ক্লিক করে Save as PDF ব্যবহার করুন।`
          : `PDF download failed (${result.error || 'unknown error'}). Use "Open Tab" and Save as PDF.`
      );
    }
  };

  const handlePrint = () => {
    setActionNotice(null);
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (inIframe) {
      // Attempt print in case browser allows it, while clearly guiding the user to direct PDF or new tab
      printHtmlReportAsPdf(doctorReportHtml);
      setActionNotice(
        bn
          ? 'নিরাপত্তার কারণে এই প্রিভিউ ফ্রেমের ভেতর ব্রাউজারের প্রিন্ট ডায়ালগ ব্লক থাকে। প্রিন্ট করতে উপরের "নতুন ট্যাবে প্রিন্ট" বাটনে ক্লিক করুন অথবা সরাসরি "PDF ডাউনলোড" করুন।'
          : 'This preview frame blocks the browser print dialog. Click "Open Tab" to print in a full browser tab, or click "Download PDF" for a direct PDF file.'
      );
      return;
    }
    const ok = printHtmlReportAsPdf(doctorReportHtml);
    if (!ok) {
      setActionNotice(
        bn
          ? 'প্রিন্ট চালু করা যায়নি। সরাসরি "PDF ডাউনলোড" বা "নতুন ট্যাবে প্রিন্ট" ব্যবহার করুন।'
          : 'Print could not start here. Please use "Download PDF" or "Open Tab".'
      );
    }
  };

  const handleDownloadHtml = () => {
    const ok = triggerSafeBlobDownload(
      doctorReportHtml,
      `ai-health-assistant-clinical-report-${new Date().toISOString().slice(0, 10)}.html`,
      'text/html;charset=utf-8'
    );
    setActionNotice(
      ok
        ? bn
          ? 'সুসংগঠিত ক্লিনিক্যাল রিপোর্ট (HTML) ডাউনলোড শুরু হয়েছে। এটি ব্রাউজারে খুলে প্রিন্ট বা PDF সেভ করতে পারবেন।'
          : 'Structured clinical report download started. Open the file in any browser to view, print, or save as PDF.'
        : bn
          ? 'ডাউনলোড ব্লক হয়েছে। "নতুন ট্যাবে প্রিন্ট" বা "কপি" ব্যবহার করুন।'
          : 'Download was blocked. Use "Open Printable Tab" or "Copy".'
    );
  };

  const handleCopyText = async () => {
    const lines = [
      `AI HEALTH ASSISTANT — Clinical Health Report (${reportId})`,
      `Date: ${new Date().toLocaleDateString()} | Mode: ${isCloudSynced ? 'Cloud Synced' : 'Local / Guest'}`,
      `Patient: ${userProfile.fullName || 'Guest Profile'} | Age: ${age}y | Gender: ${gender} | Blood Group: ${userProfile.bloodGroup || '-'} | Location: ${location}`,
      `Conditions: ${userProfile.preExistingConditions || '-'} | Emergency Contact: ${userProfile.emergencyContact || '-'}`,
      '',
      ...(latestRecord?.aiSummary
        ? [`Latest AI Assessment (${latestRecord.monthYear} — ${latestRecord.healthScore}/100):`, latestRecord.aiSummary, '']
        : []),
      'Monthly Vitals Timeline:',
      ...sortedRecords.map(
        (r) =>
          `- ${r.monthYear}: Score ${r.healthScore}/100 | BP ${r.systolic}/${r.diastolic} mmHg | Sugar ${r.fastingSugarMmol} mmol/L | Weight ${r.weightKg}kg (BMI ${r.bmi}) | HR ${r.heartRate} bpm / SpO2 ${r.spo2}%`
      ),
      ...(labRows.length > 0
        ? [
            '',
            'Lab Biomarkers:',
            ...labRows.map(
              (b) =>
                `- ${b.monthYear} | ${b.name} (${b.loinc_code || '-'}): ${b.value} ${b.unit || ''} [Ref: ${b.reference_range || '-'}] — ${b.status}`
            ),
          ]
        : []),
      ...(diagnosisRows.length > 0
        ? [
            '',
            'Diagnostic Checkups:',
            ...diagnosisRows.map(
              (d) =>
                `- ${d.date} | ${d.title} (${d.triageTier}) | Specialist: ${d.specialist} | Symptoms: ${d.symptomsSummary}`
            ),
          ]
        : []),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setActionNotice(
        bn
          ? 'কপি করা যায়নি। "নতুন ট্যাবে প্রিন্ট" বা "ডাউনলোড" ব্যবহার করুন।'
          : 'Could not copy to clipboard. Use "Open Printable Tab" or "Download".'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 print:static print:bg-white print:p-0">
      <div className="bg-slate-100 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-300 print:max-h-none print:shadow-none print:border-0 print:bg-white">
        {/* Sticky Action Bar */}
        <div className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-teal-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold truncate">
              {bn ? 'ক্লিনিক্যাল রিপোর্ট প্রিভিউ' : 'Clinical Report Preview'}
            </span>
            <span className="text-[10px] font-mono text-slate-300 hidden sm:inline">
              {reportId}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={downloadingPdf}
              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              {downloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {downloadingPdf
                  ? bn
                    ? 'PDF তৈরি হচ্ছে...'
                    : 'Generating PDF...'
                  : bn
                    ? 'PDF ডাউনলোড'
                    : 'Download PDF'}
              </span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-2.5 py-1.5 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{bn ? 'প্রিন্ট' : 'Print'}</span>
            </button>
            <a
              href="/print-report"
              target="_blank"
              rel="noopener noreferrer"
              onClick={handlePreparePrintTab}
              onAuxClick={handlePreparePrintTab}
              className="px-2.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{bn ? 'নতুন ট্যাবে প্রিন্ট' : 'Open Tab'}</span>
            </a>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{bn ? 'ডাউনলোড (HTML)' : 'Download'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyText()}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg"
              aria-label="Close report"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Organized Clinical Document Sheet */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 print:p-0">
          {actionNotice && (
            <div className="mb-3 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <span>{actionNotice}</span>
                {generatedPdfUrl && (
                  <a
                    href={generatedPdfUrl}
                    download={`ai-health-assistant-clinical-report-${new Date().toISOString().slice(0, 10)}.pdf`}
                    className="underline font-bold text-teal-800 hover:text-teal-950"
                  >
                    {bn ? 'আবার PDF ডাউনলোড করুন' : 'Download PDF again'}
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                className="text-amber-700 hover:text-amber-950 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden print:border-0 print:rounded-none print:shadow-none">
            {/* Document Banner Header */}
            <div className="bg-gradient-to-br from-teal-700 to-teal-800 text-white p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-[10px] font-bold tracking-widest uppercase text-teal-200">
                  AI HEALTH ASSISTANT · CLINICAL RECORD
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold mt-1">
                  {bn
                    ? 'ডাক্তারের জন্য ক্লিনিক্যাল স্বাস্থ্য রিপোর্ট'
                    : 'Clinical Longitudinal Health Summary Report'}
                </h2>
                <p className="text-xs text-teal-100 mt-0.5">
                  {bn
                    ? 'ভাইটালস ট্রেন্ড, LOINC ল্যাব বায়োমার্কার ও রোগ নির্ণয় ইতিহাস'
                    : 'Longitudinal vitals, LOINC lab biomarkers & diagnostic checkup history'}
                </p>
              </div>
              <div className="bg-white/10 border border-white/20 rounded-xl px-3.5 py-2.5 text-[11px] font-mono space-y-0.5">
                <div>
                  <span className="text-teal-200">ID:</span> {reportId}
                </div>
                <div>
                  <span className="text-teal-200">{bn ? 'তারিখ:' : 'Date:'}</span>{' '}
                  {new Date().toLocaleDateString()}
                </div>
                <div>
                  <span className="text-teal-200">{bn ? 'মোড:' : 'Mode:'}</span>{' '}
                  {isCloudSynced ? 'Cloud Synced' : 'Local / Guest'}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-6">
              {hasSampleData && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {bn
                      ? 'এই রিপোর্টে পূর্ব-লোডকৃত কিছু নমুনা (Sample) মাসিক রেকর্ড রয়েছে। আপনার প্রকৃত স্বাস্থ্য তথ্য যোগ করলে সেগুলো স্বয়ংক্রিয়ভাবে যুক্ত হবে।'
                      : 'This report includes pre-loaded sample monthly records for preview. Your real checkups will automatically appear here.'}
                  </span>
                </div>
              )}

              {/* Section 01: Patient Profile & KPI Snapshot */}
              <section className="space-y-3">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 border-b-2 border-slate-200 pb-1.5 flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white font-mono text-[10px]">
                    01
                  </span>
                  <span>
                    {bn
                      ? 'রোগীর পরিচিতি ও সর্বশেষ অবস্থা'
                      : 'Patient Profile & Executive Snapshot'}
                  </span>
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                  <div className="col-span-2">
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      {bn ? 'রোগীর নাম' : 'Patient Name'}
                    </span>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {userProfile.fullName || (bn ? 'গেস্ট প্রোফাইল' : 'Guest Profile')}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      {bn ? 'বয়স / লিঙ্গ' : 'Age / Gender'}
                    </span>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {age} {bn ? 'বছর' : 'yrs'} · {gender}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      {bn ? 'রক্তের গ্রুপ' : 'Blood Group'}
                    </span>
                    <div className="font-mono font-bold text-slate-900 mt-0.5">
                      {userProfile.bloodGroup || '-'}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      {bn ? 'অবস্থান' : 'Location'}
                    </span>
                    <div className="font-semibold text-slate-800 mt-0.5">{location}</div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      {bn ? 'পূর্ববর্তী রোগ' : 'Conditions'}
                    </span>
                    <div className="font-semibold text-slate-800 mt-0.5 truncate">
                      {userProfile.preExistingConditions || '-'}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      {bn ? 'জরুরি যোগাযোগ' : 'Emergency'}
                    </span>
                    <div className="font-mono font-semibold text-slate-800 mt-0.5 truncate">
                      {userProfile.emergencyContact || '-'}
                    </div>
                  </div>
                </div>

                {latestRecord ? (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {(() => {
                      const bpSt = classifyBpStatus(
                        latestRecord.systolic,
                        latestRecord.diastolic,
                        language
                      );
                      const sgSt = classifySugarStatus(latestRecord.fastingSugarMmol, language);
                      const bmiSt = classifyBmiLabel(latestRecord.bmi, language);
                      const scoreDiff = previousRecord
                        ? latestRecord.healthScore - previousRecord.healthScore
                        : null;
                      const scoreTone: 'emerald' | 'amber' | 'rose' =
                        latestRecord.healthScore >= 80
                          ? 'emerald'
                          : latestRecord.healthScore >= 60
                            ? 'amber'
                            : 'rose';
                      return (
                        <>
                          <div className="p-3 rounded-xl border border-slate-200 bg-white">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">
                              {bn ? 'হেলথ স্কোর' : 'Wellness Score'}
                            </div>
                            <div className="font-mono font-extrabold text-base text-slate-900 my-1">
                              {latestRecord.healthScore}
                              <span className="text-[11px] font-normal text-slate-500">/100</span>
                            </div>
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${badgeToneClass(scoreTone)}`}
                            >
                              {scoreDiff !== null
                                ? `${scoreDiff >= 0 ? '+' : ''}${scoreDiff} ${bn ? 'পয়েন্ট' : 'vs prev'}`
                                : latestRecord.monthYear}
                            </span>
                          </div>
                          <div className="p-3 rounded-xl border border-slate-200 bg-white">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">
                              {bn ? 'রক্তচাপ (BP)' : 'Blood Pressure'}
                            </div>
                            <div className="font-mono font-extrabold text-base text-slate-900 my-1">
                              {latestRecord.systolic}/{latestRecord.diastolic}
                            </div>
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${badgeToneClass(bpSt.tone)}`}
                            >
                              {bpSt.label}
                            </span>
                          </div>
                          <div className="p-3 rounded-xl border border-slate-200 bg-white">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">
                              {bn ? 'ফাস্টিং সুগার' : 'Fasting Sugar'}
                            </div>
                            <div className="font-mono font-extrabold text-base text-slate-900 my-1">
                              {latestRecord.fastingSugarMmol}
                              <span className="text-[10px] font-normal text-slate-500"> mmol/L</span>
                            </div>
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${badgeToneClass(sgSt.tone)}`}
                            >
                              {sgSt.label}
                            </span>
                          </div>
                          <div className="p-3 rounded-xl border border-slate-200 bg-white">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">
                              {bn ? 'ওজন / BMI' : 'Weight / BMI'}
                            </div>
                            <div className="font-mono font-extrabold text-base text-slate-900 my-1">
                              {latestRecord.weightKg}
                              <span className="text-[10px] font-normal text-slate-500">
                                {' '}
                                kg ({latestRecord.bmi})
                              </span>
                            </div>
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${badgeToneClass(bmiSt.tone)}`}
                            >
                              {bmiSt.label}
                            </span>
                          </div>
                          <div className="p-3 rounded-xl border border-slate-200 bg-white col-span-2 sm:col-span-1">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">
                              HR / SpO2
                            </div>
                            <div className="font-mono font-extrabold text-base text-slate-900 my-1">
                              {latestRecord.heartRate}
                              <span className="text-[10px] font-normal text-slate-500">
                                {' '}
                                / {latestRecord.spo2}%
                              </span>
                            </div>
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${badgeToneClass(latestRecord.spo2 >= 95 ? 'emerald' : 'rose')}`}
                            >
                              {latestRecord.spo2 >= 95
                                ? bn
                                  ? 'স্বাভাবিক'
                                  : 'Normal'
                                : bn
                                  ? 'কম SpO2'
                                  : 'Low SpO2'}
                            </span>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {bn
                        ? 'মাসিক ভাইটালস রেকর্ড এখনো যোগ করা হয়নি।'
                        : 'No monthly vitals logged yet.'}
                    </span>
                    <button
                      type="button"
                      onClick={onLoadSampleData}
                      className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold"
                    >
                      {bn ? 'নমুনা ডেটা লোড করুন' : 'Load Sample Data'}
                    </button>
                  </div>
                )}
              </section>

              {/* Section 02: AI Clinical Assessment */}
              {latestRecord?.aiSummary && (
                <section className="space-y-3">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 border-b-2 border-slate-200 pb-1.5 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white font-mono text-[10px]">
                      02
                    </span>
                    <span>
                      {bn
                        ? `সর্বশেষ AI ক্লিনিক্যাল মূল্যায়ন (${latestRecord.monthYear})`
                        : `Latest AI Clinical Assessment (${latestRecord.monthYear})`}
                    </span>
                  </h3>
                  <div className="bg-teal-50/80 border border-teal-200 border-l-4 border-l-teal-700 rounded-xl p-4 space-y-3">
                    <p className="text-xs sm:text-sm text-teal-950 leading-relaxed">
                      {latestRecord.aiSummary}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-white rounded-xl p-3 border border-emerald-200 space-y-1">
                        <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{bn ? 'ইতিবাচক দিক' : 'Positive Highlights'}</span>
                        </div>
                        <ul className="list-disc pl-4 text-[11px] text-slate-700 space-y-0.5">
                          {latestRecord.aiHighlights && latestRecord.aiHighlights.length > 0 ? (
                            latestRecord.aiHighlights.map((h, i) => <li key={i}>{h}</li>)
                          ) : (
                            <li>{bn ? 'কোনোটি নেই' : 'None noted'}</li>
                          )}
                        </ul>
                      </div>
                      <div className="bg-white rounded-xl p-3 border border-amber-200 space-y-1">
                        <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{bn ? 'সতর্কতা ও ঝুঁকি' : 'Clinical Warnings'}</span>
                        </div>
                        <ul className="list-disc pl-4 text-[11px] text-slate-700 space-y-0.5">
                          {latestRecord.aiWarnings && latestRecord.aiWarnings.length > 0 ? (
                            latestRecord.aiWarnings.map((w, i) => <li key={i}>{w}</li>)
                          ) : (
                            <li>{bn ? 'কোনো গুরুতর ঝুঁকি নেই' : 'No warnings flagged'}</li>
                          )}
                        </ul>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Section 03: Monthly Vitals Timeline */}
              <section className="space-y-3">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 border-b-2 border-slate-200 pb-1.5 flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white font-mono text-[10px]">
                    03
                  </span>
                  <span>
                    {bn
                      ? 'মাসিক ভাইটালস ও প্রগতি টাইমলাইন'
                      : 'Monthly Vitals & Longitudinal Timeline'}
                  </span>
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700">
                        <th className="p-2.5 border-b border-slate-200">{bn ? 'মাস' : 'Month'}</th>
                        <th className="p-2.5 border-b border-slate-200">{bn ? 'স্কোর' : 'Score'}</th>
                        <th className="p-2.5 border-b border-slate-200">{bn ? 'রক্তচাপ' : 'BP'}</th>
                        <th className="p-2.5 border-b border-slate-200">{bn ? 'সুগার' : 'Sugar'}</th>
                        <th className="p-2.5 border-b border-slate-200">{bn ? 'ওজন/BMI' : 'Weight/BMI'}</th>
                        <th className="p-2.5 border-b border-slate-200">HR/SpO2</th>
                        <th className="p-2.5 border-b border-slate-200">{bn ? 'টেস্ট' : 'Labs'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortedRecords.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-4 text-center text-slate-500">
                            {bn ? 'কোনো মাসিক রেকর্ড নেই।' : 'No monthly vitals logged.'}
                          </td>
                        </tr>
                      ) : (
                        sortedRecords.map((r) => {
                          const trend = r.trendDirection || 'STABLE';
                          const tTone: 'emerald' | 'amber' | 'rose' =
                            trend === 'IMPROVING'
                              ? 'emerald'
                              : trend === 'WARNING'
                                ? 'rose'
                                : 'amber';
                          return (
                            <tr key={r.id} className="even:bg-slate-50/70">
                              <td className="p-2.5 font-mono font-bold text-slate-900">
                                {r.monthYear}
                                {r.isSample && (
                                  <span className="block text-[9px] text-amber-700 font-sans">
                                    {bn ? 'নমুনা' : 'Sample'}
                                  </span>
                                )}
                              </td>
                              <td className="p-2.5 font-mono font-bold">
                                {r.healthScore}/100
                                <span
                                  className={`block w-fit mt-0.5 px-1.5 py-0.5 rounded text-[9px] border ${badgeToneClass(tTone)}`}
                                >
                                  {trend}
                                </span>
                              </td>
                              <td className="p-2.5 font-mono">
                                {r.systolic}/{r.diastolic} mmHg
                              </td>
                              <td className="p-2.5 font-mono">
                                {r.fastingSugarMmol} mmol/L
                                <span className="block text-[9px] text-slate-500">
                                  {Math.round(r.fastingSugarMmol * 18.0182)} mg/dL
                                </span>
                              </td>
                              <td className="p-2.5 font-mono">
                                {r.weightKg} kg
                                <span className="block text-[9px] text-slate-500">
                                  BMI {r.bmi}
                                </span>
                              </td>
                              <td className="p-2.5 font-mono">
                                {r.heartRate} / {r.spo2}%
                              </td>
                              <td className="p-2.5 text-slate-600">
                                {r.biomarkers.length > 0 ? `${r.biomarkers.length}` : '-'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Section 04: Lab Biomarkers */}
              {labRows.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 border-b-2 border-slate-200 pb-1.5 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white font-mono text-[10px]">
                      04
                    </span>
                    <span>
                      {bn
                        ? 'ল্যাব বায়োমার্কার বিশ্লেষণ (LOINC ভিত্তিক)'
                        : 'Diagnostic Lab Biomarkers (LOINC)'}
                    </span>
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700">
                          <th className="p-2.5 border-b border-slate-200">{bn ? 'মাস' : 'Month'}</th>
                          <th className="p-2.5 border-b border-slate-200">{bn ? 'পরীক্ষার নাম' : 'Test'}</th>
                          <th className="p-2.5 border-b border-slate-200">LOINC</th>
                          <th className="p-2.5 border-b border-slate-200">{bn ? 'ফলাফল' : 'Result'}</th>
                          <th className="p-2.5 border-b border-slate-200">{bn ? 'রেফারেন্স' : 'Range'}</th>
                          <th className="p-2.5 border-b border-slate-200">{bn ? 'অবস্থা' : 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {labRows.map((b, i) => {
                          const st = (b.status || 'NORMAL').toUpperCase();
                          const tone: 'emerald' | 'amber' | 'rose' | 'sky' =
                            st === 'HIGH'
                              ? 'rose'
                              : st === 'LOW'
                                ? 'sky'
                                : st === 'BORDERLINE'
                                  ? 'amber'
                                  : 'emerald';
                          return (
                            <tr key={`${b.monthYear}_${b.name}_${i}`} className="even:bg-slate-50/70">
                              <td className="p-2.5 font-mono text-slate-600">{b.monthYear}</td>
                              <td className="p-2.5 font-bold text-slate-900">{b.name}</td>
                              <td className="p-2.5 font-mono text-slate-500">{b.loinc_code || '-'}</td>
                              <td className="p-2.5 font-mono font-bold text-slate-900">
                                {b.value} {b.unit || ''}
                              </td>
                              <td className="p-2.5 font-mono text-slate-600">
                                {b.reference_range || '-'}
                              </td>
                              <td className="p-2.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${badgeToneClass(tone)}`}
                                >
                                  {st}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Section 05: Diagnosis Checkup History */}
              {diagnosisRows.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 border-b-2 border-slate-200 pb-1.5 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white font-mono text-[10px]">
                      {labRows.length > 0 ? '05' : '04'}
                    </span>
                    <span>
                      {bn
                        ? 'সাম্প্রতিক উপসর্গ ও রোগ নির্ণয় ইতিহাস'
                        : 'Symptom & Diagnostic Checkup History'}
                    </span>
                  </h3>
                  <div className="space-y-2.5">
                    {diagnosisRows.map((d) => {
                      const tier = (d.triageTier || 'ROUTINE').toUpperCase();
                      const tone: 'emerald' | 'amber' | 'rose' =
                        tier.includes('EMERGENCY') || tier.includes('RED')
                          ? 'rose'
                          : tier.includes('URGENT') || tier.includes('YELLOW')
                            ? 'amber'
                            : 'emerald';
                      return (
                        <div
                          key={d.id}
                          className="rounded-xl border border-slate-200 overflow-hidden"
                        >
                          <div className="bg-slate-50 px-3.5 py-2.5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-slate-900">{d.title}</div>
                              <div className="text-[11px] text-slate-500">
                                {d.date} · {bn ? 'বিশেষজ্ঞ:' : 'Specialist:'}{' '}
                                <span className="font-semibold text-slate-700">{d.specialist}</span>
                                {d.icd11Codes.length > 0 && ` · ICD-11: ${d.icd11Codes.join(', ')}`}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeToneClass(tone)}`}
                            >
                              {tier}
                              {d.score > 0 ? ` · ${d.score}/100` : ''}
                            </span>
                          </div>
                          <div className="p-3 text-[11px] text-slate-700 space-y-1">
                            <div>
                              <strong className="text-slate-900">
                                {bn ? 'উপসর্গ:' : 'Symptoms:'}
                              </strong>{' '}
                              {d.symptomsSummary}
                            </div>
                            {d.clinicalSummary && (
                              <div>
                                <strong className="text-slate-900">
                                  {bn ? 'সারাংশ:' : 'Assessment:'}
                                </strong>{' '}
                                {d.clinicalSummary}
                              </div>
                            )}
                            {d.recommendedTests.length > 0 && (
                              <div>
                                <strong className="text-slate-900">
                                  {bn ? 'প্রস্তাবিত পরীক্ষা:' : 'Suggested Tests:'}
                                </strong>{' '}
                                {d.recommendedTests.join(', ')}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Maternal Summary */}
              {hasMaternalActivity && (
                <section className="space-y-2.5">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 border-b-2 border-slate-200 pb-1.5 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-pink-600 text-white font-mono text-[10px]">
                      M
                    </span>
                    <span>
                      {bn
                        ? 'মাতৃস্বাস্থ্য ও গর্ভাবস্থা ট্র্যাকিং সারাংশ'
                        : 'Maternal & Pregnancy Tracking Summary'}
                    </span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-pink-50/70 border border-pink-200 rounded-xl p-3 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-pink-700 uppercase">LMP Date</span>
                      <div className="font-mono font-bold text-slate-900">
                        {pregnancyLog.lmpDate || userProfile.pregnancyLmpDate || '-'}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-pink-700 uppercase">
                        {bn ? 'ANC চেকআপ' : 'ANC Visits'}
                      </span>
                      <div className="font-mono font-bold text-slate-900">
                        {pregnancyLog.ancChecked?.length || 0}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-pink-700 uppercase">
                        {bn ? 'কিক সেশন' : 'Kick Sessions'}
                      </span>
                      <div className="font-mono font-bold text-slate-900">
                        {pregnancyLog.kickHistory?.length || 0}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-pink-700 uppercase">
                        {bn ? 'ব্যাগ প্রস্তুতি' : 'Bag Items'}
                      </span>
                      <div className="font-mono font-bold text-slate-900">
                        {pregnancyLog.bagChecked?.length || 0}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Footer Disclaimer */}
              <div className="border-t-2 border-slate-200 pt-4 flex flex-wrap items-end justify-between gap-4 text-[10px] text-slate-500">
                <div className="max-w-lg leading-relaxed">
                  <strong className="text-slate-700">
                    {bn ? 'চিকিৎসা সতর্কতা (BMDC):' : 'Clinical Disclaimer:'}
                  </strong>{' '}
                  {bn
                    ? 'এই রিপোর্টটি AI HEALTH ASSISTANT দ্বারা প্রস্তুতকৃত প্রাথমিক ট্র্যাকিং সারাংশ। চূড়ান্ত চিকিৎসার জন্য মূল ল্যাব রিপোর্টসহ BMDC নিবন্ধিত চিকিৎসকের পরামর্শ নিন।'
                    : 'Generated by AI HEALTH ASSISTANT for physician review. Please verify all biomarkers against original diagnostic lab sheets.'}
                  <div className="mt-1 text-slate-400">
                    Lorance soft work group &amp; Jobayer&apos;s Lab
                  </div>
                </div>
                <div className="min-w-[180px] border-t border-dashed border-slate-400 pt-1 text-center text-slate-600 font-semibold">
                  {bn ? 'চিকিৎসকের স্বাক্ষর ও মন্তব্য' : 'Physician Signature & Notes'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface StructuredJsonExportModalProps {
  language: 'bn' | 'en';
  isCloudSynced: boolean;
  uid: string | null;
  userProfile: UserProfileData;
  age: number;
  gender: string;
  location: string;
  records: MonthlyVitalEntry[];
  diagnosisRows: UnifiedDiagnosisRow[];
  pregnancyLog: MaternalStorageState;
  onClose: () => void;
}

export function StructuredJsonExportModal({
  language,
  isCloudSynced,
  uid,
  userProfile,
  age,
  gender,
  location,
  records,
  diagnosisRows,
  pregnancyLog,
  onClose,
}: StructuredJsonExportModalProps) {
  const bn = language === 'bn';
  const hasSampleRecords = records.some((r) => Boolean(r.isSample));
  const hasRealRecords = records.some((r) => !r.isSample);
  const [includeSamples, setIncludeSamples] = useState<boolean>(
    hasRealRecords ? false : hasSampleRecords
  );
  const [viewMode, setViewMode] = useState<'pdf' | 'csv'>('pdf');
  const [copiedCsv, setCopiedCsv] = useState<boolean>(false);
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);
  const [generatedPdfUrl, setGeneratedPdfUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reportId] = useState<string>(() => generateReportId());

  const payload = useMemo(
    () =>
      buildStructuredExportPayload({
        reportId,
        isCloudSynced,
        uid,
        userProfile,
        age,
        gender,
        location,
        records,
        diagnosisRows,
        pregnancyLog,
        includeSampleRecords: includeSamples,
      }),
    [
      age,
      diagnosisRows,
      gender,
      includeSamples,
      isCloudSynced,
      location,
      pregnancyLog,
      records,
      reportId,
      uid,
      userProfile,
    ]
  );

  const csvContent = useMemo(
    () => buildStructuredCsvExport(payload, language),
    [language, payload]
  );

  const pdfRecords = useMemo(
    () =>
      (includeSamples ? records : records.filter((r) => !r.isSample)).slice().sort((a, b) =>
        a.monthYear.localeCompare(b.monthYear)
      ),
    [includeSamples, records]
  );

  const pdfHtml = useMemo(
    () =>
      buildDoctorReportHtml({
        reportId,
        language,
        isCloudSynced,
        userProfile,
        age,
        gender,
        location,
        records: pdfRecords,
        diagnosisRows,
        pregnancyLog,
      }),
    [
      age,
      diagnosisRows,
      gender,
      isCloudSynced,
      language,
      location,
      pdfRecords,
      pregnancyLog,
      reportId,
      userProfile,
    ]
  );

  const handlePreparePdfPrintTab = () => {
    savePendingPrintReport({
      reportId,
      language,
      isCloudSynced,
      userProfile,
      age,
      gender,
      location,
      records: pdfRecords,
      diagnosisRows,
      pregnancyLog,
      generatedAt: new Date().toISOString(),
    });
  };

  const handleDownloadCsv = () => {
    const ok = triggerSafeBlobDownload(
      csvContent,
      `ai-health-assistant-data-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8'
    );
    setNotice(
      ok
        ? bn
          ? 'AI HEALTH ASSISTANT শিরোনামসহ CSV ফাইল ডাউনলোড শুরু হয়েছে।'
          : 'CSV export with AI HEALTH ASSISTANT title has started downloading.'
        : bn
          ? 'ডাউনলোড ব্লক হয়েছে। "কপি CSV" বাটন ব্যবহার করুন।'
          : 'Download was blocked. Please use "Copy CSV".'
    );
  };

  const handleExportPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setNotice(null);
    setGeneratedPdfUrl(null);
    const filename = `ai-health-assistant-data-${new Date().toISOString().slice(0, 10)}.pdf`;
    const result = await downloadHtmlReportAsPdf(pdfHtml, filename);
    setDownloadingPdf(false);
    if (result.blobUrl) {
      setGeneratedPdfUrl(result.blobUrl);
    }
    if (result.ok) {
      setNotice(
        bn
          ? `AI HEALTH ASSISTANT শিরোনামসহ PDF ফাইল (${result.filename}) ডাউনলোড শুরু হয়েছে।`
          : `PDF report (${result.filename}) with AI HEALTH ASSISTANT title downloaded.`
      );
    } else {
      setNotice(
        bn
          ? `PDF ডাউনলোড ব্যর্থ হয়েছে (${result.error || 'অজানা ত্রুটি'})। "নতুন ট্যাবে PDF" বাটনে ক্লিক করে Save as PDF করুন।`
          : `PDF download failed (${result.error || 'unknown error'}). Use "Open PDF Tab" to Save as PDF.`
      );
    }
  };

  const handleCopyCsv = async () => {
    try {
      await navigator.clipboard.writeText(csvContent.replace(/^\uFEFF/, ''));
      setCopiedCsv(true);
      setTimeout(() => setCopiedCsv(false), 2500);
    } catch {
      setNotice(
        bn
          ? 'ক্লিপবোর্ডে কপি করা যায়নি। নিচের CSV প্রিভিউ থেকে ম্যানুয়ালি কপি বা ডাউনলোড করুন।'
          : 'Could not copy to clipboard. Use Download CSV or copy manually below.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-300">
        {/* Header */}
        <div className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-teal-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold truncate">
              {bn
                ? 'AI HEALTH ASSISTANT — ডেটা এক্সপোর্ট (CSV ও PDF)'
                : 'AI HEALTH ASSISTANT — Export Data (CSV & PDF)'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{bn ? 'CSV ডাউনলোড' : 'Download CSV'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={downloadingPdf}
              className="px-2.5 py-1.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              {downloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {downloadingPdf
                  ? bn
                    ? 'PDF তৈরি হচ্ছে...'
                    : 'Generating PDF...'
                  : bn
                    ? 'PDF ডাউনলোড'
                    : 'Download PDF'}
              </span>
            </button>
            <a
              href="/print-report"
              target="_blank"
              rel="noopener noreferrer"
              onClick={handlePreparePdfPrintTab}
              onAuxClick={handlePreparePdfPrintTab}
              className="px-2.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{bn ? 'নতুন ট্যাবে PDF' : 'Open PDF Tab'}</span>
            </a>
            <button
              type="button"
              onClick={() => void handleCopyCsv()}
              className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              {copiedCsv ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedCsv ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি CSV' : 'Copy CSV'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg"
              aria-label="Close export modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Toolbar: View Switcher + Sample Toggle */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-slate-200/80 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('pdf')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
                viewMode === 'pdf'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{bn ? 'PDF রিপোর্ট প্রিভিউ' : 'PDF Report Preview'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('csv')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 ${
                viewMode === 'csv'
                  ? 'bg-white text-emerald-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{bn ? 'CSV ডেটা প্রিভিউ' : 'CSV Data Preview'}</span>
            </button>
          </div>

          {hasSampleRecords && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeSamples}
                onChange={(e) => setIncludeSamples(e.target.checked)}
                className="accent-teal-600 rounded"
              />
              <span>
                {bn ? 'নমুনা (Sample) রেকর্ড অন্তর্ভুক্ত করুন' : 'Include sample records'}
              </span>
            </label>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {notice && (
            <div className="p-2.5 bg-teal-50 border border-teal-200 rounded-xl text-[11px] text-teal-900 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span>{notice}</span>
                {generatedPdfUrl && (
                  <a
                    href={generatedPdfUrl}
                    download={`ai-health-assistant-data-${new Date().toISOString().slice(0, 10)}.pdf`}
                    className="underline font-bold text-teal-800 hover:text-teal-950"
                  >
                    {bn ? 'আবার PDF ডাউনলোড করুন' : 'Download PDF again'}
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-teal-700 hover:text-teal-950"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {viewMode === 'pdf' ? (
            <div className="space-y-4">
              {/* Branded System Title Banner */}
              <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-teal-900 to-slate-900 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold tracking-[0.18em] text-teal-300 uppercase">
                    AI HEALTH ASSISTANT
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold mt-0.5">
                    {bn
                      ? 'সকল স্বাস্থ্য ডেটা ও ক্লিনিক্যাল এক্সপোর্ট রিপোর্ট'
                      : 'Complete Health Data & Clinical Export Report'}
                  </h3>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Lorance soft work group &amp; Jobayer&apos;s Lab
                  </p>
                </div>
                <div className="text-right text-[11px] font-mono text-teal-100 bg-white/10 border border-white/15 rounded-xl px-3 py-2">
                  <div className="font-bold">{payload.reportMetadata.reportId}</div>
                  <div className="text-slate-300">
                    {new Date(payload.reportMetadata.exportedAt).toLocaleDateString(
                      bn ? 'bn-BD' : 'en-US'
                    )}
                  </div>
                </div>
              </div>

              {/* Executive Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-teal-50 border border-teal-200">
                  <div className="text-[10px] font-bold text-teal-700 uppercase">
                    {bn ? 'মাসিক চেকআপ' : 'Monthly Checkups'}
                  </div>
                  <div className="text-xl font-mono font-extrabold text-teal-950 mt-0.5">
                    {payload.executiveSummary.totalMonthlyCheckups}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                  <div className="text-[10px] font-bold text-sky-700 uppercase">
                    {bn ? 'ল্যাব বায়োমার্কার' : 'Lab Biomarkers'}
                  </div>
                  <div className="text-xl font-mono font-extrabold text-sky-950 mt-0.5">
                    {payload.executiveSummary.totalLabBiomarkers}
                    <span className="text-[10px] font-sans font-semibold text-amber-700 ml-1.5">
                      ({payload.executiveSummary.flaggedLabBiomarkers}{' '}
                      {bn ? 'ফ্ল্যাগড' : 'flagged'})
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                  <div className="text-[10px] font-bold text-indigo-700 uppercase">
                    {bn ? 'রোগ নির্ণয় ইতিহাস' : 'Diagnosis Records'}
                  </div>
                  <div className="text-xl font-mono font-extrabold text-indigo-950 mt-0.5">
                    {payload.executiveSummary.totalDiagnosisCheckups}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold text-emerald-700 uppercase">
                    {bn ? 'সর্বশেষ স্কোর' : 'Latest Score'}
                  </div>
                  <div className="text-xl font-mono font-extrabold text-emerald-950 mt-0.5">
                    {payload.executiveSummary.latestWellnessScore !== null
                      ? `${payload.executiveSummary.latestWellnessScore}/100`
                      : '-'}
                  </div>
                </div>
              </div>

              {/* Section: Patient Metadata */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                  <span>{bn ? 'রোগীর প্রোফাইল ও এক্সপোর্ট তথ্য' : 'Patient Profile & Metadata'}</span>
                </div>
                <div className="p-3.5 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400">
                      {bn ? 'রোগীর নাম' : 'Name'}
                    </span>
                    <div className="font-bold text-slate-900">
                      {payload.patientProfile.fullName}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400">
                      {bn ? 'বয়স / লিঙ্গ / গ্রুপ' : 'Age / Gender / Blood'}
                    </span>
                    <div className="font-semibold text-slate-800">
                      {payload.patientProfile.age}y · {payload.patientProfile.gender} ·{' '}
                      {payload.patientProfile.bloodGroup}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400">
                      {bn ? 'অবস্থান' : 'Location'}
                    </span>
                    <div className="font-semibold text-slate-800">
                      {payload.patientProfile.location || '-'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section: Monthly Vitals Summary */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <HeartPulse className="w-3.5 h-3.5 text-teal-600" />
                  <span>
                    {bn
                      ? `মাসিক ভাইটালস (${payload.monthlyVitalsTimeline.length})`
                      : `Monthly Vitals Timeline (${payload.monthlyVitalsTimeline.length})`}
                  </span>
                </div>
                {payload.monthlyVitalsTimeline.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500">
                    {bn
                      ? 'কোনো নিজস্ব মাসিক রেকর্ড এখনো যোগ করা হয়নি। উপরে "নমুনা রেকর্ড অন্তর্ভুক্ত করুন" টিক দিলে প্রিভিউ ডেটাও এক্সপোর্ট হবে।'
                      : 'No custom monthly records logged yet. Toggle "Include sample records" above to preview and export sample records.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-slate-100/70 text-slate-700">
                          <th className="p-2 border-b border-slate-200">{bn ? 'মাস' : 'Month'}</th>
                          <th className="p-2 border-b border-slate-200">{bn ? 'স্কোর' : 'Score'}</th>
                          <th className="p-2 border-b border-slate-200">{bn ? 'রক্তচাপ' : 'BP'}</th>
                          <th className="p-2 border-b border-slate-200">{bn ? 'সুগার' : 'Sugar'}</th>
                          <th className="p-2 border-b border-slate-200">{bn ? 'ওজন/BMI' : 'Weight/BMI'}</th>
                          <th className="p-2 border-b border-slate-200">HR/SpO2</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payload.monthlyVitalsTimeline.map((r) => (
                          <tr key={r.monthYear}>
                            <td className="p-2 font-mono font-bold">
                              {r.monthYear} {r.isSample ? '(Sample)' : ''}
                            </td>
                            <td className="p-2 font-mono font-bold">{r.healthScore}/100</td>
                            <td className="p-2 font-mono">{r.bloodPressureMmHg} mmHg</td>
                            <td className="p-2 font-mono">
                              {r.fastingSugarMmol} mmol/L ({r.fastingSugarMgDl} mg/dL)
                            </td>
                            <td className="p-2 font-mono">
                              {r.weightKg} kg ({r.bmi})
                            </td>
                            <td className="p-2 font-mono">
                              {r.heartRateBpm} / {r.spo2Percent}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Section: Diagnosis & Maternal Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <ClipboardList className="w-3.5 h-3.5 text-indigo-600" />
                    <span>
                      {bn
                        ? `রোগ নির্ণয় ইতিহাস (${payload.diagnosisHistory.length})`
                        : `Diagnosis Checkups (${payload.diagnosisHistory.length})`}
                    </span>
                  </div>
                  {payload.diagnosisHistory.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      {bn ? 'কোনো রেকর্ড নেই।' : 'No checkups logged yet.'}
                    </p>
                  ) : (
                    <ul className="space-y-1 text-[11px] text-slate-700">
                      {payload.diagnosisHistory.slice(0, 5).map((d) => (
                        <li key={d.id} className="truncate">
                          <span className="font-mono text-slate-500">{d.date}:</span>{' '}
                          <strong>{d.title}</strong> ({d.triageTier})
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Baby className="w-3.5 h-3.5 text-pink-600" />
                    <span>{bn ? 'মাতৃস্বাস্থ্য সারাংশ' : 'Maternal Summary'}</span>
                  </div>
                  <div className="text-[11px] text-slate-700 space-y-0.5 font-mono">
                    <div>LMP: {payload.maternalHealthSummary.lmpDate || '-'}</div>
                    <div>ANC Visits: {payload.maternalHealthSummary.ancCheckupsCompleted}</div>
                    <div>Kick Sessions: {payload.maternalHealthSummary.totalKickSessionsLogged}</div>
                    <div>Bag Checked: {payload.maternalHealthSummary.hospitalBagItemsChecked}</div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-[11px] text-slate-600 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                {bn
                  ? 'এই CSV ফাইলটি UTF-8 BOM ফরম্যাটে প্রস্তুত, তাই Microsoft Excel ও Google Sheets-এ বাংলা লেখা ও AI HEALTH ASSISTANT শিরোনাম সঠিকভাবে দেখা যাবে।'
                  : 'This CSV uses UTF-8 BOM encoding so Microsoft Excel and Google Sheets render the AI HEALTH ASSISTANT title and Bengali Unicode cleanly.'}
              </div>
              <pre className="bg-slate-950 text-emerald-100 p-4 rounded-xl text-[11px] font-mono overflow-x-auto leading-relaxed max-h-[55vh] border border-slate-800 whitespace-pre">
                {csvContent.replace(/^\uFEFF/, '')}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
