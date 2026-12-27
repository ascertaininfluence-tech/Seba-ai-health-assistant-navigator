import { Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { generateContentResilient, extractApiErrorPayload, safeParseGeminiJson } from "@/lib/geminiServer";

const MATERNAL_SYSTEM_INSTRUCTION = `
You are an expert AI Obstetric & Maternal Health Clinical Decision Support Assistant designed for Bangladesh and global maternal safety standards (WHO ANC & Obstetrical Guidelines).
You evaluate the patient's current pregnancy week, trimester, Estimated Due Date (EDD), common pregnancy discomforts, 5 maternal red-flag danger signs, custom symptoms, and optional uploaded Ultrasound / Lab Reports.

Guidelines:
1. Patient Safety First: If ANY maternal danger sign is reported (vaginal bleeding, water breaking, severe headache with blurred vision/pre-eclampsia signs, severe abdominal pain, high fever, reduced fetal movement, severe shortness of breath) OR if an uploaded report shows serious abnormalities (placenta previa, severe oligohydramnios, severe anemia, pre-eclampsia markers), IMMEDIATELY classify urgency_tier as "EMERGENCY_RED_FLAG", set is_red_flag to true, and provide urgent emergency actions advising immediate emergency obstetric hospital evaluation.
2. For mild, expected physiological pregnancy discomforts with NO red flags, classify as "NORMAL_PREGNANCY" or "OBSTETRIC_CONSULT" and provide pregnancy-safe home care tips (avoiding unsafe self-medication or unverified herbs).
3. If an Ultrasound or Lab Report image/PDF is attached, interpret key visible parameters clearly.
4. Respond strictly in Bengali ('bn') if language is 'bn', or English ('en') if language is 'en'.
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
    const age = formData.get("age")?.toString() || "27";
    const location = formData.get("location")?.toString() || "Bangladesh";
    const pregnancyWeek = formData.get("pregnancy_week")?.toString() || "20";
    const trimester = formData.get("trimester")?.toString() || "2nd Trimester";
    const edd = formData.get("edd")?.toString() || "";
    const commonJson = formData.get("common_symptoms")?.toString() || "[]";
    const dangerJson = formData.get("danger_signs")?.toString() || "[]";
    const customSymptom = formData.get("custom_symptom")?.toString() || "";
    const reportFile = formData.get("report_image") as File | null;

    let commonSymptoms: string[] = [];
    let dangerSigns: string[] = [];
    try {
      commonSymptoms = JSON.parse(commonJson);
    } catch {
      commonSymptoms = [];
    }
    try {
      dangerSigns = JSON.parse(dangerJson);
    } catch {
      dangerSigns = [];
    }

    const promptText = `
    Patient Profile: Female, Age ${age}, Location: ${location}, Preferred Language: ${language}
    Pregnancy Status: Week ${pregnancyWeek} (${trimester}), EDD: ${edd || "Not specified"}
    Common Pregnancy Discomforts: ${commonSymptoms.length > 0 ? commonSymptoms.join(", ") : "None selected"}
    Maternal Danger Signs / Red Flags: ${dangerSigns.length > 0 ? dangerSigns.join(", ") : "None selected"}
    Custom Notes / Voice Description: ${customSymptom || "None"}

    Evaluate whether this is a normal pregnancy symptom or an obstetric emergency, interpret any attached ultrasound/lab report, and return safe pregnancy guidance in ${language === "bn" ? "Bengali (বাংলা)" : "English"}.
    `;

    const contents: Array<string | { inlineData: { mimeType: string; data: string } }> = [promptText];

    if (reportFile && reportFile.size > 0) {
      const bytes = await reportFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const base64Data = buffer.toString("base64");
      const mimeType = reportFile.type || "image/jpeg";
      contents.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
    }

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        urgency_tier: {
          type: Type.STRING,
          description: "EMERGENCY_RED_FLAG, OBSTETRIC_CONSULT, or NORMAL_PREGNANCY",
        },
        urgency_title: { type: Type.STRING },
        is_red_flag: { type: Type.BOOLEAN },
        emergency_actions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        clinical_assessment: { type: Type.STRING },
        safe_home_remedies: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        recommended_tests: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        disclaimer: { type: Type.STRING },
      },
      required: [
        "urgency_tier",
        "urgency_title",
        "is_red_flag",
        "emergency_actions",
        "clinical_assessment",
        "safe_home_remedies",
        "recommended_tests",
        "disclaimer",
      ],
    };

    const { response } = await generateContentResilient({
      contents,
      systemInstruction: MATERNAL_SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema,
      enableSearchGrounding: false,
    });

    const parsed = safeParseGeminiJson<Record<string, unknown>>(response.text, {});
    if (!parsed || Object.keys(parsed).length === 0) {
      throw new Error("Empty or malformed JSON received from maternal care model.");
    }
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    return NextResponse.json({
      ...parsed,
      grounding_sources: groundingChunks,
    });
  } catch (error: unknown) {
    const payload = extractApiErrorPayload(error, "Failed to process maternal care analysis.");
    return NextResponse.json({ error: payload.error }, { status: payload.status });
  }
}
