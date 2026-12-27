import { Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { generateContentResilient, extractApiErrorPayload, safeParseGeminiJson } from "@/lib/geminiServer";

const LAB_SCAN_INSTRUCTION = `
You are an expert AI Medical Lab Report OCR & Biomarker Extraction Engine for Bangladesh and global clinical standards.
Extract all visible lab biomarkers (such as Hemoglobin, HbA1c, Fasting Blood Glucose, Total Cholesterol, LDL, HDL, Triglycerides, Serum Creatinine, SGPT/ALT, SGOT/AST, Bilirubin, TSH, WBC, Platelets, Uric Acid, etc.) and any visible vitals (Systolic BP, Diastolic BP, Fasting Blood Sugar, Weight, Heart Rate, SpO2) from the uploaded lab report image or PDF.
- Flag every extracted biomarker accurately as NORMAL, BORDERLINE, HIGH, or LOW against standard clinical reference ranges.
- Include standard LOINC codes where applicable.
- For fasting blood sugar, provide value in mmol/L (converting from mg/dL by dividing by 18.0182 if reported in mg/dL).
- Write scan_summary in the requested language ('bn' for Bengali, 'en' for English).
- Never invent values that are not present in the document; leave absent vital fields as null or 0.
`;

const LONGITUDINAL_INSTRUCTION = `
You are an expert AI Clinical Longitudinal Health Analyst for Bangladesh and global users.
Compare the patient's current month vitals and lab biomarkers against their previous saved monthly records.
- Calculate/refine an overall Health Wellness Score (1-100).
- Identify key month-over-month improvements (e.g., falling HbA1c or improved fasting blood sugar) and warning trends (e.g., rising blood pressure, elevated SGPT/Creatinine, weight gain, or low SpO2).
- Provide a concise, actionable longitudinal progress summary and preventive recommendations in the requested language ('bn' for Bengali, 'en' for English).
- Remind the user to share the report with a BMDC-registered / licensed physician.
`;

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "Gemini API key is not configured in Settings > Secrets." },
        { status: 500 }
      );
    }

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const action = formData.get("action")?.toString() || "scan_lab";
      const language = formData.get("language")?.toString() || "bn";
      const labReportFile = formData.get("lab_report") as File | null;

      if (action === "scan_lab") {
        if (!labReportFile || labReportFile.size === 0) {
          return NextResponse.json(
            { error: "Please attach a lab report image or PDF file." },
            { status: 400 }
          );
        }

        const bytes = await labReportFile.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const base64Data = buffer.toString("base64");
        const mimeType = labReportFile.type || "image/jpeg";

        const scanSchema = {
          type: Type.OBJECT,
          properties: {
            detected_vitals: {
              type: Type.OBJECT,
              properties: {
                systolic: { type: Type.NUMBER, description: "Systolic BP in mmHg or 0 if not present" },
                diastolic: { type: Type.NUMBER, description: "Diastolic BP in mmHg or 0 if not present" },
                fasting_sugar_mmol: { type: Type.NUMBER, description: "Fasting blood glucose in mmol/L or 0 if not present" },
                weight_kg: { type: Type.NUMBER, description: "Weight in kg or 0 if not present" },
                heart_rate: { type: Type.NUMBER, description: "Heart rate in bpm or 0 if not present" },
                spo2: { type: Type.NUMBER, description: "SpO2 percentage or 0 if not present" },
              },
              required: ["systolic", "diastolic", "fasting_sugar_mmol", "weight_kg", "heart_rate", "spo2"],
            },
            biomarkers: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  loinc_code: { type: Type.STRING },
                  value: { type: Type.STRING },
                  unit: { type: Type.STRING },
                  reference_range: { type: Type.STRING },
                  status: { type: Type.STRING, description: "NORMAL, BORDERLINE, HIGH, or LOW" },
                },
                required: ["name", "loinc_code", "value", "unit", "reference_range", "status"],
              },
            },
            scan_summary: { type: Type.STRING },
          },
          required: ["detected_vitals", "biomarkers", "scan_summary"],
        };

        const promptText = `
        Extract all biomarkers and vitals from this uploaded lab report (${labReportFile.name}).
        Provide status flags (NORMAL, BORDERLINE, HIGH, LOW) and write scan_summary in ${language === "bn" ? "Bengali (বাংলা)" : "English"}.
        `;

        const { response } = await generateContentResilient({
          contents: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            { text: promptText },
          ],
          systemInstruction: LAB_SCAN_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: scanSchema,
        });

        const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text, {});
        return NextResponse.json(parsed);
      }
    }

    // JSON request for longitudinal health analysis
    const body = await req.json();
    const {
      language = "bn",
      age = 34,
      gender = "Male",
      location = "Bangladesh",
      current_record,
      previous_records = [],
    } = body || {};

    if (!current_record) {
      return NextResponse.json(
        { error: "Current monthly checkup metrics are required." },
        { status: 400 }
      );
    }

    const analysisSchema = {
      type: Type.OBJECT,
      properties: {
        health_score: { type: Type.INTEGER, description: "Overall wellness score from 1 to 100" },
        trend_direction: { type: Type.STRING, description: "IMPROVING, STABLE, or WARNING" },
        progress_summary: { type: Type.STRING },
        key_highlights: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        warning_flags: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        recommended_actions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        "health_score",
        "trend_direction",
        "progress_summary",
        "key_highlights",
        "warning_flags",
        "recommended_actions",
      ],
    };

    const promptText = `
    Patient Profile: Age ${age}, Gender ${gender}, Location ${location}, Language: ${language}
    Current Month Entry: ${JSON.stringify(current_record)}
    Previous Monthly History: ${JSON.stringify(previous_records.slice(0, 6))}

    Analyze month-over-month changes in blood pressure, fasting blood sugar, weight/BMI, heart rate, SpO2, and any lab biomarkers.
    Respond in ${language === "bn" ? "Bengali (বাংলা)" : "English"}.
    `;

    const { response } = await generateContentResilient({
      contents: promptText,
      systemInstruction: LONGITUDINAL_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: analysisSchema,
    });

    const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text, {});
    return NextResponse.json(parsed);
  } catch (error: unknown) {
    const payload = extractApiErrorPayload(error, "Failed to process monthly health analysis.");
    return NextResponse.json({ error: payload.error }, { status: payload.status });
  }
}
