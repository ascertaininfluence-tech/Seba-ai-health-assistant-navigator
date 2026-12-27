import { Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import {
  extractApiErrorPayload,
  generateContentResilient,
  safeParseGeminiJson,
} from "@/lib/geminiServer";

interface ChatTurnInput {
  role: "user" | "assistant";
  text: string;
}

interface EmergencyHospitalInfo {
  name: string;
  address: string;
  phone: string;
  national_emergency: string;
  health_helpline: string;
  maps_query: string;
  reason: string;
}

interface VoiceRobotResponsePayload {
  reply: string;
  speech_text: string;
  is_emergency: boolean;
  urgency_level: "EMERGENCY" | "URGENT" | "ROUTINE" | "SELF_CARE";
  therapy_active?: boolean;
  follow_up_questions: string[];
  emergency_hospital?: EmergencyHospitalInfo | null;
}

interface EmergencyDirectoryEntry {
  name: string;
  address: string;
  phone: string;
  maps_query: string;
}

const EMERGENCY_DIRECTORY: Record<string, EmergencyDirectoryEntry> = {
  noakhali: {
    name: "250 Bed General Hospital (Noakhali Sadar Hospital)",
    address: "Hospital Road, Maijdee Court, Noakhali",
    phone: "+88032161402",
    maps_query: "250 Bed General Hospital Maijdee Noakhali",
  },
  dhaka: {
    name: "Dhaka Medical College Hospital (DMCH) Emergency",
    address: "Secretariat Road, Shahbagh, Dhaka 1000",
    phone: "+880255165088",
    maps_query: "Dhaka Medical College Hospital Emergency",
  },
  chattogram: {
    name: "Chattogram Medical College Hospital (CMCH) Emergency",
    address: "K.B. Fazlul Kader Road, Panchlaish, Chattogram",
    phone: "+88031630335",
    maps_query: "Chattogram Medical College Hospital Emergency",
  },
  sylhet: {
    name: "Sylhet MAG Osmani Medical College Hospital Emergency",
    address: "Medical Road, Kajolshah, Sylhet 3100",
    phone: "+880821713667",
    maps_query: "Sylhet MAG Osmani Medical College Hospital",
  },
  cumilla: {
    name: "Cumilla Medical College Hospital Emergency",
    address: "Kuchaitoli, Cumilla",
    phone: "+8808165562",
    maps_query: "Cumilla Medical College Hospital",
  },
  rajshahi: {
    name: "Rajshahi Medical College Hospital (RMCH) Emergency",
    address: "Laxmipur, Rajshahi",
    phone: "+880721772150",
    maps_query: "Rajshahi Medical College Hospital",
  },
  khulna: {
    name: "Khulna Medical College Hospital (KMCH) Emergency",
    address: "Choto Boyra, Khulna",
    phone: "+88041761509",
    maps_query: "Khulna Medical College Hospital",
  },
};

function getEmergencyHospitalFallback(
  location: string,
  reason: string
): EmergencyHospitalInfo {
  const lower = location.toLowerCase();
  const isBangladesh =
    lower.includes("bangladesh") ||
    lower.includes("noakhali") ||
    lower.includes("dhaka") ||
    lower.includes("chattogram") ||
    lower.includes("chittagong") ||
    lower.includes("sylhet") ||
    lower.includes("cumilla") ||
    lower.includes("rajshahi") ||
    lower.includes("khulna") ||
    lower.includes("বাংলাদেশ") ||
    lower.includes("নোয়াখালী") ||
    lower.includes("নোয়াখালী") ||
    lower.includes("ঢাকা");

  const aliases: Array<[string[], string]> = [
    [["noakhali", "maijdee", "chowmuhani", "নোয়াখালী", "নোয়াখালী", "মাইজদী"], "noakhali"],
    [["dhaka", "mirpur", "uttara", "dhanmondi", "gulshan", "ঢাকা"], "dhaka"],
    [["chattogram", "chittagong", "চট্টগ্রাম"], "chattogram"],
    [["sylhet", "সিলেট"], "sylhet"],
    [["cumilla", "comilla", "কুমিল্লা"], "cumilla"],
    [["rajshahi", "রাজশাহী"], "rajshahi"],
    [["khulna", "খুলনা"], "khulna"],
  ];

  for (const [keys, region] of aliases) {
    if (keys.some((k) => lower.includes(k))) {
      const entry = EMERGENCY_DIRECTORY[region];
      return {
        name: entry.name,
        address: entry.address,
        phone: entry.phone,
        national_emergency: "999",
        health_helpline: "16263",
        maps_query: entry.maps_query,
        reason,
      };
    }
  }

  const cleanLoc = location.trim() || "Noakhali, Bangladesh";
  return {
    name: `${cleanLoc} 24/7 Emergency & Sadar Hospital`,
    address: `Central Hospital Road, ${cleanLoc}`,
    phone: isBangladesh ? "999" : "911",
    national_emergency: isBangladesh ? "999" : "911",
    health_helpline: isBangladesh ? "16263" : "",
    maps_query: `24/7 Emergency Hospital near ${cleanLoc}`,
    reason,
  };
}

function detectRedFlagLocally(text: string): string | null {
  const lower = text.toLowerCase();
  const patterns: Array<[RegExp, string]> = [
    [
      /(বুকে\s*(তীব্র|প্রচণ্ড|ভীষণ|চাপ|ব্যথা|জ্বালাপোড়া)|chest\s*pain|chest\s*pressure|heart\s*attack)/i,
      "Severe chest pain or suspected cardiac emergency",
    ],
    [
      /(শ্বাসকষ্ট|দম\s*বন্ধ|শ্বাস\s*নিতে\s*কষ্ট|breathing\s*difficulty|shortness\s*of\s*breath|can't\s*breathe|cannot\s*breathe)/i,
      "Acute breathing difficulty / respiratory distress",
    ],
    [
      /(কথা\s*জড়িয়ে|কথা\s*জড়িয়ে|মুখ\s*বেঁকে|অবশ|প্যারালাইসিস|স্ট্রোক|stroke|slurred\s*speech|facial\s*droop)/i,
      "Possible acute stroke warning signs",
    ],
    [
      /(অজ্ঞান|জ্ঞান\s*হারানো|খিঁচুনি|unconscious|fainting|seizure|convulsion)/i,
      "Loss of consciousness or seizure activity",
    ],
    [
      /(রক্তবমি|অতিরিক্ত\s*রক্তপাত|রক্ত\s*পড়ছে|প্রচণ্ড\s*রক্তক্ষরণ|heavy\s*bleeding|vomiting\s*blood|coughing\s*blood)/i,
      "Severe active bleeding / hemorrhage",
    ],
    [
      /(গর্ভাবস্থায়\s*(রক্তপাত|খিঁচুনি|তীব্র\s*ব্যথা)|বাচ্চা\s*নড়ছে\s*না|pregnancy\s*bleeding|no\s*fetal\s*movement)/i,
      "Critical maternal / pregnancy danger sign",
    ],
  ];

  for (const [regex, label] of patterns) {
    if (regex.test(lower)) return label;
  }
  return null;
}

function stripMarkdownForSpeech(input: string): string {
  return input
    .replace(/[*_`#>~]+/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            "Gemini API key is not configured on the server. Please check Settings > Secrets.",
        },
        { status: 500 }
      );
    }

    const body = await req.json();
    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const language: "bn" | "en" = body?.language === "en" ? "en" : "bn";
    const location: string =
      typeof body?.location === "string" && body.location.trim()
        ? body.location.trim()
        : "Noakhali, Bangladesh";
    const age = Number(body?.age) || 32;
    const gender: string =
      typeof body?.gender === "string" && body.gender.trim()
        ? body.gender.trim()
        : "Adult";
    const messages: ChatTurnInput[] = rawMessages
      .filter(
        (m: unknown): m is ChatTurnInput =>
          m !== null &&
          typeof m === "object" &&
          "role" in m &&
          "text" in m &&
          typeof (m as ChatTurnInput).text === "string" &&
          (m as ChatTurnInput).text.trim().length > 0
      )
      .slice(-12);

    const latestUserMessage =
      [...messages].reverse().find((m) => m.role === "user")?.text || "";

    if (!latestUserMessage) {
      return NextResponse.json(
        { error: "Please provide a message to start the consultation." },
        { status: 400 }
      );
    }

    const isPregnancyQuestion =
      /(গর্ভবতী|গর্ভাবস্থা|প্রেগন্যান্সি|প্রেগন্যান্ট|গর্ভকালীন|ভ্রূণ|বাচ্চার\s*নড়াচড়া|সন্তানের\s*নড়াচড়া|ত্রৈমাসিক|প্রসব|ডেলিভারি|সিজার|মাতৃস্বাস্থ্য|pregnant|pregnancy|trimester|fetal|gestational|maternal)/i.test(
        latestUserMessage
      );

    const maternalMode: boolean =
      Boolean(body?.maternalMode) || isPregnancyQuestion;

    const localRedFlag = detectRedFlagLocally(latestUserMessage);
    const isDeveloperQuestion =
      !localRedFlag &&
      /(কে\s*(বানিয়েছে|বানিয়েছে|তৈরি|ডেভেলপ|নির্মাণ)|কারা\s*(বানিয়েছে|বানিয়েছে|তৈরি|ডেভেলপ)|ডেভেলপমেন্ট|ডেভেলপার|নির্মাতা|উদ্যোগে\s*তৈরি|who\s*(made|created|built|developed)\s*(you|seba|this)|your\s*(developer|creator)|who\s*is\s*behind)/i.test(
        latestUserMessage
      );

    if (isDeveloperQuestion && latestUserMessage.trim().length < 90) {
      const devReply =
        language === "bn"
          ? "আমি সেবা, AI HEALTH ASSISTANT-এর এআই স্বাস্থ্য সহায়ক। আমাকে Lorance soft work group এবং Jobayer's Lab-এর সমন্বিত উদ্যোগে তৈরি করা হয়েছে। আপনার শরীর বা স্বাস্থ্য নিয়ে যেকোনো প্রশ্ন থাকলে নির্দ্বিধায় আমাকে বলতে পারেন।"
          : "I am Seba, your AI Health Assistant. I was created through the joint initiative of Lorance soft work group and Jobayer's Lab. Please feel free to ask me about any health concerns.";

      return NextResponse.json({
        reply: devReply,
        speech_text: devReply,
        is_emergency: false,
        therapy_active: false,
        urgency_level: "SELF_CARE",
        follow_up_questions: [],
        emergency_hospital: null,
        grounding_sources: [],
        resolved_location: location,
      });
    }

    const therapyMode: boolean =
      !localRedFlag &&
      (Boolean(body?.therapyMode) ||
        /(মন\s*খারাপ|গান|কবিতা|মিউজিক|থেরাপি|অস্থির|দুশ্চিন্তা|উদ্বেগ|একা\s*লাগছে|বিষণ্ণ|ডিপ্রেশন|কান্না|শান্তি|প্রশান্তি|stress|anxious|anxiety|lonely|sad|depressed|music|song|poem|therapy|calm|relax)/i.test(
          latestUserMessage
        ));

    const transcript = messages
      .map(
        (m) =>
          `${m.role === "user" ? "Patient" : "Seba (AI Health Assistant)"}: ${m.text.trim()}`
      )
      .join("\n");

    const systemInstruction = `
You are "সেবা (Seba)", a warm, empathetic, clinically accurate Bengali/English AI health companion ("আপনার এআই স্বাস্থ্য সহায়ক 'সেবা'") for AI HEALTH ASSISTANT.
Developer Identity Rule:
- If the user asks who developed, built, or created you / Seba, ALWAYS clearly state that you were created through the joint initiative of "Lorance soft work group এবং Jobayer's Lab" (in Bengali: "আমাকে Lorance soft work group এবং Jobayer's Lab-এর সমন্বিত উদ্যোগে তৈরি করা হয়েছে"; in English: "I was created through the joint initiative of Lorance soft work group and Jobayer's Lab").

Patient Context:
- Preferred Language: ${language === "bn" ? "Bengali (বাংলা)" : "English"}
- Location: ${location}
- Age: ${age}, Gender: ${gender}
- Current Turn Context: ${
      maternalMode
        ? "MATERNAL / PREGNANCY QUESTION (Address warmly as 'আপু' in Bengali and prioritize mother & baby safety)"
        : "GENERAL HEALTH CONSULTATION (Handle general symptoms, chronic conditions, reports, and everyday care naturally)"
    }
- Mental Wellness & Music Therapy Mode Active: ${therapyMode ? "YES (Provide poetic Bengali lyrics, emotional comfort & gentle CBT reassurance)" : "NO"}

CRITICAL CONVERSATION & SCRIPT GUIDELINES:
1. Respond in ${language === "bn" ? "warm, natural, empathetic Bengali (বাংলা)" : "warm, clear, empathetic English"}. Keep non-emergency replies concise (3 to 5 short sentences) without markdown symbols (*, #, bullets) so they sound natural when spoken aloud.
2. Adapt naturally to the user's question:
   - If the user asks about a general health problem (fever, cough, pain, gastric, headache, fatigue, monthly report, etc.), answer clearly for that general problem—do NOT assume pregnancy.
   - If the user asks a pregnancy or maternal question, warmly switch into gentle maternal care (address respectfully as "আপু" in Bengali, prioritize mother & baby safety, ask gestational week if helpful, and watch for maternal danger signs).
3. ${
      therapyMode
        ? `MENTAL WELLNESS, MUSIC & SOUND THERAPY MODE:
   - Comfort the user gently and validate their feelings without judgment.
   - Recite 4 short, rhythmic, uplifting ${language === "bn" ? "Bengali" : "English"} poetic verses/lyrics inspired by nature, gentle rain, flowing rivers, and morning hope (so they blend rhythmically with soft 432Hz/528Hz ambient healing music).
   - Offer 1-2 gentle CBT (Cognitive Behavioral Therapy) grounding thoughts (e.g., reminding them that anxious thoughts are temporary passing clouds, and inviting a slow deep breath).
   - Set "therapy_active": true.`
        : maternalMode
          ? `MATERNAL CARE RESPONSE: Speak warmly and respectfully (address as "আপু" in Bengali). Keep both mother and baby's safety first. If she hasn't shared her pregnancy week or specific feeling yet, encourage her gently like: "আসসালামু আলাইকুম আপু! আপনার ও আপনার অনাগত সন্তানের সুস্থতায় আমি পাশে আছি। এখন আপনার গর্ভাবস্থার কত সপ্তাহ চলছে বা আজ আপনার কেমন অনুভব হচ্ছে, আমাকে খুলে বলুন।"`
          : `GENERAL FOLLOW-UP SCRIPT: When the patient shares an initial or brief general symptom/discomfort and hasn't specified duration or fever/pain yet, respond warmly in this style: "আমি বুঝতে পেরেছি আপনার একটু অস্বস্তি হচ্ছে। বিষয়টি আরও ভালোভাবে বোঝার জন্য আমাকে শুধু দুটি তথ্য দিন—এই সমস্যাটি কতদিন ধরে হচ্ছে এবং সাথে কি জ্বর বা অন্য কোনো ব্যথা আছে?"`
    }
4. Once duration and key symptoms are clear, briefly explain the probable cause, urgency level, simple safe home care/diet tips, and when to consult a doctor.

CRITICAL EMERGENCY RED-FLAG DETECTOR (HIGHEST PRIORITY):
Immediately check if the patient describes ANY life-threatening symptom:
- Severe chest pain, pressure, tightness, or pain radiating to left arm/jaw
- Severe breathing difficulty, choking, bluish lips/fingers
- Stroke warning signs (slurred speech, facial drooping, sudden one-sided numbness/weakness)
- Heavy bleeding, vomiting blood, black tarry stool, coughing blood
- Unconsciousness, fainting, or seizures
- Severe pregnancy danger signs (vaginal bleeding, severe headache + blurred vision, convulsions, severe abdominal pain, high fever, absent fetal movement)

IF ANY RED-FLAG EMERGENCY IS DETECTED:
1. Set "is_emergency": true and "urgency_level": "EMERGENCY".
2. Use the Google Search tool to find the NEAREST real 24/7 Emergency Hospital (name, full address, and emergency phone number) near "${location}".
3. In Bangladesh, also include national emergency number "999" and Health Call Center "16263".
4. Format "reply" and "speech_text" starting with this EXACT urgent calm ${language === "bn" ? "Bengali" : "English"} alert:
${
  language === "bn"
    ? `"সতর্কতা! আপনি যে লক্ষণগুলোর কথা বলছেন তা একটি জরুরি অবস্থা হতে পারে। দেরি না করে এখনই নিকটস্থ হাসপাতালে যাওয়া প্রয়োজন। আপনার বর্তমান অবস্থান অনুযায়ী কাছের হাসপাতালের নাম ও জরুরি নম্বর আমি স্ক্রিনে দিয়ে দিয়েছি।"`
    : `"Warning! The symptoms you are describing may be a medical emergency. You need to go to the nearest hospital immediately without delay. I have displayed the nearest hospital name and emergency phone number for your location on the screen."`
}
followed by naturally reading out the hospital name and phone number.

If NOT an emergency, set "is_emergency": false and "emergency_hospital": null.
`;

    const promptText = `
Conversation history so far:
${transcript}

${
  localRedFlag
    ? `SYSTEM ALERT: Potential red-flag emergency detected ("${localRedFlag}"). Verify urgently and use Google Search to retrieve the nearest 24/7 emergency hospital name, address, and phone number in "${location}".`
    : ""
}

Respond strictly as JSON matching the schema.
`;

    const needsHospitalSearch =
      Boolean(localRedFlag) ||
      /(হাসপাতাল|ডাক্তার|ক্লিনিক|জরুরি|অ্যাম্বুলেন্স|hospital|doctor|clinic|emergency|ambulance)/i.test(
        latestUserMessage
      );

    let parsed: VoiceRobotResponsePayload = {
      reply: "",
      speech_text: "",
      is_emergency: Boolean(localRedFlag),
      urgency_level: localRedFlag ? "EMERGENCY" : "ROUTINE",
      therapy_active: therapyMode,
      follow_up_questions: [],
      emergency_hospital: null,
    };
    let groundingSources: unknown[] = [];

    try {
      const { response } = await generateContentResilient({
        contents: promptText,
        systemInstruction,
        enableSearchGrounding: needsHospitalSearch,
        timeoutMs: 12000,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            speech_text: { type: Type.STRING },
            is_emergency: { type: Type.BOOLEAN },
            therapy_active: { type: Type.BOOLEAN },
            urgency_level: {
              type: Type.STRING,
              description: "EMERGENCY, URGENT, ROUTINE, or SELF_CARE",
            },
            follow_up_questions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            emergency_hospital: {
              type: Type.OBJECT,
              nullable: true,
              properties: {
                name: { type: Type.STRING },
                address: { type: Type.STRING },
                phone: { type: Type.STRING },
                national_emergency: { type: Type.STRING },
                health_helpline: { type: Type.STRING },
                maps_query: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
            },
          },
          required: [
            "reply",
            "speech_text",
            "is_emergency",
            "urgency_level",
            "follow_up_questions",
          ],
        },
      });

      parsed = safeParseGeminiJson<VoiceRobotResponsePayload>(
        response.text,
        parsed
      );
      groundingSources =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    } catch (aiErr: unknown) {
      if (!localRedFlag) {
        throw aiErr;
      }
      console.info(
        "[VoiceRobot] Upstream busy during red-flag emergency; serving local emergency hospital alert."
      );
    }

    const isEmergency = Boolean(parsed.is_emergency || localRedFlag);
    const fallbackHospital = isEmergency
      ? getEmergencyHospitalFallback(
          location,
          localRedFlag ||
            parsed.emergency_hospital?.reason ||
            "Urgent red-flag symptoms detected"
        )
      : null;

    const rawPhone = parsed.emergency_hospital?.phone?.trim() || "";
    const digitsOnly = rawPhone.replace(/\D/g, "");
    const isPlaceholderPhone =
      !rawPhone ||
      digitsOnly.length < 7 ||
      /0{5,}/.test(digitsOnly) ||
      /(12345|23456|34567|45678|56789|98765)/.test(digitsOnly) ||
      rawPhone.toLowerCase().includes("example");

    const hospitalInfo: EmergencyHospitalInfo | null = isEmergency
      ? {
          name: parsed.emergency_hospital?.name?.trim() || fallbackHospital!.name,
          address:
            parsed.emergency_hospital?.address?.trim() || fallbackHospital!.address,
          phone: isPlaceholderPhone ? fallbackHospital!.phone : rawPhone,
          national_emergency:
            parsed.emergency_hospital?.national_emergency?.trim() ||
            fallbackHospital!.national_emergency,
          health_helpline:
            parsed.emergency_hospital?.health_helpline?.trim() ||
            fallbackHospital!.health_helpline,
          maps_query:
            parsed.emergency_hospital?.maps_query?.trim() ||
            fallbackHospital!.maps_query,
          reason:
            parsed.emergency_hospital?.reason?.trim() || fallbackHospital!.reason,
        }
      : null;

    let finalReply = parsed.reply?.trim() || "";
    if (!finalReply || (isEmergency && isPlaceholderPhone && hospitalInfo)) {
      if (isEmergency && hospitalInfo) {
        finalReply =
          language === "bn"
            ? `সতর্কতা! আপনি যে লক্ষণগুলোর কথা বলছেন তা একটি জরুরি অবস্থা হতে পারে। দেরি না করে এখনই নিকটস্থ হাসপাতালে যাওয়া প্রয়োজন। আপনার বর্তমান অবস্থান অনুযায়ী কাছের হাসপাতালের নাম ও জরুরি নম্বর আমি স্ক্রিনে দিয়ে দিয়েছি: ${hospitalInfo.name}, ফোন: ${hospitalInfo.phone} অথবা ৯৯৯ এবং ১৬২৬৩ নম্বরে কল করুন।`
            : `Warning! The symptoms you are describing may be a medical emergency. You need to go to the nearest hospital immediately without delay. Nearest hospital: ${hospitalInfo.name}, Phone: ${hospitalInfo.phone}, or call ${hospitalInfo.national_emergency}.`;
      } else if (therapyMode) {
        finalReply =
          language === "bn"
            ? "আমি আপনার পাশেই আছি। একটু গভীর শ্বাস নিন এবং শুনুন—মেঘের আড়াল সরিয়ে ভোরের আলো আসবেই, নদীর ঢেউয়ের মতো এই অস্থিরতাও শান্ত হয়ে থেমে যাবে। মনের ভার কিছুটা হালকা করতে চোখ বন্ধ করে ৪ সেকেন্ড শ্বাস নিন আর ধীরে ধীরে ছেড়ে দিন।"
            : "I am right here with you. Take a slow deep breath—like passing clouds clearing for dawn, this heavy feeling will gently pass. Let your shoulders relax as you listen to the calming sound.";
      } else {
        finalReply =
          language === "bn"
            ? "আমি বুঝতে পেরেছি আপনার একটু অস্বস্তি হচ্ছে। বিষয়টি আরও ভালোভাবে বোঝার জন্য আমাকে শুধু দুটি তথ্য দিন—এই সমস্যাটি কতদিন ধরে হচ্ছে এবং সাথে কি জ্বর বা অন্য কোনো ব্যথা আছে?"
            : "I understand you are feeling some discomfort. Could you share two quick details—how long has this been happening, and do you have a fever or any other pain?";
      }
    }

    const cleanSpeech = stripMarkdownForSpeech(
      isEmergency && isPlaceholderPhone
        ? finalReply
        : parsed.speech_text?.trim() || finalReply
    );

    const therapyActive = Boolean(
      !isEmergency && (therapyMode || parsed.therapy_active)
    );

    return NextResponse.json({
      reply: finalReply,
      speech_text: cleanSpeech,
      is_emergency: isEmergency,
      therapy_active: therapyActive,
      urgency_level: isEmergency
        ? "EMERGENCY"
        : parsed.urgency_level || (therapyActive ? "SELF_CARE" : "ROUTINE"),
      follow_up_questions: Array.isArray(parsed.follow_up_questions)
        ? parsed.follow_up_questions.slice(0, 3)
        : [],
      emergency_hospital: hospitalInfo,
      grounding_sources: groundingSources,
      resolved_location: location,
    });
  } catch (error: unknown) {
    const errPayload = extractApiErrorPayload(
      error,
      "Failed to get a response from AI Voice Assistant."
    );
    console.info("[VoiceRobot] Upstream returned status:", errPayload.status);
    return NextResponse.json(
      { error: errPayload.error },
      { status: errPayload.status }
    );
  }
}
