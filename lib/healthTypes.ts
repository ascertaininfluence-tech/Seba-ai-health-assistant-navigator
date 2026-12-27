export interface LabBiomarker {
  name: string;
  loinc_code?: string;
  value: string;
  unit?: string;
  reference_range?: string;
  status: string; // NORMAL | BORDERLINE | HIGH | LOW
}

export interface MonthlyVitalEntry {
  id: string;
  monthYear: string; // YYYY-MM
  systolic: number;
  diastolic: number;
  fastingSugarMmol: number;
  weightKg: number;
  heightCm: number;
  bmi: number;
  heartRate: number;
  spo2: number;
  healthScore: number;
  biomarkers: LabBiomarker[];
  aiSummary?: string;
  aiHighlights?: string[];
  aiWarnings?: string[];
  aiActions?: string[];
  trendDirection?: 'IMPROVING' | 'STABLE' | 'WARNING' | string;
  isSample?: boolean;
  createdAt: string;
}

export interface KickSessionEntry {
  id: string;
  dateLabel: string;
  count: number;
  durationNote: string;
}

export interface MaternalStorageState {
  lmpDate: string;
  kickCount: number;
  kickTimestamps: string[];
  kickHistory: KickSessionEntry[];
  bagChecked: string[];
  ancChecked: string[];
}

export interface SymptomCheckupRecord {
  date: string;
  score: number;
  triage: string;
  summary: string;
}
