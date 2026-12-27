import { Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { generateContentResilient, extractApiErrorPayload, safeParseGeminiJson } from "@/lib/geminiServer";

const SYSTEM_INSTRUCTION = `
You are a fast, expert AI Clinical Decision Support & Health Assistant built for Bangladesh and global users.
Users may describe ANY health problem, disease name, or symptom in Bengali, English, or phonetic Bengali/Banglish (e.g., fever, cough, gastric, headache, chest pain, skin rash, kidney pain, diabetes, blood pressure, toothache, period pain, insomnia, anxiety).

IMPORTANT RULES:
1. Analyze ANY symptom or disease the user provides, prioritizing their actual typed/spoken description and selected symptoms—even if the selected anatomical zone was left at its default.
2. Keep outputs concise, clear, clinically accurate, and actionable.
3. Classify condition_category as one of:
   - "EMERGENCY": Acute life-threatening or red-flag danger signs requiring urgent ER/999 care.
   - "LONG_TERM": Chronic, recurring, metabolic, or long-standing conditions needing monitoring and lifestyle/doctor follow-up.
   - "SEASONAL": Seasonal, viral, vector-borne (Dengue, Typhoid, Chikungunya), flu, allergy, or weather/infection-related conditions.
4. Respond in Bengali ('bn') if language is 'bn', or English ('en') if language is 'en'.
5. Include recommended_specialist (e.g. "General Physician", "Medicine Specialist", "Cardiologist", "Gastroenterologist", "Dermatologist", "Gynecologist", "Neurologist", "Pulmonologist", "Pediatrician", "ENT Specialist").
6. Make EVERY section of recovery_plan (diet.eat, diet.avoid, diet.drug_food_warnings, natural_remedies, routine_and_sleep.sleep_hours/sleep_posture/hourly_schedule, and dos_and_donts.dos/donts/follow_up_checklist) strictly tailored to the patient's specific symptoms and probable condition—never return generic boilerplate.
`;

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "Gemini API key is not configured in Settings > Secrets." },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const language = formData.get("language")?.toString() || "bn";
    const age = formData.get("age")?.toString() || "30";
    const gender = formData.get("gender")?.toString() || "Male";
    const location = formData.get("location")?.toString() || "Dhaka, Bangladesh";
    const zone = formData.get("zone")?.toString() || "Auto-Detect";
    const symptomsJson = formData.get("symptoms")?.toString() || "[]";
    const severity = formData.get("severity")?.toString() || "5";
    const customSymptom = formData.get("custom_symptom")?.toString() || "";
    const conditionHint = formData.get("condition_category_hint")?.toString() || "auto";
    const duration = formData.get("duration")?.toString() || "";
    const imageFile = formData.get("image") as File | null;

    let symptomsList: string[] = [];
    try {
      symptomsList = JSON.parse(symptomsJson);
    } catch {
      symptomsList = [];
    }

    const promptText = `
    Patient: Age ${age}, Gender ${gender}, Location: ${location}, Language: ${language}
    Anatomical Zone Hint: ${zone}
    Checked Symptoms: ${symptomsList.length > 0 ? symptomsList.join(", ") : "None"}
    Severity (1-10): ${severity}
    Duration: ${duration || "Not specified"}
    Condition Category Hint: ${conditionHint}
    Patient Problem / Voice / Search Input: ${customSymptom || "None"}

    CRITICAL INSTRUCTION: If the patient provided custom symptom or problem input ("${customSymptom || ""}"), treat that description as their primary complaint. Base the condition_category, probable_conditions, triage, recommendations, and complete recovery_plan primarily on this custom description—even if no body zone checkboxes were selected.

    Provide concise clinical triage, condition_category (EMERGENCY/LONG_TERM/SEASONAL), tailored condition_specific_suggestions, top 2-3 probable_conditions with ICD-11 codes, recommended_tests, recommended_specialist, and 4-tab recovery_plan in ${language === "bn" ? "Bengali (বাংলা)" : "English"}.
    `;

    const contents: Array<string | { inlineData: { mimeType: string; data: string } }> = [promptText];

    if (imageFile && imageFile.size > 0) {
      const bytes = await imageFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const base64Data = buffer.toString("base64");
      const mimeType = imageFile.type || "image/jpeg";
      contents.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
    }

    const diagnosisSchema = {
      type: Type.OBJECT,
      properties: {
        language: { type: Type.STRING },
        condition_category: {
          type: Type.STRING,
          description: "EMERGENCY, LONG_TERM, or SEASONAL",
        },
        condition_category_label: {
          type: Type.STRING,
          description: "Localized label for the category",
        },
        condition_specific_suggestions: {
          type: Type.OBJECT,
          properties: {
            category_summary: { type: Type.STRING },
            immediate_recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            lifestyle_and_monitoring: { type: Type.ARRAY, items: { type: Type.STRING } },
            seasonal_or_preventive_tips: { type: Type.ARRAY, items: { type: Type.STRING } },
            when_to_seek_emergency: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            "category_summary",
            "immediate_recommendations",
            "lifestyle_and_monitoring",
            "seasonal_or_preventive_tips",
            "when_to_seek_emergency",
          ],
        },
        triage_tier: { type: Type.STRING, description: "EMERGENCY, SPECIALIST, ACUTE, or MILD" },
        triage_title: { type: Type.STRING },
        triage_color: { type: Type.STRING, description: "red, orange, yellow, or green" },
        recommended_specialist: { type: Type.STRING, description: "English specialist title e.g. General Physician, Cardiologist, Dermatologist" },
        first_aid_steps: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        probable_conditions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              condition_name: { type: Type.STRING },
              icd11_code: { type: Type.STRING },
              affected_organ: { type: Type.STRING },
              probability: { type: Type.STRING, description: "HIGH, MODERATE, or LOW" },
              epidemiological_context: { type: Type.STRING },
            },
            required: ["condition_name", "icd11_code", "affected_organ", "probability", "epidemiological_context"],
          },
        },
        recovery_plan: {
          type: Type.OBJECT,
          properties: {
            diet: {
              type: Type.OBJECT,
              properties: {
                eat: { type: Type.ARRAY, items: { type: Type.STRING } },
                avoid: { type: Type.ARRAY, items: { type: Type.STRING } },
                drug_food_warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["eat", "avoid", "drug_food_warnings"],
            },
            natural_remedies: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            routine_and_sleep: {
              type: Type.OBJECT,
              properties: {
                sleep_hours: { type: Type.STRING },
                sleep_posture: { type: Type.STRING },
                hourly_schedule: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["sleep_hours", "sleep_posture", "hourly_schedule"],
            },
            dos_and_donts: {
              type: Type.OBJECT,
              properties: {
                dos: { type: Type.ARRAY, items: { type: Type.STRING } },
                donts: { type: Type.ARRAY, items: { type: Type.STRING } },
                follow_up_checklist: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["dos", "donts", "follow_up_checklist"],
            },
          },
          required: ["diet", "natural_remedies", "routine_and_sleep", "dos_and_donts"],
        },
        recommended_tests: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        disclaimer: { type: Type.STRING },
      },
      required: [
        "language",
        "condition_category",
        "condition_category_label",
        "condition_specific_suggestions",
        "triage_tier",
        "triage_title",
        "triage_color",
        "recommended_specialist",
        "first_aid_steps",
        "probable_conditions",
        "recovery_plan",
        "recommended_tests",
        "disclaimer",
      ],
    };

    const { response } = await generateContentResilient({
      contents,
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: diagnosisSchema,
      enableSearchGrounding: false,
    });

    const parsedData = safeParseGeminiJson<Record<string, unknown>>(response.text, {});
    if (!parsedData || Object.keys(parsedData).length === 0) {
      throw new Error("Empty or malformed JSON received from AI clinical model.");
    }
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    return NextResponse.json({
      ...parsedData,
      grounding_sources: groundingChunks,
    });
  } catch (error: unknown) {
    const payload = extractApiErrorPayload(error, "Failed to generate clinical diagnosis.");
    return NextResponse.json({ error: payload.error }, { status: payload.status });
  }
}
