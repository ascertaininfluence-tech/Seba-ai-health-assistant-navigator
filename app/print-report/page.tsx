'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Printer,
  Download,
  ArrowLeft,
  FileText,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Baby,
  HeartPulse,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import {
  buildDoctorReportHtml,
  classifyBpStatus,
  classifySugarStatus,
  classifyBmiLabel,
  loadPendingPrintReport,
  type PrintableReportPayload,
} from '../../lib/reportGenerator';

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

export default function PrintReportPage() {
  const [payload, setPayload] = useState<PrintableReportPayload | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const data = loadPendingPrintReport();
    setPayload(data);
    setLoaded(true);
    if (data) {
      document.title = `AI HEALTH ASSISTANT — ${data.reportId}`;
    }
  }, []);

  const sortedRecords = useMemo(
    () =>
      payload ? [...payload.records].sort((a, b) => a.monthYear.localeCompare(b.monthYear)) : [],
    [payload]
  );

  const labRows = useMemo(
    () =>
      sortedRecords.flatMap((r) =>
        (r.biomarkers || []).map((b) => ({ monthYear: r.monthYear, ...b }))
      ),
    [sortedRecords]
  );

  const latestRecord = sortedRecords.length > 0 ? sortedRecords[sortedRecords.length - 1] : null;
  const previousRecord = sortedRecords.length > 1 ? sortedRecords[sortedRecords.length - 2] : null;
  const hasSampleData = sortedRecords.some((r) => Boolean(r.isSample));

  const bn = payload ? payload.language === 'bn' : true;

  const handleDownloadPdf = async () => {
    if (!payload || downloadingPdf) return;
    setDownloadingPdf(true);
    setNotice(null);
    try {
      const [{ downloadHtmlReportAsPdf }] = await Promise.all([
        import('../../lib/pdfExport'),
      ]);
      const html = buildDoctorReportHtml({
        reportId: payload.reportId,
        language: payload.language,
        isCloudSynced: payload.isCloudSynced,
        userProfile: payload.userProfile,
        age: payload.age,
        gender: payload.gender,
        location: payload.location,
        records: sortedRecords,
        diagnosisRows: payload.diagnosisRows,
        pregnancyLog: payload.pregnancyLog,
      });
      const filename = `ai-health-assistant-clinical-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      const result = await downloadHtmlReportAsPdf(html, filename);
      if (result.ok) {
        setNotice(
          bn
            ? `PDF ফাইল (${result.filename}) তৈরি ও ডাউনলোড শুরু হয়েছে।`
            : `PDF file (${result.filename}) generated and download started.`
        );
      } else {
        setNotice(
          bn
            ? `PDF ডাউনলোড সম্পন্ন হয়নি (${result.error || 'অজানা ত্রুটি'})। "প্রিন্ট করুন" বাটনে ক্লিক করে Save as PDF নির্বাচন করুন।`
            : `PDF download failed (${result.error || 'unknown error'}). Use Print and choose Save as PDF.`
        );
      }
    } catch {
      setNotice(
        bn
          ? 'PDF তৈরি করা যায়নি। "প্রিন্ট করুন" বাটনে ক্লিক করে Save as PDF ব্যবহার করুন।'
          : 'Could not generate PDF. Click Print and choose Save as PDF.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    setNotice(null);
    try {
      window.print();
    } catch {
      setNotice(
        bn
          ? 'ব্রাউজার প্রিন্ট চালু করা যায়নি। অনুগ্রহ করে সরাসরি "PDF ডাউনলোড" বাটন ব্যবহার করুন।'
          : 'Browser print could not open. Please use "Download PDF" instead.'
      );
    }
  };

  if (!loaded) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="flex items-center gap-2 text-slate-600 text-sm font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
          <span>রিপোর্ট লোড হচ্ছে... / Loading report...</span>
        </div>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            কোনো প্রিন্টযোগ্য রিপোর্ট পাওয়া যায়নি
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            অনুগ্রহ করে মূল অ্যাপের ক্লিনিক্যাল রিপোর্ট অথবা এক্সপোর্ট মোডাল থেকে &ldquo;নতুন ট্যাবে প্রিন্ট&rdquo; বাটনে ক্লিক করে এই পেজটি খুলুন।
            <br />
            <span className="text-slate-500 mt-1 block">
              Please open this page using &ldquo;Open Tab&rdquo; from the Clinical Report or Export modal in the main app.
            </span>
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>মূল অ্যাপে ফিরুন / Back to App</span>
          </Link>
        </div>
      </div>
    );
  }

  const { reportId, isCloudSynced, userProfile, age, gender, location, diagnosisRows, pregnancyLog } =
    payload;

  const hasMaternalActivity =
    (pregnancyLog.kickHistory && pregnancyLog.kickHistory.length > 0) ||
    (pregnancyLog.ancChecked && pregnancyLog.ancChecked.length > 0) ||
    pregnancyLog.kickCount > 0 ||
    Boolean(userProfile.pregnancyLmpDate);

  const generatedDateLabel = (() => {
    try {
      return new Date(payload.generatedAt).toLocaleDateString(bn ? 'bn-BD' : 'en-GB', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return payload.generatedAt.slice(0, 10);
    }
  })();

  const scoreDelta =
    latestRecord && previousRecord ? latestRecord.healthScore - previousRecord.healthScore : null;

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      {/* Top Toolbar (Hidden when printing) */}
      <div className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-700 print:hidden">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-teal-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold truncate">
                {bn ? 'প্রিন্টযোগ্য ক্লিনিক্যাল রিপোর্ট' : 'Printable Clinical Report'}
              </div>
              <div className="text-[10px] text-slate-300 font-mono truncate">
                {reportId} ·{' '}
                {bn
                  ? 'প্রিন্ট ডায়ালগে Destination হিসেবে "Save as PDF" বেছে নিতে পারবেন'
                  : 'Select "Save as PDF" as destination in the print dialog'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{bn ? 'প্রিন্ট করুন' : 'Print'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={downloadingPdf}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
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
            <Link
              href="/"
              className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{bn ? 'অ্যাপে ফিরুন' : 'Back'}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Inline Status Notice */}
      {notice && (
        <div className="max-w-4xl mx-auto px-4 pt-3 print:hidden">
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 font-medium">
            {notice}
          </div>
        </div>
      )}

      {/* A4 Document Sheet */}
      <main className="max-w-4xl mx-auto px-2 sm:px-4 py-4 sm:py-6 print:max-w-none print:p-0">
        <article className="bg-white rounded-xl border border-slate-300 shadow-md overflow-hidden print:rounded-none print:border-0 print:shadow-none">
          {/* Document Header */}
          <header className="bg-gradient-to-br from-slate-900 via-teal-950 to-teal-900 text-white px-5 py-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-teal-200">
                AI HEALTH ASSISTANT · CLINICAL RECORD
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight mt-1">
                {bn
                  ? 'ডাক্তারের জন্য ক্লিনিক্যাল স্বাস্থ্য রিপোর্ট'
                  : 'Clinical Longitudinal Health Summary Report'}
              </h1>
              <p className="text-[11px] text-slate-200 mt-1">
                {bn
                  ? 'রোগীর ভাইটালস ট্রেন্ড, ল্যাব বায়োমার্কার ও রোগ নির্ণয় ইতিহাস — চিকিৎসকের পর্যালোচনার জন্য'
                  : 'Longitudinal vitals, LOINC lab biomarkers & diagnostic checkup history for physician review'}
              </p>
            </div>
            <div className="text-[11px] font-mono text-slate-100 sm:text-right leading-relaxed shrink-0">
              <div>
                <span className="text-teal-200">ID:</span> {reportId}
              </div>
              <div>
                <span className="text-teal-200">{bn ? 'তারিখ:' : 'Date:'}</span>{' '}
                {generatedDateLabel}
              </div>
              <div>
                <span className="text-teal-200">{bn ? 'মোড:' : 'Mode:'}</span>{' '}
                {isCloudSynced ? 'Cloud Synced' : 'Local / Guest'}
              </div>
            </div>
          </header>

          {/* Sample Notice */}
          {hasSampleData && (
            <div className="bg-amber-50 border-b border-amber-200 px-5 py-2.5 flex items-center gap-2 text-[11px] text-amber-900 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>
                {bn
                  ? 'এই রিপোর্টে নমুনা (Sample Demo) রেকর্ড অন্তর্ভুক্ত রয়েছে। ডাক্তারকে দেখানোর আগে নিজের আসল ডেটা যোগ করে নিন।'
                  : 'This report includes Sample/Demo records. Add your real monthly checkups before physician review.'}
              </span>
            </div>
          )}

          <div className="p-5 space-y-5 text-slate-800">
            {/* Section 1: Patient Demographics */}
            <section>
              <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5 mb-2.5">
                <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-800 text-[11px] font-bold flex items-center justify-center">
                  1
                </span>
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                  {bn ? 'রোগীর পরিচয় ও প্রোফাইল' : 'Patient Demographics & Medical Profile'}
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  [bn ? 'রোগীর নাম' : 'Full Name', userProfile.fullName || (bn ? 'অতিথি ব্যবহারকারী' : 'Guest Profile')],
                  [bn ? 'বয়স ও লিঙ্গ' : 'Age & Gender', `${age}y · ${gender}`],
                  [bn ? 'রক্তের গ্রুপ' : 'Blood Group', userProfile.bloodGroup || '-'],
                  [bn ? 'অবস্থান' : 'Location', location || '-'],
                  [bn ? 'পূর্ববর্তী রোগ' : 'Pre-existing Conditions', userProfile.preExistingConditions || (bn ? 'উল্লেখ নেই' : 'None noted')],
                  [bn ? 'জরুরি যোগাযোগ' : 'Emergency Contact', userProfile.emergencyContact || '-'],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {label}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 mt-0.5 break-words">
                      {val}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 2: KPI Strip */}
            {latestRecord && (
              <section>
                <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5 mb-2.5">
                  <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-800 text-[11px] font-bold flex items-center justify-center">
                    2
                  </span>
                  <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                    {bn
                      ? `সর্বশেষ ভাইটালস ও সূচক (${latestRecord.monthYear})`
                      : `Latest Clinical KPIs (${latestRecord.monthYear})`}
                  </h2>
                </div>
                {(() => {
                  const bp = classifyBpStatus(latestRecord.systolic, latestRecord.diastolic, payload.language);
                  const sugar = classifySugarStatus(latestRecord.fastingSugarMmol, payload.language);
                  const bmi = classifyBmiLabel(latestRecord.bmi, payload.language);
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-teal-800">
                          {bn ? 'ওয়েলনেস স্কোর' : 'Wellness Score'}
                        </div>
                        <div className="text-lg font-extrabold text-teal-900 mt-0.5">
                          {latestRecord.healthScore}
                          <span className="text-xs font-semibold text-teal-700">/100</span>
                        </div>
                        <div className="text-[10px] font-semibold text-teal-700 mt-0.5">
                          {scoreDelta !== null
                            ? `${scoreDelta >= 0 ? '+' : ''}${scoreDelta} vs prev`
                            : latestRecord.trendDirection || 'BASELINE'}
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-500">
                          {bn ? 'রক্তচাপ (BP)' : 'Blood Pressure'}
                        </div>
                        <div className="text-base font-extrabold text-slate-900 mt-0.5">
                          {latestRecord.systolic}/{latestRecord.diastolic}
                        </div>
                        <span className={`inline-block mt-1 px-1.5 py-0.5 text-[10px] font-bold rounded border ${badgeToneClass(bp.tone)}`}>
                          {bp.label}
                        </span>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-500">
                          {bn ? 'ফাস্টিং সুগার' : 'Fasting Sugar'}
                        </div>
                        <div className="text-base font-extrabold text-slate-900 mt-0.5">
                          {latestRecord.fastingSugarMmol} <span className="text-[10px] font-semibold text-slate-500">mmol/L</span>
                        </div>
                        <span className={`inline-block mt-1 px-1.5 py-0.5 text-[10px] font-bold rounded border ${badgeToneClass(sugar.tone)}`}>
                          {sugar.label}
                        </span>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-500">
                          {bn ? 'ওজন ও BMI' : 'Weight & BMI'}
                        </div>
                        <div className="text-base font-extrabold text-slate-900 mt-0.5">
                          {latestRecord.weightKg}kg
                        </div>
                        <span className={`inline-block mt-1 px-1.5 py-0.5 text-[10px] font-bold rounded border ${badgeToneClass(bmi.tone)}`}>
                          BMI {latestRecord.bmi} · {bmi.label}
                        </span>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-white p-2.5 col-span-2 sm:col-span-1">
                        <div className="text-[10px] font-bold uppercase text-slate-500">
                          HR / SpO2
                        </div>
                        <div className="text-base font-extrabold text-slate-900 mt-0.5">
                          {latestRecord.heartRate} <span className="text-[10px] font-semibold text-slate-500">bpm</span>
                        </div>
                        <div className="text-[11px] font-semibold text-slate-600 mt-1 flex items-center gap-1">
                          <HeartPulse className="w-3 h-3 text-rose-500" />
                          <span>SpO2 {latestRecord.spo2}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </section>
            )}

            {/* Section 3: Latest AI Clinical Assessment */}
            {latestRecord &&
              (latestRecord.aiSummary ||
                (latestRecord.aiWarnings && latestRecord.aiWarnings.length > 0) ||
                (latestRecord.aiActions && latestRecord.aiActions.length > 0)) && (
                <section>
                  <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5 mb-2.5">
                    <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-800 text-[11px] font-bold flex items-center justify-center">
                      3
                    </span>
                    <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                      {bn
                        ? 'সর্বশেষ এআই ক্লিনিক্যাল মূল্যায়ন'
                        : 'Latest AI Clinical Assessment'}
                    </h2>
                  </div>
                  <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 space-y-2.5">
                    {latestRecord.aiSummary && (
                      <p className="text-xs text-slate-800 leading-relaxed font-medium">
                        {latestRecord.aiSummary}
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                      {latestRecord.aiHighlights && latestRecord.aiHighlights.length > 0 && (
                        <div>
                          <div className="font-bold text-emerald-800 flex items-center gap-1 mb-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{bn ? 'ইতিবাচক অগ্রগতি' : 'Positive Highlights'}</span>
                          </div>
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                            {latestRecord.aiHighlights.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {latestRecord.aiWarnings && latestRecord.aiWarnings.length > 0 && (
                        <div>
                          <div className="font-bold text-rose-800 flex items-center gap-1 mb-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>{bn ? 'সতর্কতা' : 'Clinical Warnings'}</span>
                          </div>
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                            {latestRecord.aiWarnings.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                    {latestRecord.aiActions && latestRecord.aiActions.length > 0 && (
                      <div className="border-t border-teal-200/80 pt-2 text-[11px]">
                        <div className="font-bold text-teal-900 mb-1">
                          {bn ? 'পরবর্তী করণীয়' : 'Recommended Next Actions'}
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                          {latestRecord.aiActions.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </section>
              )}

            {/* Section 4: Monthly Vitals Timeline */}
            <section>
              <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5 mb-2.5">
                <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-800 text-[11px] font-bold flex items-center justify-center">
                  4
                </span>
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                  {bn ? 'মাসিক ভাইটালস টাইমলাইন' : 'Monthly Vitals Longitudinal Timeline'}
                </h2>
              </div>
              {sortedRecords.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2">
                  {bn ? 'কোনো মাসিক রেকর্ড পাওয়া যায়নি।' : 'No monthly vitals records available.'}
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 text-left border-b border-slate-200">
                        <th className="py-2 px-2.5 font-bold">{bn ? 'মাস' : 'Month'}</th>
                        <th className="py-2 px-2.5 font-bold">{bn ? 'স্কোর' : 'Score'}</th>
                        <th className="py-2 px-2.5 font-bold">BP (mmHg)</th>
                        <th className="py-2 px-2.5 font-bold">{bn ? 'সুগার' : 'Sugar'}</th>
                        <th className="py-2 px-2.5 font-bold">{bn ? 'ওজন / BMI' : 'Wt / BMI'}</th>
                        <th className="py-2 px-2.5 font-bold">HR / SpO2</th>
                        <th className="py-2 px-2.5 font-bold">{bn ? 'ধারা' : 'Trend'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortedRecords.map((r) => (
                        <tr key={r.id} className="even:bg-slate-50/40">
                          <td className="py-2 px-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {r.monthYear}
                            {r.isSample && (
                              <span className="ml-1 text-[9px] font-sans font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1 rounded">
                                Demo
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 font-bold text-teal-800">{r.healthScore}/100</td>
                          <td className="py-2 px-2.5 font-mono">
                            {r.systolic}/{r.diastolic}
                          </td>
                          <td className="py-2 px-2.5 font-mono">{r.fastingSugarMmol} mmol/L</td>
                          <td className="py-2 px-2.5">
                            {r.weightKg}kg ({r.bmi})
                          </td>
                          <td className="py-2 px-2.5 font-mono">
                            {r.heartRate} / {r.spo2}%
                          </td>
                          <td className="py-2 px-2.5 text-[10px] font-bold text-slate-600">
                            {r.trendDirection || 'STABLE'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Section 5: Lab Biomarkers */}
            <section>
              <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5 mb-2.5">
                <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-800 text-[11px] font-bold flex items-center justify-center">
                  5
                </span>
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                  {bn ? 'ল্যাব বায়োমার্কার (LOINC কোডসহ)' : 'Laboratory Biomarkers (LOINC)'}
                </h2>
              </div>
              {labRows.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2">
                  {bn ? 'কোনো ল্যাব বায়োমার্কার সংযুক্ত নেই।' : 'No laboratory biomarkers recorded.'}
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 text-left border-b border-slate-200">
                        <th className="py-2 px-2.5 font-bold">{bn ? 'মাস' : 'Month'}</th>
                        <th className="py-2 px-2.5 font-bold">{bn ? 'পরীক্ষা' : 'Biomarker'}</th>
                        <th className="py-2 px-2.5 font-bold">LOINC</th>
                        <th className="py-2 px-2.5 font-bold">{bn ? 'মান' : 'Value'}</th>
                        <th className="py-2 px-2.5 font-bold">{bn ? 'রেফারেন্স' : 'Reference'}</th>
                        <th className="py-2 px-2.5 font-bold">{bn ? 'অবস্থা' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {labRows.map((b, idx) => {
                        const statusUpper = (b.status || 'NORMAL').toUpperCase();
                        const statusTone: 'emerald' | 'amber' | 'rose' | 'sky' =
                          statusUpper === 'HIGH'
                            ? 'rose'
                            : statusUpper === 'BORDERLINE'
                              ? 'amber'
                              : statusUpper === 'LOW'
                                ? 'sky'
                                : 'emerald';
                        return (
                          <tr key={`${b.monthYear}-${b.name}-${idx}`} className="even:bg-slate-50/40">
                            <td className="py-1.5 px-2.5 font-mono whitespace-nowrap">{b.monthYear}</td>
                            <td className="py-1.5 px-2.5 font-semibold text-slate-900">{b.name}</td>
                            <td className="py-1.5 px-2.5 font-mono text-slate-500">{b.loinc_code || '-'}</td>
                            <td className="py-1.5 px-2.5 font-mono font-semibold">
                              {b.value} {b.unit || ''}
                            </td>
                            <td className="py-1.5 px-2.5 text-slate-600">{b.reference_range || '-'}</td>
                            <td className="py-1.5 px-2.5">
                              <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeToneClass(statusTone)}`}>
                                {statusUpper}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Section 6: Diagnosis History */}
            <section>
              <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5 mb-2.5">
                <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-800 text-[11px] font-bold flex items-center justify-center">
                  6
                </span>
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <ClipboardList className="w-3.5 h-3.5 text-teal-700" />
                  <span>{bn ? 'রোগ নির্ণয় ও চেকআপ ইতিহাস' : 'Diagnostic Checkup History'}</span>
                </h2>
              </div>
              {diagnosisRows.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2">
                  {bn ? 'কোনো ডায়াগনোসিস চেকআপ সংরক্ষিত নেই।' : 'No diagnostic checkups saved yet.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {diagnosisRows.map((d) => {
                    const tier = (d.triageTier || 'ROUTINE').toUpperCase();
                    const tierTone: 'emerald' | 'amber' | 'rose' | 'sky' =
                      tier.includes('EMERG')
                        ? 'rose'
                        : tier.includes('URGENT')
                          ? 'amber'
                          : 'sky';
                    return (
                      <div
                        key={d.id}
                        className="rounded-lg border border-slate-200 p-3 bg-white break-inside-avoid"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-slate-900">{d.title}</div>
                            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                              {d.date} · {bn ? 'বিশেষজ্ঞ:' : 'Specialist:'} {d.specialist}
                            </div>
                          </div>
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badgeToneClass(tierTone)}`}>
                            {tier} · {d.score}/100
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-700 mt-1.5">
                          <strong>{bn ? 'উপসর্গ:' : 'Symptoms:'}</strong> {d.symptomsSummary}
                        </p>
                        {d.clinicalSummary && (
                          <p className="text-[11px] text-slate-600 mt-1">{d.clinicalSummary}</p>
                        )}
                        {(d.icd11Codes.length > 0 || d.recommendedTests.length > 0) && (
                          <div className="flex flex-wrap gap-3 mt-1.5 pt-1.5 border-t border-slate-100 text-[10px] text-slate-600">
                            {d.icd11Codes.length > 0 && (
                              <span>
                                <strong>ICD-11:</strong> {d.icd11Codes.join(', ')}
                              </span>
                            )}
                            {d.recommendedTests.length > 0 && (
                              <span>
                                <strong>{bn ? 'প্রস্তাবিত পরীক্ষা:' : 'Recommended Tests:'}</strong>{' '}
                                {d.recommendedTests.join(', ')}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 7: Maternal Health Summary */}
            {hasMaternalActivity && (
              <section className="break-inside-avoid">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-1.5 mb-2.5">
                  <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-800 text-[11px] font-bold flex items-center justify-center">
                    7
                  </span>
                  <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    <Baby className="w-3.5 h-3.5 text-rose-600" />
                    <span>{bn ? 'মাতৃস্বাস্থ্য সারসংক্ষেপ' : 'Maternal Health Summary'}</span>
                  </h2>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-rose-700">LMP</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5">
                      {pregnancyLog.lmpDate || userProfile.pregnancyLmpDate || '-'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      {bn ? 'চলমান কিক' : 'Active Kicks'}
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5">{pregnancyLog.kickCount}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      {bn ? 'মোট সেশন' : 'Kick Sessions'}
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {pregnancyLog.kickHistory?.length || 0}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      {bn ? 'ANC চেকআপ' : 'ANC Completed'}
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {pregnancyLog.ancChecked?.length || 0}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Footer Disclaimer & Signature */}
            <footer className="border-t border-slate-200 pt-4 mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4 break-inside-avoid">
              <div className="text-[10px] text-slate-500 leading-relaxed max-w-xl space-y-1">
                <div className="flex items-center gap-1 font-bold text-slate-700">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                  <span>{bn ? 'চিকিৎসা বিষয়ক সতর্কতা (BMDC Notice)' : 'Clinical Disclaimer (BMDC Notice)'}</span>
                </div>
                <p>
                  {bn
                    ? 'এই রিপোর্টটি AI HEALTH ASSISTANT দ্বারা প্রস্তুতকৃত একটি সহায়ক স্বাস্থ্য সারাংশ মাত্র; এটি কোনো নিবন্ধিত চিকিৎসকের প্রেসক্রিপশন বা চূড়ান্ত রোগ নির্ণয় নয়। ওষুধ বা চিকিৎসার সিদ্ধান্তের আগে অবশ্যই BMDC নিবন্ধিত চিকিৎসকের পরামর্শ নিন।'
                    : 'This document is an assistive longitudinal summary generated by AI HEALTH ASSISTANT and is not a medical prescription or final diagnosis. Always consult a BMDC-registered physician before changing treatment or medication.'}
                </p>
                <p className="font-semibold text-slate-600">
                  Jointly developed by Lorance soft work group &amp; Jobayer&apos;s Lab
                </p>
              </div>
              <div className="text-center shrink-0 min-w-[180px]">
                <div className="border-b border-slate-400 h-9" />
                <div className="text-[10px] font-bold text-slate-700 mt-1">
                  {bn ? 'চিকিৎসকের স্বাক্ষর ও সিল' : 'Physician Signature & Seal'}
                </div>
              </div>
            </footer>
          </div>
        </article>
      </main>
    </div>
  );
}
