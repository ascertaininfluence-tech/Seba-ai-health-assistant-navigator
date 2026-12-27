import { NextRequest, NextResponse } from "next/server";
import { aiClient, extractApiErrorPayload } from "@/lib/geminiServer";

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            "Gemini API key is not configured. Please check Settings > Secrets.",
        },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const audioFile = formData.get("audio");
    const language = formData.get("language") === "en" ? "en" : "bn";

    if (!audioFile || !(audioFile instanceof File)) {
      return NextResponse.json(
        { error: "Audio file is required." },
        { status: 400 }
      );
    }

    const arrayBuffer = await audioFile.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      return NextResponse.json(
        { error: "Recorded audio was empty. Please speak clearly and try again." },
        { status: 400 }
      );
    }

    const base64Audio = Buffer.from(arrayBuffer).toString("base64");
    const rawMime = audioFile.type || "audio/webm";
    const cleanMime = rawMime.split(";")[0].trim() || "audio/webm";

    const promptText =
      language === "bn"
        ? "Transcribe the spoken Bengali (or mixed Bengali/English) health symptom audio accurately into plain text only, without timestamps or extra commentary."
        : "Transcribe the spoken English health symptom audio accurately into plain text only, without timestamps or extra commentary.";

    const response = await aiClient.models.generateContent({
      model: "gemini-3.5-transcribe",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: cleanMime,
              data: base64Audio,
            },
          },
          { text: promptText },
        ],
      },
    });

    const transcript = (response.text || "").trim();
    return NextResponse.json({ transcript });
  } catch (error: unknown) {
    console.error("Audio transcribe error:", error);
    const errPayload = extractApiErrorPayload(
      error,
      "Failed to transcribe audio."
    );
    return NextResponse.json(
      { error: errPayload.error },
      { status: errPayload.status }
    );
  }
}
