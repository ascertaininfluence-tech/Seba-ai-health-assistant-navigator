import type { UserProfileData, CloudDiagnosisRecord } from './firebase';
import type { MonthlyVitalEntry, MaternalStorageState, SymptomCheckupRecord } from './healthTypes';

export interface UnifiedDiagnosisRow {
  id: string;
  date: string;
  title: string;
  triageTier: string;
  score: number;
  symptomsSummary: string;
  clinicalSummary: string;
  specialist: string;
  icd11Codes: string[];
  recommendedTests: string[];
}

export interface StructuredExportPayload {
  reportMetadata: {
    application: string;
    reportTitle: string;
    reportId: string;
    schemaVersion: string;
    exportedAt: string;
    accountMode: 'firebase_cloud_synced' | 'guest_local_demo';
    uid: string;
    includesSampleRecords: boolean;
  };
  executiveSummary: {
    totalMonthlyCheckups: number;
    totalLabBiomarkers: number;
    flaggedLabBiomarkers: number;
    totalDiagnosisCheckups: number;
    latestMonth: string | null;
    latestWellnessScore: number | null;
    latestBloodPressure: string | null;
    latestFastingSugarMmol: number | null;
    latestWeightKg: number | null;
    latestBmi: number | null;
    latestHeartRateBpm: number | null;
    latestSpo2Percent: number | null;
    latestTrend: string | null;
  };
  patientProfile: {
    fullName: string;
    age: number;
    gender: string;
    bloodGroup: string;
    location: string;
    preExistingConditions: string;
    emergencyContact: string;
    pregnancyLmpDate: string;
  };
  monthlyVitalsTimeline: Array<{
    monthYear: string;
    isSample: boolean;
    healthScore: number;
    trendDirection: string;
    bloodPressureMmHg: string;
    systolic: number;
    diastolic: number;
    fastingSugarMmol: number;
    fastingSugarMgDl: number;
    weightKg: number;
    heightCm: number;
    bmi: number;
    heartRateBpm: number;
    spo2Percent: number;
    aiSummary: string;
    aiHighlights: string[];
    aiWarnings: string[];
    aiActions: string[];
  }>;
  labBiomarkers: Array<{
    monthYear: string;
    name: string;
    loincCode: string;
    value: string;
    unit: string;
    referenceRange: string;
    status: string;
  }>;
  diagnosisHistory: UnifiedDiagnosisRow[];
  maternalHealthSummary: {
    lmpDate: string;
    kickCountCurrentSession: number;
    totalKickSessionsLogged: number;
    ancCheckupsCompleted: number;
    hospitalBagItemsChecked: number;
    recentKickSessions: MaternalStorageState['kickHistory'];
  };
}

