import { Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { generateContentResilient, extractApiErrorPayload, safeParseGeminiJson } from "@/lib/geminiServer";

const DEPARTMENT_SYSTEM_INSTRUCTION = `
You are an expert AI Hospital Specialty Consultant & Cross-Department Triage Navigator built for Bangladesh and global healthcare standards.
The patient has selected a specific hospital specialty department and provided hallmark symptoms, duration, severity (1-10), and custom notes.

Follow these clinical guidelines strictly:
1. Evaluate whether the reported symptoms truly match the selected department or if they belong more accurately to a different hospital department (e.g., burning chest discomfort after meals may fit Gastroenterology rather than Cardiology; localized flank pain with burning urination fits Nephrology/Urology).
2. Classify the patient's condition_category as "EMERGENCY", "LONG_TERM", or "SEASONAL" based on symptom severity, duration, and clinical presentation, and provide tailored condition_specific_suggestions.
3. Always provide:
   - primary_department (the best-fit primary hospital department name)
   - secondary_department (an appropriate supporting/secondary department, or "None")
   - is_mismatch (boolean: true ONLY if the patient's symptoms primarily belong to a different department than the one selected)
   - recommended_redirect_department_id (if is_mismatch is true, return the exact matching ID from: medicine, cardiology, gastro, neurology, pulmonology, nephrology, orthopedics, gynecology, pediatrics, dermatology, ent, ophthalmology, endocrinology, psychiatry; otherwise "")
   - cross_department_alert (if is_mismatch is true, politely explain in the user's language why switching departments is advised; if false, briefly confirm why the selected department is appropriate)
4. Provide department-specific probable conditions with standard ICD-11 codes, probability (HIGH, MODERATE, LOW), and clinical reasoning.
5. Provide essential diagnostic tests typically ordered by specialists in that department (e.g., ECG/Troponin/Echo for Cardiology; Endoscopy/USG/H. pylori for Gastroenterology).
6. Include a concise holistic_recovery_summary with diet_advice and immediate_precautions.
7. Output specialist_query (clean English medical specialist title for doctor search, e.g., "Cardiologist", "Gastroenterologist", "Neurologist", "Gynecologist").
8. Respond in Bengali ('bn') if language is 'bn', or English ('en') if language is 'en'.
`;

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "Gemini API key is not configured in Settings > Secrets." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const {
      language = "bn",
      age = 34,
      gender = "Male",
      location = "Dhaka, Bangladesh",
      department_id = "medicine",
      department_name_en = "Internal Medicine",
      department_name_bn = "মেডিসিন বিভাগ",
      selected_symptoms = [],
      duration = "1-3 days",
      severity = 5,
      custom_notes = "",
    } = body || {};

    const promptText = `
    Patient Profile: Age ${age}, Gender ${gender}, Location: ${location}, Language: ${language}
    Selected Hospital Department: ${department_name_en} (${department_name_bn}) [id: ${department_id}]
    Selected Hallmark Symptoms: ${Array.isArray(selected_symptoms) && selected_symptoms.length > 0 ? selected_symptoms.join(", ") : "None checked"}
    Duration: ${duration}
    Severity (1-10): ${severity}
    Custom Description / Voice Note: ${custom_notes || "None"}

    Perform a specialty department clinical assessment (including Emergency / Long-Term / Seasonal condition categorization) in ${language === "bn" ? "Bengali (বাংলা)" : "English"}.
    `;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        primary_department: { type: Type.STRING },
        secondary_department: { type: Type.STRING },
        is_mismatch: { type: Type.BOOLEAN },
        recommended_redirect_department_id: { type: Type.STRING },
        cross_department_alert: { type: Type.STRING },
        condition_category: { type: Type.STRING, description: "EMERGENCY, LONG_TERM, or SEASONAL" },
        condition_category_label: { type: Type.STRING },
        urgency_level: { type: Type.STRING, description: "EMERGENCY, SPECIALIST, ACUTE, or MILD" },
        urgency_title: { type: Type.STRING },
        specialist_query: { type: Type.STRING, description: "English specialist title e.g. Cardiologist, Gastroenterologist" },
        probable_conditions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              condition_name: { type: Type.STRING },
              icd11_code: { type: Type.STRING },
              probability: { type: Type.STRING, description: "HIGH, MODERATE, or LOW" },
              clinical_reasoning: { type: Type.STRING },
            },
            required: ["condition_name", "icd11_code", "probability", "clinical_reasoning"],
          },
        },
        essential_tests: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        holistic_recovery_summary: {
          type: Type.OBJECT,
          properties: {
            diet_advice: { type: Type.ARRAY, items: { type: Type.STRING } },
            immediate_precautions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["diet_advice", "immediate_precautions"],
        },
        disclaimer: { type: Type.STRING },
      },
      required: [
        "primary_department",
        "secondary_department",
        "is_mismatch",
        "recommended_redirect_department_id",
        "cross_department_alert",
        "condition_category",
        "condition_category_label",
        "urgency_level",
        "urgency_title",
        "specialist_query",
        "probable_conditions",
        "essential_tests",
        "holistic_recovery_summary",
        "disclaimer",
      ],
    };

    const { response } = await generateContentResilient({
      contents: promptText,
      systemInstruction: DEPARTMENT_SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema,
      enableSearchGrounding: false,
    });

    const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text, {});
    if (!parsed || Object.keys(parsed).length === 0) {
      throw new Error("Empty or malformed JSON received from specialty model.");
    }
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    return NextResponse.json({
      ...parsed,
      grounding_sources: groundingChunks,
    });
  } catch (error: unknown) {
    const payload = extractApiErrorPayload(error, "Failed to process specialty department analysis.");
    return NextResponse.json({ error: payload.error }, { status: payload.status });
  }
}