export function generateReportId(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `AHA-${datePart}-${randPart}`;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function unifyDiagnosisRows(
  diagnosisHistory: CloudDiagnosisRecord[],
  symptomCheckups: SymptomCheckupRecord[]
): UnifiedDiagnosisRow[] {
  if (diagnosisHistory.length > 0) {
    return diagnosisHistory.slice(0, 20).map((d) => ({
      id: d.id,
      date: d.createdAtLabel || '-',
      title: d.title || '-',
      triageTier: d.triageTier || 'ROUTINE',
      score: typeof d.score === 'number' ? d.score : 0,
      symptomsSummary: d.symptomsSummary || '-',
      clinicalSummary: d.clinicalSummary || '',
      specialist: d.recommendedSpecialist || '-',
      icd11Codes: Array.isArray(d.icd11Codes) ? d.icd11Codes : [],
      recommendedTests: Array.isArray(d.recommendedTests) ? d.recommendedTests : [],
    }));
  }

  return symptomCheckups.slice(0, 20).map((s, idx) => ({
    id: `local_sc_${idx}`,
    date: s.date || '-',
    title: s.summary || `Checkup #${idx + 1}`,
    triageTier: s.triage || 'ROUTINE',
    score: typeof s.score === 'number' ? s.score : 0,
    symptomsSummary: s.summary || '-',
    clinicalSummary: '',
    specialist: '-',
    icd11Codes: [],
    recommendedTests: [],
  }));
}

export function classifyBpStatus(
  sys: number,
  dia: number,
  language: 'bn' | 'en'
): { label: string; tone: 'emerald' | 'amber' | 'rose' | 'sky' } {
  if (sys >= 140 || dia >= 90) {
    return { label: language === 'bn' ? 'উচ্চ (High)' : 'High', tone: 'rose' };
  }
  if (sys >= 130 || dia >= 80) {
    return { label: language === 'bn' ? 'বর্ডারলাইন' : 'Elevated', tone: 'amber' };
  }
  if (sys < 90 || dia < 60) {
    return { label: language === 'bn' ? 'কম (Low)' : 'Low', tone: 'sky' };
  }
  return { label: language === 'bn' ? 'স্বাভাবিক' : 'Normal', tone: 'emerald' };
}

export function classifySugarStatus(
  mmol: number,
  language: 'bn' | 'en'
): { label: string; tone: 'emerald' | 'amber' | 'rose' | 'sky' } {
  if (mmol >= 7.0) {
    return { label: language === 'bn' ? 'উচ্চ (Diabetes)' : 'High', tone: 'rose' };
  }
  if (mmol >= 5.6) {
    return { label: language === 'bn' ? 'প্রি-ডায়াবেটিক' : 'Borderline', tone: 'amber' };
  }
  if (mmol > 0 && mmol < 3.9) {
    return { label: language === 'bn' ? 'কম (Low)' : 'Low', tone: 'sky' };
  }
  return { label: language === 'bn' ? 'স্বাভাবিক' : 'Normal', tone: 'emerald' };
}

export function classifyBmiLabel(
  bmi: number,
  language: 'bn' | 'en'
): { label: string; tone: 'emerald' | 'amber' | 'rose' | 'sky' } {
  if (bmi >= 30) {
    return { label: language === 'bn' ? 'স্থূলতা (Obese)' : 'Obese', tone: 'rose' };
  }
  if (bmi >= 25) {
    return { label: language === 'bn' ? 'অতিরিক্ত ওজন' : 'Overweight', tone: 'amber' };
  }
  if (bmi > 0 && bmi < 18.5) {
    return { label: language === 'bn' ? 'কম ওজন' : 'Underweight', tone: 'sky' };
  }
  return { label: language === 'bn' ? 'স্বাভাবিক' : 'Normal', tone: 'emerald' };
}

export function buildStructuredExportPayload(params: {
  reportId?: string;
  isCloudSynced: boolean;
  uid: string | null;
  userProfile: UserProfileData;
  age: number;
  gender: string;
  location: string;
  records: MonthlyVitalEntry[];
  diagnosisRows: UnifiedDiagnosisRow[];
  pregnancyLog: MaternalStorageState;
  includeSampleRecords: boolean;
}): StructuredExportPayload {
  const {
    reportId = generateReportId(),
    isCloudSynced,
    uid,
    userProfile,
    age,
    gender,
    location,
    records,
    diagnosisRows,
    pregnancyLog,
    includeSampleRecords,
  } = params;

  const sorted = [...records].sort((a, b) => a.monthYear.localeCompare(b.monthYear));
  const filteredRecords = includeSampleRecords
    ? sorted
    : sorted.filter((r) => !r.isSample);
  const effectiveRecords = filteredRecords;

  const latest =
    effectiveRecords.length > 0 ? effectiveRecords[effectiveRecords.length - 1] : null;

  const labBiomarkers = effectiveRecords.flatMap((r) =>
    (r.biomarkers || []).map((b) => ({
      monthYear: r.monthYear,
      name: b.name,
      loincCode: b.loinc_code || '-',
      value: b.value,
      unit: b.unit || '',
      referenceRange: b.reference_range || '-',
      status: (b.status || 'NORMAL').toUpperCase(),
    }))
  );

  const flaggedLabBiomarkers = labBiomarkers.filter(
    (b) => b.status === 'HIGH' || b.status === 'LOW' || b.status === 'BORDERLINE'
  ).length;

  return {
    reportMetadata: {
      application: 'AI HEALTH ASSISTANT',
      reportTitle: 'Structured Personal Health & Clinical Timeline Export',
      reportId,
      schemaVersion: '2.0',
      exportedAt: new Date().toISOString(),
      accountMode: isCloudSynced ? 'firebase_cloud_synced' : 'guest_local_demo',
      uid: isCloudSynced && uid ? uid : 'guest',
      includesSampleRecords: effectiveRecords.some((r) => Boolean(r.isSample)),
    },
    executiveSummary: {
      totalMonthlyCheckups: effectiveRecords.length,
      totalLabBiomarkers: labBiomarkers.length,
      flaggedLabBiomarkers,
      totalDiagnosisCheckups: diagnosisRows.length,
      latestMonth: latest ? latest.monthYear : null,
      latestWellnessScore: latest ? latest.healthScore : null,
      latestBloodPressure: latest ? `${latest.systolic}/${latest.diastolic} mmHg` : null,
      latestFastingSugarMmol: latest ? latest.fastingSugarMmol : null,
      latestWeightKg: latest ? latest.weightKg : null,
      latestBmi: latest ? latest.bmi : null,
      latestHeartRateBpm: latest ? latest.heartRate : null,
      latestSpo2Percent: latest ? latest.spo2 : null,
      latestTrend: latest?.trendDirection || null,
    },
    patientProfile: {
      fullName: userProfile.fullName || 'Guest Profile',
      age,
      gender,
      bloodGroup: userProfile.bloodGroup || 'Not recorded',
      location,
      preExistingConditions: userProfile.preExistingConditions || 'None recorded',
      emergencyContact: userProfile.emergencyContact || 'Not recorded',
      pregnancyLmpDate: pregnancyLog.lmpDate || userProfile.pregnancyLmpDate || '',
    },
    monthlyVitalsTimeline: effectiveRecords.map((r) => ({
      monthYear: r.monthYear,
      isSample: Boolean(r.isSample),
      healthScore: r.healthScore,
      trendDirection: r.trendDirection || 'STABLE',
      bloodPressureMmHg: `${r.systolic}/${r.diastolic}`,
      systolic: r.systolic,
      diastolic: r.diastolic,
      fastingSugarMmol: r.fastingSugarMmol,
      fastingSugarMgDl: Math.round(r.fastingSugarMmol * 18.0182),
      weightKg: r.weightKg,
      heightCm: r.heightCm,
      bmi: r.bmi,
      heartRateBpm: r.heartRate,
      spo2Percent: r.spo2,
      aiSummary: r.aiSummary || '',
      aiHighlights: r.aiHighlights || [],
      aiWarnings: r.aiWarnings || [],
      aiActions: r.aiActions || [],
    })),
    labBiomarkers,
    diagnosisHistory: diagnosisRows,
    maternalHealthSummary: {
      lmpDate: pregnancyLog.lmpDate || '',
      kickCountCurrentSession: pregnancyLog.kickCount || 0,
      totalKickSessionsLogged: pregnancyLog.kickHistory?.length || 0,
      ancCheckupsCompleted: pregnancyLog.ancChecked?.length || 0,
      hospitalBagItemsChecked: pregnancyLog.bagChecked?.length || 0,
      recentKickSessions: (pregnancyLog.kickHistory || []).slice(0, 10),
    },
  };
}

function getToneCss(tone: 'emerald' | 'amber' | 'rose' | 'sky'): string {
  switch (tone) {
    case 'emerald':
      return 'background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;';
    case 'amber':
      return 'background:#fffbeb;color:#92400e;border:1px solid #fde68a;';
    case 'rose':
      return 'background:#fff1f2;color:#9f1239;border:1px solid #fecdd3;';
    default:
      return 'background:#f0f9ff;color:#075985;border:1px solid #bae6fd;';
  }
}

export function buildDoctorReportHtml(params: {
  reportId: string;
  language: 'bn' | 'en';
  isCloudSynced: boolean;
  userProfile: UserProfileData;
  age: number;
  gender: string;
  location: string;
  records: MonthlyVitalEntry[];
  diagnosisRows: UnifiedDiagnosisRow[];
  pregnancyLog: MaternalStorageState;
}): string {
  const {
    reportId,
    language,
    isCloudSynced,
    userProfile,
    age,
    gender,
    location,
    records,
    diagnosisRows,
    pregnancyLog,
  } = params;

  const bn = language === 'bn';
  const sorted = [...records].sort((a, b) => a.monthYear.localeCompare(b.monthYear));
  const latest = sorted.length > 0 ? sorted[sorted.length - 1] : null;
  const previous = sorted.length > 1 ? sorted[sorted.length - 2] : null;
  const hasSampleData = sorted.some((r) => r.isSample);

  const labRows = sorted.flatMap((r) =>
    (r.biomarkers || []).map((b) => ({ monthYear: r.monthYear, ...b }))
  );

  const generatedAtLabel = new Date().toLocaleString(bn ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const kpiSection = latest
    ? (() => {
        const bpSt = classifyBpStatus(latest.systolic, latest.diastolic, language);
        const sgSt = classifySugarStatus(latest.fastingSugarMmol, language);
        const bmiSt = classifyBmiLabel(latest.bmi, language);
        const scoreDiff = previous ? latest.healthScore - previous.healthScore : null;
        const scoreTone: 'emerald' | 'amber' | 'rose' =
          latest.healthScore >= 80 ? 'emerald' : latest.healthScore >= 60 ? 'amber' : 'rose';
        return `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">${bn ? 'হেলথ ওয়েলনেস স্কোর' : 'Wellness Score'}</div>
          <div class="kpi-value">${latest.healthScore}<span class="kpi-unit">/100</span></div>
          <span class="badge" style="${getToneCss(scoreTone)}">${
            scoreDiff !== null
              ? `${scoreDiff >= 0 ? '+' : ''}${scoreDiff} ${bn ? 'পয়েন্ট' : 'vs prev'}`
              : escapeHtml(latest.monthYear)
          }</span>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${bn ? 'রক্তচাপ (BP)' : 'Blood Pressure'}</div>
          <div class="kpi-value">${latest.systolic}/${latest.diastolic}<span class="kpi-unit"> mmHg</span></div>
          <span class="badge" style="${getToneCss(bpSt.tone)}">${escapeHtml(bpSt.label)}</span>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${bn ? 'ফাস্টিং সুগার' : 'Fasting Glucose'}</div>
          <div class="kpi-value">${latest.fastingSugarMmol}<span class="kpi-unit"> mmol/L</span></div>
          <span class="badge" style="${getToneCss(sgSt.tone)}">${Math.round(
            latest.fastingSugarMmol * 18.0182
          )} mg/dL · ${escapeHtml(sgSt.label)}</span>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${bn ? 'ওজন ও BMI' : 'Weight & BMI'}</div>
          <div class="kpi-value">${latest.weightKg}<span class="kpi-unit"> kg (BMI ${latest.bmi})</span></div>
          <span class="badge" style="${getToneCss(bmiSt.tone)}">${escapeHtml(bmiSt.label)}</span>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${bn ? 'হৃদস্পন্দন / SpO2' : 'HR / SpO2'}</div>
          <div class="kpi-value">${latest.heartRate}<span class="kpi-unit"> bpm / ${latest.spo2}%</span></div>
          <span class="badge" style="${getToneCss(latest.spo2 >= 95 ? 'emerald' : 'rose')}">${
            latest.spo2 >= 95
              ? bn ? 'অক্সিজেন স্বাভাবিক' : 'Normal Oxygen'
              : bn ? 'অক্সিজেন কম' : 'Low SpO2'
          }</span>
        </div>
      </div>`;
      })()
    : `<div class="empty-box">${
        bn
          ? 'কোনো মাসিক ভাইটালস রেকর্ড এখনো যোগ করা হয়নি।'
          : 'No monthly vital records logged yet.'
      }</div>`;

  const aiAssessmentHtml = latest?.aiSummary
    ? `
    <section class="section avoid-break">
      <h2><span class="sec-num">02</span> ${
        bn ? 'সর্বশেষ AI ক্লিনিক্যাল মূল্যায়ন ও ঝুঁকি বিশ্লেষণ' : 'Latest AI Clinical Assessment'
      } (${escapeHtml(latest.monthYear)})</h2>
      <div class="assessment-box">
        <p class="assessment-text">${escapeHtml(latest.aiSummary)}</p>
        ${
          (latest.aiHighlights && latest.aiHighlights.length > 0) ||
          (latest.aiWarnings && latest.aiWarnings.length > 0)
            ? `<div class="two-col">
                <div class="col-box good">
                  <div class="col-title">${bn ? '✓ ইতিবাচক দিক (Highlights)' : '✓ Positive Highlights'}</div>
                  <ul>${(latest.aiHighlights || [])
                    .map((h) => `<li>${escapeHtml(h)}</li>`)
                    .join('') || `<li>${bn ? 'কোনোটি নেই' : 'None noted'}</li>`}</ul>
                </div>
                <div class="col-box warn">
                  <div class="col-title">${bn ? '⚠ সতর্কতা ও ঝুঁকি (Warnings)' : '⚠ Clinical Warnings'}</div>
                  <ul>${(latest.aiWarnings || [])
                    .map((w) => `<li>${escapeHtml(w)}</li>`)
                    .join('') || `<li>${bn ? 'কোনো গুরুতর ঝুঁকি নেই' : 'No warnings flagged'}</li>`}</ul>
                </div>
              </div>`
            : ''
        }
        ${
          latest.aiActions && latest.aiActions.length > 0
            ? `<div class="actions-box">
                <div class="col-title">${bn ? '→ প্রস্তাবিত পরবর্তী পদক্ষেপ (Recommended Actions)' : '→ Recommended Next Steps'}</div>
                <ul>${latest.aiActions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
              </div>`
            : ''
        }
      </div>
    </section>`
    : '';

  const vitalsTableRows =
    sorted.length > 0
      ? sorted
          .map((r) => {
            const bpSt = classifyBpStatus(r.systolic, r.diastolic, language);
            const trendText = r.trendDirection || 'STABLE';
            const trendTone: 'emerald' | 'amber' | 'rose' =
              trendText === 'IMPROVING' ? 'emerald' : trendText === 'WARNING' ? 'rose' : 'amber';
            return `
      <tr>
        <td class="mono strong">${escapeHtml(r.monthYear)}${
              r.isSample ? `<div class="sub-tag">${bn ? 'নমুনা' : 'Sample'}</div>` : ''
            }</td>
        <td class="mono strong">${r.healthScore}/100<div class="mt-2"><span class="badge-sm" style="${getToneCss(trendTone)}">${escapeHtml(trendText)}</span></div></td>
        <td class="mono">${r.systolic}/${r.diastolic} mmHg<div class="sub-tag">${escapeHtml(bpSt.label)}</div></td>
        <td class="mono">${r.fastingSugarMmol} mmol/L<div class="sub-tag">${Math.round(
              r.fastingSugarMmol * 18.0182
            )} mg/dL</div></td>
        <td class="mono">${r.weightKg} kg<div class="sub-tag">BMI ${r.bmi}</div></td>
        <td class="mono">${r.heartRate} bpm / ${r.spo2}%</td>
        <td>${escapeHtml(
          r.biomarkers.length > 0
            ? `${r.biomarkers.length} ${bn ? 'টি টেস্ট' : 'tests'}`
            : '-'
        )}</td>
      </tr>`;
          })
          .join('')
      : `<tr><td colspan="7" class="empty-td">${
          bn ? 'কোনো মাসিক রেকর্ড নেই।' : 'No monthly vitals logged.'
        }</td></tr>`;

  const labTableHtml =
    labRows.length > 0
      ? `
    <section class="section avoid-break">
      <h2><span class="sec-num">04</span> ${
        bn ? 'ল্যাব বায়োমার্কার বিশ্লেষণ (LOINC ভিত্তিক)' : 'Diagnostic Lab Biomarkers (LOINC)'
      }</h2>
      <table>
        <thead>
          <tr>
            <th>${bn ? 'মাস' : 'Month'}</th>
            <th>${bn ? 'পরীক্ষার নাম' : 'Biomarker'}</th>
            <th>LOINC</th>
            <th>${bn ? 'ফলাফল' : 'Result'}</th>
            <th>${bn ? 'রেফারেন্স রেঞ্জ' : 'Reference Range'}</th>
            <th>${bn ? 'অবস্থা' : 'Status'}</th>
          </tr>
        </thead>
        <tbody>
          ${labRows
            .map((b) => {
              const st = (b.status || 'NORMAL').toUpperCase();
              const tone: 'emerald' | 'amber' | 'rose' | 'sky' =
                st === 'HIGH' ? 'rose' : st === 'LOW' ? 'sky' : st === 'BORDERLINE' ? 'amber' : 'emerald';
              return `
          <tr>
            <td class="mono">${escapeHtml(b.monthYear)}</td>
            <td class="strong">${escapeHtml(b.name)}</td>
            <td class="mono">${escapeHtml(b.loinc_code || '-')}</td>
            <td class="mono strong">${escapeHtml(b.value)} ${escapeHtml(b.unit || '')}</td>
            <td class="mono">${escapeHtml(b.reference_range || '-')}</td>
            <td><span class="badge-sm" style="${getToneCss(tone)}">${escapeHtml(st)}</span></td>
          </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </section>`
      : '';

  const diagnosisHtml =
    diagnosisRows.length > 0
      ? `
    <section class="section avoid-break">
      <h2><span class="sec-num">${labRows.length > 0 ? '05' : '04'}</span> ${
        bn ? 'সাম্প্রতিক উপসর্গ ও রোগ নির্ণয় ইতিহাস' : 'Symptom & Diagnostic Checkup History'
      }</h2>
      <div class="diag-list">
        ${diagnosisRows
          .map((d) => {
            const tier = (d.triageTier || 'ROUTINE').toUpperCase();
            const tone: 'emerald' | 'amber' | 'rose' =
              tier.includes('EMERGENCY') || tier.includes('RED')
                ? 'rose'
                : tier.includes('URGENT') || tier.includes('YELLOW')
                  ? 'amber'
                  : 'emerald';
            return `
        <div class="diag-card">
          <div class="diag-head">
            <div>
              <div class="diag-title">${escapeHtml(d.title)}</div>
              <div class="diag-meta">${escapeHtml(d.date)} · ${
                bn ? 'বিশেষজ্ঞ:' : 'Specialist:'
              } <strong>${escapeHtml(d.specialist)}</strong>${
                d.icd11Codes.length > 0 ? ` · ICD-11: ${escapeHtml(d.icd11Codes.join(', '))}` : ''
              }</div>
            </div>
            <span class="badge" style="${getToneCss(tone)}">${escapeHtml(tier)}${
              d.score > 0 ? ` · ${d.score}/100` : ''
            }</span>
          </div>
          <div class="diag-body">
            <div><strong>${bn ? 'উপসর্গ:' : 'Symptoms:'}</strong> ${escapeHtml(d.symptomsSummary)}</div>
            ${
              d.clinicalSummary
                ? `<div class="mt-2"><strong>${bn ? 'সারাংশ:' : 'Assessment:'}</strong> ${escapeHtml(d.clinicalSummary)}</div>`
                : ''
            }
            ${
              d.recommendedTests.length > 0
                ? `<div class="mt-2"><strong>${bn ? 'প্রস্তাবিত পরীক্ষা:' : 'Suggested Tests:'}</strong> ${escapeHtml(d.recommendedTests.join(', '))}</div>`
                : ''
            }
          </div>
        </div>`;
          })
          .join('')}
      </div>
    </section>`
      : '';

  const hasMaternalActivity =
    (pregnancyLog.kickHistory && pregnancyLog.kickHistory.length > 0) ||
    (pregnancyLog.ancChecked && pregnancyLog.ancChecked.length > 0) ||
    pregnancyLog.kickCount > 0 ||
    Boolean(userProfile.pregnancyLmpDate);

  const maternalHtml = hasMaternalActivity
    ? `
    <section class="section avoid-break">
      <h2><span class="sec-num">M</span> ${
        bn ? 'মাতৃস্বাস্থ্য ও গর্ভাবস্থা ট্র্যাকিং সারাংশ' : 'Maternal & Pregnancy Tracking Summary'
      }</h2>
      <div class="demo-grid">
        <div><span class="meta-k">LMP Date</span><div class="meta-v mono">${escapeHtml(
          pregnancyLog.lmpDate || userProfile.pregnancyLmpDate || '-'
        )}</div></div>
        <div><span class="meta-k">${bn ? 'ANC চেকআপ সম্পন্ন' : 'ANC Visits Checked'}</span><div class="meta-v mono">${
          pregnancyLog.ancChecked?.length || 0
        }</div></div>
        <div><span class="meta-k">${bn ? 'কিক কাউন্ট সেশন' : 'Kick Sessions Logged'}</span><div class="meta-v mono">${
          pregnancyLog.kickHistory?.length || 0
        }</div></div>
        <div><span class="meta-k">${bn ? 'হাসপাতাল ব্যাগ প্রস্তুতি' : 'Hospital Bag Items'}</span><div class="meta-v mono">${
          pregnancyLog.bagChecked?.length || 0
        }</div></div>
      </div>
    </section>`
    : '';

  return `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>AI HEALTH ASSISTANT — Clinical Health Report (${escapeHtml(reportId)})</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', 'Noto Sans Bengali', Arial, sans-serif;
    color: #0f172a;
    background: #f1f5f9;
    margin: 0;
    padding: 24px 16px;
    line-height: 1.5;
    font-size: 12.5px;
  }
  .sheet {
    max-width: 920px;
    margin: 0 auto;
    background: #ffffff;
    border-radius: 14px;
    border: 1px solid #cbd5e1;
    overflow: hidden;
    box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
  }
  .toolbar {
    max-width: 920px;
    margin: 0 auto 14px auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background: #0f172a;
    color: #ffffff;
    padding: 12px 16px;
    border-radius: 12px;
  }
  .toolbar-note { font-size: 12px; color: #cbd5e1; }
  .print-btn {
    background: #0d9488;
    color: #ffffff;
    border: none;
    padding: 9px 16px;
    border-radius: 8px;
    font-weight: 700;
    cursor: pointer;
    font-size: 12.5px;
  }
  .print-btn:hover { background: #0f766e; }
  .doc-header {
    background: linear-gradient(135deg, #0f766e 0%, #115e59 100%);
    color: #ffffff;
    padding: 24px 28px;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
  }
  .brand-kicker {
    font-size: 11px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #99f6e4;
    font-weight: 700;
  }
  .doc-title { margin: 4px 0 4px 0; font-size: 21px; font-weight: 800; letter-spacing: -0.01em; }
  .doc-sub { font-size: 12px; color: #ccfbf1; }
  .report-meta {
    text-align: right;
    background: rgba(255,255,255,0.12);
    border: 1px solid rgba(255,255,255,0.22);
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 11px;
    line-height: 1.65;
  }
  .content { padding: 22px 28px 28px 28px; }
  .sample-banner {
    background: #fffbeb;
    border: 1px solid #fcd34d;
    color: #92400e;
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 11.5px;
    margin-bottom: 18px;
  }
  .section { margin-top: 22px; }
  .section:first-child { margin-top: 0; }
  .avoid-break { page-break-inside: avoid; break-inside: avoid; }
  h2 {
    margin: 0 0 12px 0;
    font-size: 14px;
    font-weight: 800;
    color: #0f172a;
    border-bottom: 2px solid #e2e8f0;
    padding-bottom: 6px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .sec-num {
    display: inline-block;
    background: #0f766e;
    color: #ffffff;
    font-family: monospace;
    font-size: 10.5px;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 5px;
  }
  .demo-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 14px;
  }
  .demo-wide { grid-column: span 2; }
  .meta-k { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 700; }
  .meta-v { font-size: 12.5px; font-weight: 700; color: #0f172a; margin-top: 2px; }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 10px;
    margin-top: 14px;
  }
  .kpi-card {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 11px;
    background: #ffffff;
  }
  .kpi-label { font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; }
  .kpi-value { font-size: 16px; font-weight: 800; color: #0f172a; margin: 4px 0 6px 0; font-family: monospace; }
  .kpi-unit { font-size: 10.5px; font-weight: 600; color: #475569; }
  .badge { display: inline-block; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 999px; }
  .badge-sm { display: inline-block; font-size: 9.5px; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
  .assessment-box {
    background: #f0fdfa;
    border: 1px solid #99f6e4;
    border-left: 4px solid #0d9488;
    border-radius: 10px;
    padding: 14px;
  }
  .assessment-text { margin: 0 0 12px 0; font-size: 12.5px; color: #134e4a; font-weight: 500; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .col-box { background: #ffffff; border-radius: 8px; padding: 10px 12px; border: 1px solid #e2e8f0; }
  .col-box.good { border-left: 3px solid #10b981; }
  .col-box.warn { border-left: 3px solid #f59e0b; }
  .col-title { font-size: 11px; font-weight: 800; color: #0f172a; margin-bottom: 4px; }
  .col-box ul, .actions-box ul { margin: 0; padding-left: 16px; font-size: 11.5px; color: #334155; }
  .col-box li, .actions-box li { margin-bottom: 3px; }
  .actions-box { margin-top: 10px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 9px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; color: #0f172a; font-weight: 700; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.03em; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .strong { font-weight: 700; }
  .sub-tag { font-size: 9.5px; color: #64748b; margin-top: 2px; font-weight: 500; }
  .mt-2 { margin-top: 4px; }
  .empty-box, .empty-td { padding: 14px; text-align: center; color: #64748b; background: #f8fafc; border-radius: 8px; }
  .diag-list { display: flex; flex-direction: column; gap: 10px; }
  .diag-card { border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden; }
  .diag-head {
    background: #f8fafc;
    padding: 10px 12px;
    border-bottom: 1px solid #e2e8f0;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
  }
  .diag-title { font-weight: 800; font-size: 12.5px; color: #0f172a; }
  .diag-meta { font-size: 10.5px; color: #475569; margin-top: 2px; }
  .diag-body { padding: 10px 12px; font-size: 11.5px; color: #334155; }
  .doc-footer {
    margin-top: 26px;
    padding-top: 14px;
    border-top: 2px solid #e2e8f0;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 20px;
    font-size: 10.5px;
    color: #64748b;
  }
  .sig-box {
    min-width: 210px;
    border-top: 1px dashed #64748b;
    padding-top: 5px;
    text-align: center;
    color: #334155;
    font-weight: 600;
    font-size: 10.5px;
  }
  @media (max-width: 720px) {
    .demo-grid { grid-template-columns: repeat(2, 1fr); }
    .kpi-grid { grid-template-columns: repeat(2, 1fr); }
    .two-col { grid-template-columns: 1fr; }
    .report-meta { text-align: left; }
  }
  @media print {
    body { background: #ffffff; padding: 0; }
    .no-print { display: none !important; }
    .sheet { border: none; border-radius: 0; box-shadow: none; max-width: 100%; }
    .doc-header { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .badge, .badge-sm, .sec-num, .assessment-box, th { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
  <div class="toolbar no-print">
    <span class="toolbar-note">${
      bn
        ? 'প্রিন্ট ডায়ালগে Destination হিসেবে "Save as PDF" নির্বাচন করে PDF হিসেবে সংরক্ষণ করুন।'
        : 'Choose "Save as PDF" as the destination in the print dialog to export a clean PDF.'
    }</span>
    <button class="print-btn" onclick="window.print()">${
      bn ? 'প্রিন্ট / PDF সেভ করুন' : 'Print / Save as PDF'
    }</button>
  </div>

  <div class="sheet">
    <header class="doc-header">
      <div>
        <div class="brand-kicker">AI HEALTH ASSISTANT · CLINICAL RECORD</div>
        <h1 class="doc-title">${
          bn
            ? 'ডাক্তারের জন্য ক্লিনিক্যাল স্বাস্থ্য রিপোর্ট'
            : 'Clinical Longitudinal Health Summary Report'
        }</h1>
        <div class="doc-sub">${
          bn
            ? 'রোগীর ভাইটালস ট্রেন্ড, ল্যাব বায়োমার্কার ও রোগ নির্ণয় ইতিহাস — চিকিৎসকের পর্যালোচনার জন্য'
            : 'Longitudinal vitals, LOINC lab biomarkers & diagnostic checkup history for physician review'
        }</div>
      </div>
      <div class="report-meta mono">
        <div><strong>ID:</strong> ${escapeHtml(reportId)}</div>
        <div><strong>${bn ? 'তারিখ:' : 'Date:'}</strong> ${escapeHtml(generatedAtLabel)}</div>
        <div><strong>${bn ? 'মোড:' : 'Mode:'}</strong> ${
          isCloudSynced ? 'Cloud Synced' : 'Local / Guest'
        }</div>
      </div>
    </header>

    <div class="content">
      ${
        hasSampleData
          ? `<div class="sample-banner">${
              bn
                ? '<strong>দ্রষ্টব্য:</strong> এই রিপোর্টে পূর্ব-লোডকৃত কিছু নমুনা (Sample) মাসিক রেকর্ড রয়েছে। আপনার প্রকৃত স্বাস্থ্য তথ্য যোগ করলে সেগুলো এখানে স্বয়ংক্রিয়ভাবে যুক্ত হবে।'
                : '<strong>Note:</strong> This report includes pre-loaded sample monthly records for demonstration. Replace them with your real checkups anytime.'
            }</div>`
          : ''
      }

      <section class="section avoid-break">
        <h2><span class="sec-num">01</span> ${
          bn ? 'রোগীর পরিচিতি ও সর্বশেষ অবস্থা' : 'Patient Profile & Executive Snapshot'
        }</h2>
        <div class="demo-grid">
          <div class="demo-wide">
            <span class="meta-k">${bn ? 'রোগীর নাম' : 'Patient Name'}</span>
            <div class="meta-v">${escapeHtml(userProfile.fullName || (bn ? 'গেস্ট প্রোফাইল' : 'Guest Profile'))}</div>
          </div>
          <div>
            <span class="meta-k">${bn ? 'বয়স / লিঙ্গ' : 'Age / Gender'}</span>
            <div class="meta-v">${age} ${bn ? 'বছর' : 'yrs'} · ${escapeHtml(gender)}</div>
          </div>
          <div>
            <span class="meta-k">${bn ? 'রক্তের গ্রুপ' : 'Blood Group'}</span>
            <div class="meta-v mono">${escapeHtml(userProfile.bloodGroup || '-')}</div>
          </div>
          <div class="demo-wide">
            <span class="meta-k">${bn ? 'অবস্থান' : 'Location'}</span>
            <div class="meta-v">${escapeHtml(location)}</div>
          </div>
          <div>
            <span class="meta-k">${bn ? 'পূর্ববর্তী রোগ' : 'Conditions'}</span>
            <div class="meta-v">${escapeHtml(userProfile.preExistingConditions || '-')}</div>
          </div>
          <div>
            <span class="meta-k">${bn ? 'জরুরি যোগাযোগ' : 'Emergency Contact'}</span>
            <div class="meta-v mono">${escapeHtml(userProfile.emergencyContact || '-')}</div>
          </div>
        </div>
        ${kpiSection}
      </section>

      ${aiAssessmentHtml}

      <section class="section avoid-break">
        <h2><span class="sec-num">03</span> ${
          bn ? 'মাসিক ভাইটালস ও প্রগতি টাইমলাইন' : 'Monthly Vitals & Longitudinal Timeline'
        }</h2>
        <table>
          <thead>
            <tr>
              <th>${bn ? 'মাস' : 'Month'}</th>
              <th>${bn ? 'স্কোর ও ট্রেন্ড' : 'Score & Trend'}</th>
              <th>${bn ? 'রক্তচাপ' : 'Blood Pressure'}</th>
              <th>${bn ? 'ফাস্টিং সুগার' : 'Fasting Sugar'}</th>
              <th>${bn ? 'ওজন / BMI' : 'Weight / BMI'}</th>
              <th>HR / SpO2</th>
              <th>${bn ? 'ল্যাব টেস্ট' : 'Lab Tests'}</th>
            </tr>
          </thead>
          <tbody>${vitalsTableRows}</tbody>
        </table>
      </section>

      ${labTableHtml}
      ${diagnosisHtml}
      ${maternalHtml}

      <footer class="doc-footer">
        <div style="max-width:580px;">
          <strong>${bn ? 'চিকিৎসা সতর্কতা (BMDC Disclaimer):' : 'Clinical Disclaimer:'}</strong>
          ${
            bn
              ? 'এই রিপোর্টটি AI HEALTH ASSISTANT দ্বারা প্রস্তুতকৃত একটি প্রাথমিক ট্র্যাকিং সারাংশ। চূড়ান্ত রোগ নির্ণয় ও চিকিৎসার জন্য মূল ডায়াগনস্টিক ল্যাব শিটসহ নিবন্ধিত চিকিৎসকের (BMDC) পরামর্শ গ্রহণ করুন।'
              : 'Generated by AI HEALTH ASSISTANT for physician review and longitudinal tracking. Verify all biomarkers against original laboratory sheets before making clinical decisions.'
          }
          <div style="margin-top:4px;color:#94a3b8;">Lorance soft work group &amp; Jobayer's Lab</div>
        </div>
        <div class="sig-box">${
          bn ? 'চিকিৎসকের স্বাক্ষর ও মন্তব্য' : 'Physician Signature & Notes'
        }</div>
      </footer>
    </div>
  </div>
</body>
</html>`;
}

export function triggerSafeBlobDownload(
  content: string,
  filename: string,
  mimeType: string
): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup errors
      }
    }, 15000);
    return true;
  } catch {
    return false;
  }
}

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Mitigate spreadsheet formula injection when opened in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

function toCsvRow(cells: unknown[]): string {
  return cells.map((cell) => escapeCsvCell(cell)).join(',');
}

export function buildStructuredCsvExport(
  payload: StructuredExportPayload,
  language: 'bn' | 'en' = 'bn'
): string {
  const bn = language === 'bn';
  const rows: string[] = [];

  // System title banner
  rows.push(
    toCsvRow([
      payload.reportMetadata.application || 'AI HEALTH ASSISTANT',
      bn ? 'সকল স্বাস্থ্য ডেটা ও ক্লিনিক্যাল এক্সপোর্ট রিপোর্ট' : 'Structured Health Data & Clinical Export Report',
    ])
  );
  rows.push(
    toCsvRow([
      bn ? 'নির্মাতা' : 'Developed By',
      "Lorance soft work group & Jobayer's Lab",
    ])
  );
  rows.push('');

  // 1. Report Metadata
  rows.push(toCsvRow([bn ? '০১. রিপোর্ট তথ্য (REPORT METADATA)' : '01. REPORT METADATA']));
  rows.push(toCsvRow([bn ? 'বিবরণ' : 'Field', bn ? 'মান' : 'Value']));
  rows.push(toCsvRow([bn ? 'সিস্টেম নাম' : 'System Title', payload.reportMetadata.application]));
  rows.push(toCsvRow([bn ? 'রিপোর্ট আইডি' : 'Report ID', payload.reportMetadata.reportId]));
  rows.push(toCsvRow([bn ? 'এক্সপোর্ট সময়' : 'Exported At', payload.reportMetadata.exportedAt]));
  rows.push(
    toCsvRow([
      bn ? 'অ্যাকাউন্ট মোড' : 'Account Mode',
      payload.reportMetadata.accountMode === 'firebase_cloud_synced'
        ? bn
          ? 'ক্লাউড সিঙ্কড (Firebase)'
          : 'Cloud Synced (Firebase)'
        : bn
          ? 'গেস্ট / লোকাল মোড'
          : 'Guest / Local Mode',
    ])
  );
  rows.push(toCsvRow([bn ? 'ইউজার আইডি (UID)' : 'User ID (UID)', payload.reportMetadata.uid]));
  rows.push(
    toCsvRow([
      bn ? 'নমুনা রেকর্ড অন্তর্ভুক্ত' : 'Includes Sample Records',
      payload.reportMetadata.includesSampleRecords ? (bn ? 'হ্যাঁ' : 'Yes') : bn ? 'না' : 'No',
    ])
  );
  rows.push('');

  // 2. Executive Summary
  rows.push(toCsvRow([bn ? '০২. সারসংক্ষেপ (EXECUTIVE SUMMARY)' : '02. EXECUTIVE SUMMARY']));
  rows.push(toCsvRow([bn ? 'সূচক' : 'Metric', bn ? 'মান' : 'Value']));
  rows.push(toCsvRow([bn ? 'মোট মাসিক চেকআপ' : 'Total Monthly Checkups', payload.executiveSummary.totalMonthlyCheckups]));
  rows.push(toCsvRow([bn ? 'মোট ল্যাব বায়োমার্কার' : 'Total Lab Biomarkers', payload.executiveSummary.totalLabBiomarkers]));
  rows.push(toCsvRow([bn ? 'ফ্ল্যাগড ল্যাব বায়োমার্কার' : 'Flagged Lab Biomarkers', payload.executiveSummary.flaggedLabBiomarkers]));
  rows.push(toCsvRow([bn ? 'মোট রোগ নির্ণয় রেকর্ড' : 'Total Diagnosis Checkups', payload.executiveSummary.totalDiagnosisCheckups]));
  rows.push(toCsvRow([bn ? 'সর্বশেষ মাস' : 'Latest Month', payload.executiveSummary.latestMonth ?? '-']));
  rows.push(toCsvRow([bn ? 'সর্বশেষ হেলথ স্কোর' : 'Latest Wellness Score', payload.executiveSummary.latestWellnessScore !== null ? `${payload.executiveSummary.latestWellnessScore}/100` : '-']));
  rows.push(toCsvRow([bn ? 'সর্বশেষ রক্তচাপ' : 'Latest Blood Pressure', payload.executiveSummary.latestBloodPressure ?? '-']));
  rows.push(toCsvRow([bn ? 'সর্বশেষ ফাস্টিং সুগার (mmol/L)' : 'Latest Fasting Sugar (mmol/L)', payload.executiveSummary.latestFastingSugarMmol ?? '-']));
  rows.push(toCsvRow([bn ? 'সর্বশেষ ওজন (kg)' : 'Latest Weight (kg)', payload.executiveSummary.latestWeightKg ?? '-']));
  rows.push(toCsvRow([bn ? 'সর্বশেষ BMI' : 'Latest BMI', payload.executiveSummary.latestBmi ?? '-']));
  rows.push(toCsvRow([bn ? 'সর্বশেষ হার্ট রেট (bpm)' : 'Latest Heart Rate (bpm)', payload.executiveSummary.latestHeartRateBpm ?? '-']));
  rows.push(toCsvRow([bn ? 'সর্বশেষ SpO2 (%)' : 'Latest SpO2 (%)', payload.executiveSummary.latestSpo2Percent ?? '-']));
  rows.push(toCsvRow([bn ? 'সর্বশেষ ট্রেন্ড' : 'Latest Trend', payload.executiveSummary.latestTrend ?? '-']));
  rows.push('');

  // 3. Patient Profile
  rows.push(toCsvRow([bn ? '০৩. রোগীর প্রোফাইল (PATIENT PROFILE)' : '03. PATIENT PROFILE']));
  rows.push(toCsvRow([bn ? 'বিবরণ' : 'Field', bn ? 'মান' : 'Value']));
  rows.push(toCsvRow([bn ? 'নাম' : 'Full Name', payload.patientProfile.fullName]));
  rows.push(toCsvRow([bn ? 'বয়স' : 'Age', payload.patientProfile.age]));
  rows.push(toCsvRow([bn ? 'লিঙ্গ' : 'Gender', payload.patientProfile.gender]));
  rows.push(toCsvRow([bn ? 'রক্তের গ্রুপ' : 'Blood Group', payload.patientProfile.bloodGroup || '-']));
  rows.push(toCsvRow([bn ? 'অবস্থান' : 'Location', payload.patientProfile.location || '-']));
  rows.push(toCsvRow([bn ? 'পূর্বের রোগ' : 'Pre-Existing Conditions', payload.patientProfile.preExistingConditions || '-']));
  rows.push(toCsvRow([bn ? 'জরুরি যোগাযোগ' : 'Emergency Contact', payload.patientProfile.emergencyContact || '-']));
  rows.push(toCsvRow([bn ? 'গর্ভাবস্থার LMP তারিখ' : 'Pregnancy LMP Date', payload.patientProfile.pregnancyLmpDate || '-']));
  rows.push('');

  // 4. Monthly Vitals Timeline
  rows.push(toCsvRow([bn ? '০৪. মাসিক ভাইটালস টাইমলাইন (MONTHLY VITALS)' : '04. MONTHLY VITALS TIMELINE']));
  rows.push(
    toCsvRow([
      bn ? 'মাস' : 'Month',
      bn ? 'নমুনা?' : 'Is Sample',
      bn ? 'হেলথ স্কোর' : 'Health Score',
      bn ? 'ট্রেন্ড' : 'Trend',
      bn ? 'রক্তচাপ (mmHg)' : 'Blood Pressure (mmHg)',
      bn ? 'ফাস্টিং সুগার (mmol/L)' : 'Fasting Sugar (mmol/L)',
      bn ? 'ফাস্টিং সুগার (mg/dL)' : 'Fasting Sugar (mg/dL)',
      bn ? 'ওজন (kg)' : 'Weight (kg)',
      bn ? 'উচ্চতা (cm)' : 'Height (cm)',
      'BMI',
      bn ? 'হার্ট রেট (bpm)' : 'Heart Rate (bpm)',
      'SpO2 (%)',
      bn ? 'AI সারাংশ' : 'AI Summary',
      bn ? 'সতর্কতা' : 'Warnings',
      bn ? 'করণীয়' : 'Recommended Actions',
    ])
  );
  for (const r of payload.monthlyVitalsTimeline) {
    rows.push(
      toCsvRow([
        r.monthYear,
        r.isSample ? (bn ? 'হ্যাঁ' : 'Yes') : bn ? 'না' : 'No',
        r.healthScore,
        r.trendDirection,
        r.bloodPressureMmHg,
        r.fastingSugarMmol,
        r.fastingSugarMgDl,
        r.weightKg,
        r.heightCm,
        r.bmi,
        r.heartRateBpm,
        r.spo2Percent,
        r.aiSummary,
        r.aiWarnings.join(' | '),
        r.aiActions.join(' | '),
      ])
    );
  }
  rows.push('');

  // 5. LOINC Lab Biomarkers
  rows.push(toCsvRow([bn ? '০৫. ল্যাব বায়োমার্কার (LOINC LAB BIOMARKERS)' : '05. LOINC LAB BIOMARKERS']));
  rows.push(
    toCsvRow([
      bn ? 'মাস' : 'Month',
      bn ? 'টেস্টের নাম' : 'Biomarker Name',
      'LOINC Code',
      bn ? 'মান' : 'Value',
      bn ? 'একক' : 'Unit',
      bn ? 'রেফারেন্স রেঞ্জ' : 'Reference Range',
      bn ? 'অবস্থা' : 'Status',
    ])
  );
  for (const b of payload.labBiomarkers) {
    rows.push(
      toCsvRow([b.monthYear, b.name, b.loincCode, b.value, b.unit, b.referenceRange, b.status])
    );
  }
  rows.push('');

  // 6. Diagnosis History
  rows.push(toCsvRow([bn ? '০৬. রোগ নির্ণয়ের ইতিহাস (DIAGNOSIS HISTORY)' : '06. DIAGNOSIS HISTORY']));
  rows.push(
    toCsvRow([
      bn ? 'তারিখ' : 'Date',
      bn ? 'শিরোনাম' : 'Title',
      bn ? 'ট্রায়াজ লেভেল' : 'Triage Tier',
      bn ? 'স্কোর' : 'Score',
      bn ? 'বিশেষজ্ঞ' : 'Specialist',
      'ICD-11 Codes',
      bn ? 'উপসর্গ' : 'Symptoms Summary',
      bn ? 'প্রস্তাবিত টেস্ট' : 'Recommended Tests',
    ])
  );
  for (const d of payload.diagnosisHistory) {
    rows.push(
      toCsvRow([
        d.date,
        d.title,
        d.triageTier,
        d.score,
        d.specialist,
        d.icd11Codes.join('; '),
        d.symptomsSummary,
        d.recommendedTests.join('; '),
      ])
    );
  }
  rows.push('');

  // 7. Maternal Health Summary
  rows.push(toCsvRow([bn ? '০৭. মাতৃস্বাস্থ্য সারাংশ (MATERNAL SUMMARY)' : '07. MATERNAL HEALTH SUMMARY']));
  rows.push(toCsvRow([bn ? 'বিবরণ' : 'Field', bn ? 'মান' : 'Value']));
  rows.push(toCsvRow(['LMP Date', payload.maternalHealthSummary.lmpDate || '-']));
  rows.push(toCsvRow([bn ? 'বর্তমান সেশন কিক কাউন্ট' : 'Current Session Kick Count', payload.maternalHealthSummary.kickCountCurrentSession]));
  rows.push(toCsvRow([bn ? 'মোট কিক সেশন' : 'Total Kick Sessions Logged', payload.maternalHealthSummary.totalKickSessionsLogged]));
  rows.push(toCsvRow([bn ? 'সম্পন্ন ANC ভিজিট' : 'ANC Checkups Completed', payload.maternalHealthSummary.ancCheckupsCompleted]));
  rows.push(toCsvRow([bn ? 'হসপিটাল ব্যাগ চেকড' : 'Hospital Bag Items Checked', payload.maternalHealthSummary.hospitalBagItemsChecked]));
  if (payload.maternalHealthSummary.recentKickSessions.length > 0) {
    rows.push('');
    rows.push(toCsvRow([bn ? 'তারিখ' : 'Date', bn ? 'কিক সংখ্যা' : 'Kick Count', bn ? 'সময়কাল নোট' : 'Duration Note']));
    for (const ks of payload.maternalHealthSummary.recentKickSessions) {
      rows.push(toCsvRow([ks.dateLabel, ks.count, ks.durationNote]));
    }
  }
  rows.push('');
  rows.push(
    toCsvRow([
      bn ? 'সতর্কতা (Disclaimer)' : 'Clinical Disclaimer',
      bn
        ? 'এই রিপোর্টটি AI HEALTH ASSISTANT দ্বারা প্রস্তুতকৃত একটি প্রাথমিক ট্র্যাকিং সারাংশ। চূড়ান্ত চিকিৎসার জন্য নিবন্ধিত চিকিৎসকের (BMDC) পরামর্শ নিন।'
        : 'Generated by AI HEALTH ASSISTANT for informational tracking. Consult a licensed physician for medical decisions.',
    ])
  );

  // Prefix UTF-8 BOM so Microsoft Excel & Google Sheets render Bengali Unicode cleanly
  return `\uFEFF${rows.join('\r\n')}`;
}

export function printHtmlReportAsPdf(html: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-10000px';
    iframe.style.top = '0';
    iframe.style.width = '794px';
    iframe.style.height = '1123px';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      try {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      } catch {
        // ignore
      }
    };

    const fallbackTimer = setTimeout(cleanup, 120000);

    const win = iframe.contentWindow;
    const doc = win?.document;
    if (!doc || !win) {
      clearTimeout(fallbackTimer);
      cleanup();
      window.print();
      return true;
    }

    doc.open();
    doc.write(html);
    doc.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        win.addEventListener(
          'afterprint',
          () => {
            clearTimeout(fallbackTimer);
            setTimeout(cleanup, 300);
          },
          { once: true }
        );
        win.focus();
        win.print();
      } catch {
        clearTimeout(fallbackTimer);
        cleanup();
      }
    };

    const runWhenReady = () => {
      if (doc.fonts && doc.fonts.ready) {
        void doc.fonts.ready.then(() => {
          setTimeout(triggerPrint, 180);
        });
      } else {
        setTimeout(triggerPrint, 250);
      }
    };

    if (doc.readyState === 'complete') {
      runWhenReady();
    } else {
      win.addEventListener('load', runWhenReady, { once: true });
      setTimeout(triggerPrint, 600);
    }

    return true;
  } catch {
    return false;
  }
}

export const PRINT_REPORT_STORAGE_KEY = 'aha_pending_print_report_v1';

export interface PrintableReportPayload {
  reportId: string;
  language: 'bn' | 'en';
  isCloudSynced: boolean;
  userProfile: UserProfileData;
  age: number;
  gender: string;
  location: string;
  records: MonthlyVitalEntry[];
  diagnosisRows: UnifiedDiagnosisRow[];
  pregnancyLog: MaternalStorageState;
  generatedAt: string;
}

export function savePendingPrintReport(payload: PrintableReportPayload): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(PRINT_REPORT_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadPendingPrintReport(): PrintableReportPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PRINT_REPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PrintableReportPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.reportId || !Array.isArray(parsed.records)) {
      return null;
    }
    return {
      reportId: parsed.reportId,
      language: parsed.language === 'en' ? 'en' : 'bn',
      isCloudSynced: Boolean(parsed.isCloudSynced),
      userProfile: parsed.userProfile || {
        fullName: '',
        email: '',
        age: 30,
        gender: 'Other',
        bloodGroup: '',
        emergencyContact: '',
        preExistingConditions: '',
        pregnancyLmpDate: '',
        location: '',
      },
      age: typeof parsed.age === 'number' ? parsed.age : 0,
      gender: typeof parsed.gender === 'string' ? parsed.gender : 'Other',
      location: typeof parsed.location === 'string' ? parsed.location : '',
      records: parsed.records,
      diagnosisRows: Array.isArray(parsed.diagnosisRows) ? parsed.diagnosisRows : [],
      pregnancyLog: parsed.pregnancyLog || {
        lmpDate: '',
        kickCount: 0,
        kickTimestamps: [],
        kickHistory: [],
        bagChecked: [],
        ancChecked: [],
      },
      generatedAt: typeof parsed.generatedAt === 'string' ? parsed.generatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
