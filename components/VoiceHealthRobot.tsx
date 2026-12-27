'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bot,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  X,
  PhoneCall,
  MapPin,
  ShieldAlert,
  RotateCcw,
  ExternalLink,
  AlertTriangle,
  Sparkles,
  Loader2,
  Baby,
  Music,
  Play,
  Square,
  Wind
} from 'lucide-react';
import { ambientSoundEngine } from '@/lib/ambientSoundEngine';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  0: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

export interface EmergencyHospitalCardData {
  name: string;
  address: string;
  phone: string;
  national_emergency: string;
  health_helpline?: string;
  maps_query: string;
  reason?: string;
}

interface GroundingSourceItem {
  web?: {
    uri?: string;
    title?: string;
  };
}

interface RobotChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  speechText?: string;
  welcomeVariant?: 'general' | 'maternal';
  isEmergency?: boolean;
  urgencyLevel?: string;
  followUpQuestions?: string[];
  emergencyHospital?: EmergencyHospitalCardData | null;
  groundingSources?: GroundingSourceItem[];
  timestamp: string;
}

type RobotVisualState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface VoiceHealthRobotProps {
  language: 'bn' | 'en';
  location: string;
  age: number;
  gender: string;
  defaultMaternalMode?: boolean;
}

const GENERAL_WELCOME_BN =
  'আসসালামু আলাইকুম! আমি আপনার এআই স্বাস্থ্য সহায়ক \'সেবা\'। আপনার শরীর ও মনের যেকোনো সমস্যার কথা আমাকে নির্দ্বিধায় গল্পের মতো খুলে বলতে পারেন। বলুন, আজ আমি আপনাকে কীভাবে সাহায্য করতে পারি? আপনি কি কোনো শারীরিক উপসর্গ নিয়ে জানতে চাচ্ছেন, নাকি আপনার মাসিক হেলথ রিপোর্ট বা প্রেগন্যান্সি বিষয়ে পরামর্শ চান?';

const GENERAL_WELCOME_EN =
  'Assalamu Alaikum! I am "Seba", your AI health assistant. Feel free to share any physical or mental health concerns with me openly like a story. How can I help you today—would you like to ask about physical symptoms, your monthly health report, or pregnancy advice?';

const MATERNAL_WELCOME_BN =
  'আসসালামু আলাইকুম আপু! আপনার ও আপনার অনাগত সন্তানের সুস্থতায় আমি পাশে আছি। এখন আপনার গর্ভাবস্থার কত সপ্তাহ চলছে বা আজ আপনার কেমন অনুভব হচ্ছে, আমাকে খুলে বলুন।';

const MATERNAL_WELCOME_EN =
  'Assalamu Alaikum! I am "Seba", right beside you for the health of you and your baby. Please tell me how many weeks along you are or how you are feeling today.';

function getWelcomeScript(language: 'bn' | 'en', isMaternal: boolean): string {
  if (isMaternal) {
    return language === 'bn' ? MATERNAL_WELCOME_BN : MATERNAL_WELCOME_EN;
  }
  return language === 'bn' ? GENERAL_WELCOME_BN : GENERAL_WELCOME_EN;
}

const GUIDED_CALM_STEPS: Array<{ bn: string; en: string }> = [
  {
    bn: 'ধাপ ১/৪ · গভীর শ্বাস: চোখ দুটি আলতো করে বন্ধ করুন। কাঁধ দুটি শিথিল করুন। এবার নাক দিয়ে ধীরে ধীরে ৪ সেকেন্ড ধরে গভীর শ্বাস নিন।',
    en: 'Step 1/4 · Deep Breath: Gently close your eyes and relax your shoulders. Breathe in slowly through your nose for 4 seconds.',
  },
  {
    bn: 'ধাপ ২/৪ · প্রশান্ত নিঃশ্বাস: ২ সেকেন্ড শ্বাস ধরে রেখে মুখ দিয়ে ৬ সেকেন্ড ধরে ধীরে ধীরে ছেড়ে দিন। ভাবুন সব দুশ্চিন্তা বেরিয়ে যাচ্ছে।',
    en: 'Step 2/4 · Release: Hold gently for 2 seconds, then exhale slowly for 6 seconds, letting tension float away.',
  },
  {
    bn: 'ধাপ ৩/৪ · প্রকৃতির সুর: কল্পনা করুন আপনি শান্ত নদীর পাড়ে বসে আছেন, চারদিকে মৃদু বৃষ্টির শব্দ। ৪৩২ হার্জের সুরে মনকে ভাসিয়ে দিন।',
    en: 'Step 3/4 · Nature Calm: Picture yourself beside a quiet river in soft rain, surrounded by gentle 432Hz harmony.',
  },
  {
    bn: 'ধাপ ৪/৪ · আশ্বাস: মনে মনে বলুন—"আমি নিরাপদ, আমি শান্ত, এবং এই কঠিন সময়টিও কেটে যাবে।" ধীরে ধীরে চোখ খুলুন।',
    en: 'Step 4/4 · Grounding: Tell yourself quietly—"I am safe, I am calm, and this too shall pass." Slowly open your eyes.',
  },
];

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function stripMarkdownSymbols(text: string): string {
  return text
    .replace(/[*_`#>~]+/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^+\d]/g, '');
  return cleaned ? `tel:${cleaned}` : 'tel:999';
}

export default function VoiceHealthRobot({
  language,
  location,
  age,
  gender,
  defaultMaternalMode = false,
}: VoiceHealthRobotProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [maternalMode, setMaternalMode] = useState<boolean>(defaultMaternalMode);
  const [therapyMode, setTherapyMode] = useState<boolean>(false);
  const [ambientPlaying, setAmbientPlaying] = useState<boolean>(false);
  const [ambientVolume, setAmbientVolume] = useState<number>(0.35);
  const [guidedCalmSecondsLeft, setGuidedCalmSecondsLeft] = useState<number | null>(null);
  const [robotState, setRobotState] = useState<RobotVisualState>('idle');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [emergencyActive, setEmergencyActive] = useState<boolean>(false);
  const [textInput, setTextInput] = useState<string>('');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [micPermissionBlocked, setMicPermissionBlocked] = useState<boolean>(false);
  const [canRetryLast, setCanRetryLast] = useState<boolean>(false);
  const [standaloneUrl, setStandaloneUrl] = useState<string>('');
  const [messages, setMessages] = useState<RobotChatMessage[]>(() => [
    {
      id: 'welcome_1',
      role: 'assistant',
      welcomeVariant: defaultMaternalMode ? 'maternal' : 'general',
      text: getWelcomeScript(language, defaultMaternalMode),
      timestamp: '',
    },
  ]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const lastSubmittedHistoryRef = useRef<RobotChatMessage[] | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const guidedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isSendingRef = useRef<boolean>(false);
  const isMutedRef = useRef<boolean>(isMuted);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setStandaloneUrl(window.location.href);
    }
  }, []);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    setMaternalMode(defaultMaternalMode);
    setMessages((prev) => {
      if (prev.length === 1 && prev[0]?.welcomeVariant) {
        const nextVariant = defaultMaternalMode ? 'maternal' : 'general';
        return [
          {
            ...prev[0],
            welcomeVariant: nextVariant,
            text: getWelcomeScript(language, defaultMaternalMode),
          },
        ];
      }
      return prev;
    });
  }, [defaultMaternalMode, language]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, robotState]);

  const stopSpeechOutput = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speechSynthesis cancel errors
    }
    setRobotState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore recognition stop error
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore MediaRecorder stop error
      }
    }
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      } catch {
        // Ignore stream cleanup
      }
      mediaStreamRef.current = null;
    }
    setInterimTranscript('');
    setRobotState((prev) => (prev === 'listening' ? 'idle' : prev));
  }, []);

  useEffect(() => {
    return () => {
      if (guidedIntervalRef.current) {
        clearInterval(guidedIntervalRef.current);
        guidedIntervalRef.current = null;
      }
      ambientSoundEngine.stop();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (mediaStreamRef.current) {
        try {
          mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        } catch {
          // Ignore cleanup errors
        }
      }
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const speakRobotReply = useCallback(
    (rawText: string) => {
      if (isMutedRef.current) {
        setRobotState('idle');
        return;
      }
      const cleanText = stripMarkdownSymbols(rawText);
      if (!cleanText) {
        setRobotState('idle');
        return;
      }

      try {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          setRobotState('idle');
          return;
        }
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleanText);
        const targetLang = language === 'bn' ? 'bn-BD' : 'en-US';
        utterance.lang = targetLang;
        utterance.rate = 0.98;
        utterance.pitch = 1.0;

        try {
          const voices = window.speechSynthesis.getVoices();
          const preferredVoice =
            voices.find((v) => v.lang.toLowerCase().startsWith(language === 'bn' ? 'bn' : 'en')) ||
            null;
          if (preferredVoice) {
            utterance.voice = preferredVoice;
          }
        } catch {
          // Proceed with default voice if getVoices fails
        }

        utterance.onstart = () => setRobotState('speaking');
        utterance.onend = () => setRobotState('idle');
        utterance.onerror = () => setRobotState('idle');

        setRobotState('speaking');
        window.speechSynthesis.speak(utterance);
      } catch {
        setRobotState('idle');
      }
    },
    [language]
  );

  const dispatchHistoryToRobot = useCallback(
    async (historyToSend: RobotChatMessage[], forceTherapy?: boolean) => {
      lastSubmittedHistoryRef.current = historyToSend;
      setCanRetryLast(false);
      setRobotState('thinking');

      try {
        const requestPayload = JSON.stringify({
          messages: historyToSend.map((m) => ({ role: m.role, text: m.text })),
          language,
          location: location.trim() || 'Noakhali, Bangladesh',
          age,
          gender,
          maternalMode,
          therapyMode: forceTherapy ?? therapyMode,
        });

        let res = await fetch('/api/voice-robot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestPayload,
        });

        // One-time automatic backoff retry on transient 503 high demand
        if (res.status === 503) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
          res = await fetch('/api/voice-robot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: requestPayload,
          });
        }

        const rawText = await res.text();
        let data: Record<string, unknown> = {};
        try {
          data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
        } catch {
          throw new Error('Invalid server response');
        }

        if (!res.ok) {
          if (res.status === 429) {
            throw new Error(
              language === 'bn'
                ? 'ফ্রি টিয়ারের দৈনিক AI কোটা সীমা পূর্ণ হয়েছে (429)। বেশি কোটার জন্য Settings > Secrets থেকে বিলিং-সক্রিয় API Key নির্বাচন করুন।'
                : 'Daily free-tier AI quota exceeded (429). Please select a billing-enabled API key in Settings > Secrets to increase quota.'
            );
          }
          if (res.status === 503) {
            setCanRetryLast(true);
            throw new Error(
              language === 'bn'
                ? 'AI সার্ভারে সাময়িক চাপ রয়েছে (503)। কয়েক সেকেন্ড পর "পুনরায় চেষ্টা করুন" বাটনে চাপ দিন।'
                : 'AI service is temporarily busy (503). Tap Retry in a few seconds.'
            );
          }
          setCanRetryLast(true);
          throw new Error(
            typeof data.error === 'string'
              ? data.error
              : 'Voice assistant request failed'
          );
        }

        const isEmergency = Boolean(data.is_emergency);
        const replyText =
          typeof data.reply === 'string' && data.reply.trim()
            ? data.reply.trim()
            : language === 'bn'
              ? 'আমি আপনার লক্ষণগুলো নোট করেছি। আরও একটু বিস্তারিত বলুন।'
              : 'I noted your symptoms. Could you share a bit more detail?';

        const speechText =
          typeof data.speech_text === 'string' && data.speech_text.trim()
            ? data.speech_text.trim()
            : stripMarkdownSymbols(replyText);

        const emergencyHospital =
          isEmergency && data.emergency_hospital && typeof data.emergency_hospital === 'object'
            ? (data.emergency_hospital as EmergencyHospitalCardData)
            : null;

        const groundingSources = Array.isArray(data.grounding_sources)
          ? (data.grounding_sources as GroundingSourceItem[])
          : [];

        const followUps = Array.isArray(data.follow_up_questions)
          ? data.follow_up_questions.filter((q): q is string => typeof q === 'string')
          : [];

        if (isEmergency) {
          setEmergencyActive(true);
          setTherapyMode(false);
        } else if (Boolean(data.therapy_active)) {
          setTherapyMode(true);
          if (ambientSoundEngine.start(ambientVolume)) {
            setAmbientPlaying(true);
          }
        }

        const assistantMsg: RobotChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: replyText,
          speechText,
          isEmergency,
          urgencyLevel:
            typeof data.urgency_level === 'string' ? data.urgency_level : 'ROUTINE',
          followUpQuestions: followUps,
          emergencyHospital,
          groundingSources,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };

        lastSubmittedHistoryRef.current = null;
        setCanRetryLast(false);
        setMessages((prev) => [...prev, assistantMsg]);
        speakRobotReply(speechText);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Could not reach AI Voice Assistant';
        setVoiceNotice(msg);
        setRobotState('idle');
      } finally {
        isSendingRef.current = false;
      }
    },
    [age, ambientVolume, gender, language, location, maternalMode, speakRobotReply, therapyMode]
  );

  const sendMessageToRobot = useCallback(
    async (userText: string, forceTherapy?: boolean) => {
      const trimmed = userText.trim();
      if (!trimmed || isSendingRef.current) return;

      isSendingRef.current = true;
      setVoiceNotice(null);
      stopSpeechOutput();

      const nowLabel = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      const userMsg: RobotChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: nowLabel,
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setTextInput('');
      await dispatchHistoryToRobot(nextHistory, forceTherapy);
    },
    [dispatchHistoryToRobot, messages, stopSpeechOutput]
  );

  const handleRetryLastMessage = useCallback(() => {
    if (!lastSubmittedHistoryRef.current || isSendingRef.current) return;
    isSendingRef.current = true;
    setVoiceNotice(null);
    void dispatchHistoryToRobot(lastSubmittedHistoryRef.current);
  }, [dispatchHistoryToRobot]);

  const reportMicBlocked = useCallback(() => {
    const inIframe =
      typeof window !== 'undefined' && window.self !== window.top;
    setMicPermissionBlocked(true);
    setRobotState('idle');
    setVoiceNotice(
      inIframe
        ? language === 'bn'
          ? 'প্রিভিউ ফ্রেম (iframe) থেকে ব্রাউজার মাইক্রোফোন ব্লক করেছে। নিচের "নতুন ট্যাবে খুলুন" বাটনে ক্লিক করে সরাসরি অ্যাপ খুলুন অথবা ব্রাউজারের Lock আইকন থেকে Microphone → Allow দিন।'
          : 'The browser blocked microphone access inside the preview iframe. Click "Open in New Tab" below or allow Microphone in browser site settings.'
        : language === 'bn'
          ? 'মাইক্রোফোনের অনুমতি পাওয়া যায়নি। ব্রাউজারের অ্যাড্রেস বারের Lock আইকনে ক্লিক করে Microphone → Allow করুন, অথবা নিচে লিখে কথা বলুন।'
          : 'Microphone access was blocked. Allow Microphone in browser site settings (lock icon) or type below.'
    );
  }, [language]);

  const startMediaRecorderFallback = useCallback(async () => {
    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRobotState('idle');
      setVoiceNotice(
        language === 'bn'
          ? 'এই ব্রাউজারে ভয়েস রেকর্ডিং সমর্থিত নয়। নিচের টেক্সট বক্সে লিখে কথা বলুন।'
          : 'Voice recording is not supported in this browser. Please type your message below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      setMicPermissionBlocked(false);

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        mediaRecorderRef.current = null;
        setInterimTranscript('');

        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        audioChunksRef.current = [];

        if (audioBlob.size < 400) {
          setRobotState('idle');
          return;
        }

        setRobotState('thinking');
        try {
          const fd = new FormData();
          fd.append('audio', audioBlob, 'voice.webm');
          fd.append('language', language);
          const trRes = await fetch('/api/transcribe', {
            method: 'POST',
            body: fd,
          });
          const trData = (await trRes.json()) as {
            transcript?: string;
            error?: string;
          };
          if (trRes.ok && trData.transcript?.trim()) {
            await sendMessageToRobot(trData.transcript.trim());
          } else {
            setRobotState('idle');
            setVoiceNotice(
              trData.error ||
                (language === 'bn'
                  ? 'কথা বোঝা যায়নি। আবার বলুন অথবা নিচে লিখুন।'
                  : 'Could not transcribe audio. Please try again or type below.')
            );
          }
        } catch {
          setRobotState('idle');
          setVoiceNotice(
            language === 'bn'
              ? 'ভয়েস প্রক্রিয়াকরণে সমস্যা হয়েছে। অনুগ্রহ করে নিচে লিখুন।'
              : 'Audio transcription failed. Please type your message below.'
          );
        }
      };

      setRobotState('listening');
      setInterimTranscript(
        language === 'bn'
          ? 'কথা বলা শেষ হলে আবার মাইকে ট্যাপ করুন...'
          : 'Tap mic again when finished speaking...'
      );
      recorder.start();
    } catch (err: unknown) {
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'SecurityError') {
        reportMicBlocked();
      } else {
        setRobotState('idle');
        setVoiceNotice(
          language === 'bn'
            ? 'মাইক্রোফোন চালু করা যায়নি। অনুগ্রহ করে ডিভাইসের মাইক্রোফোন সংযোগ পরীক্ষা করুন।'
            : 'Unable to access microphone device. Please check your mic or type below.'
        );
      }
    }
  }, [language, reportMicBlocked, sendMessageToRobot]);

  const handleToggleMic = () => {
    if (robotState === 'listening') {
      stopListening();
      return;
    }

    stopSpeechOutput();
    setVoiceNotice(null);
    setMicPermissionBlocked(false);

    if (typeof window === 'undefined') return;

    const speechWin = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRecognitionCtor =
      speechWin.SpeechRecognition || speechWin.webkitSpeechRecognition;

    // Fallback cleanly to MediaRecorder + Gemini transcription when SpeechRecognition is missing
    if (!SpeechRecognitionCtor) {
      void startMediaRecorderFallback();
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort error
        }
      }

      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;

      let latestTranscript = '';

      recognition.onstart = () => {
        setRobotState('listening');
        setInterimTranscript('');
        setMicPermissionBlocked(false);
      };

      recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
        let finalPart = '';
        let interimPart = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res?.[0]?.transcript || '';
          if (res.isFinal) {
            finalPart += text;
          } else {
            interimPart += text;
          }
        }

        const combined = `${finalPart} ${interimPart}`.trim();
        if (combined) {
          latestTranscript = combined;
          setInterimTranscript(combined);
        }

        if (finalPart.trim()) {
          const readyText = finalPart.trim();
          latestTranscript = '';
          setInterimTranscript('');
          try {
            recognition.stop();
          } catch {
            // Ignore stop error
          }
          void sendMessageToRobot(readyText);
        }
      };

      recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
        const code = event?.error || '';
        setInterimTranscript('');
        if (code === 'aborted') {
          setRobotState('idle');
          return;
        }

        if (code === 'not-allowed') {
          reportMicBlocked();
          return;
        }

        if (code === 'service-not-allowed' || code === 'network' || code === 'language-not-supported') {
          void startMediaRecorderFallback();
          return;
        }

        setRobotState('idle');
        setVoiceNotice(
          code === 'no-speech'
            ? language === 'bn'
              ? 'কোনো কথা শোনা যায়নি। আবার মাইক বাটনে চাপ দিয়ে বলুন বা নিচে লিখুন।'
              : 'No speech detected. Tap the mic again or type below.'
            : language === 'bn'
              ? 'ভয়েস নেওয়া সম্ভব হয়নি। নিচের টেক্সট বক্সে লিখে কথা বলতে পারেন।'
              : 'Could not capture voice. Please type your message below.'
        );
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        if (latestTranscript.trim() && !isSendingRef.current) {
          const pending = latestTranscript.trim();
          setInterimTranscript('');
          void sendMessageToRobot(pending);
        } else {
          setInterimTranscript('');
          setRobotState((prev) => (prev === 'listening' ? 'idle' : prev));
        }
      };

      recognitionRef.current = recognition;
      // Start synchronously inside user click handler to preserve browser mic activation
      recognition.start();
    } catch {
      void startMediaRecorderFallback();
    }
  };

  const stopGuidedCalmSession = useCallback(() => {
    if (guidedIntervalRef.current) {
      clearInterval(guidedIntervalRef.current);
      guidedIntervalRef.current = null;
    }
    setGuidedCalmSecondsLeft(null);
    stopSpeechOutput();
  }, [stopSpeechOutput]);

  const handleToggleAmbientMusic = () => {
    if (ambientPlaying) {
      ambientSoundEngine.stop();
      setAmbientPlaying(false);
    } else {
      const started = ambientSoundEngine.start(ambientVolume);
      setAmbientPlaying(started);
      if (!started) {
        setVoiceNotice(
          language === 'bn'
            ? 'এই ব্রাউজারে অ্যাম্বিয়েন্ট সাউন্ড চালু করা যায়নি।'
            : 'Web Audio ambient sound is unavailable in this browser.'
        );
      }
    }
  };

  const handleAmbientVolumeChange = (nextVol: number) => {
    setAmbientVolume(nextVol);
    ambientSoundEngine.setVolume(nextVol);
  };

  const handleStartGuidedCalmSession = () => {
    if (guidedCalmSecondsLeft !== null) {
      stopGuidedCalmSession();
      return;
    }

    setTherapyMode(true);
    setEmergencyActive(false);
    const started = ambientSoundEngine.start(ambientVolume);
    setAmbientPlaying(started);

    if (guidedIntervalRef.current) {
      clearInterval(guidedIntervalRef.current);
    }

    setGuidedCalmSecondsLeft(120);
    const firstStepText = language === 'bn' ? GUIDED_CALM_STEPS[0].bn : GUIDED_CALM_STEPS[0].en;
    speakRobotReply(firstStepText);

    guidedIntervalRef.current = setInterval(() => {
      setGuidedCalmSecondsLeft((prev) => {
        if (prev === null || prev <= 1) {
          if (guidedIntervalRef.current) {
            clearInterval(guidedIntervalRef.current);
            guidedIntervalRef.current = null;
          }
          const doneMsg =
            language === 'bn'
              ? '২ মিনিটের মানসিক প্রশান্তি সেশন সম্পন্ন হয়েছে। আশা করি এখন অনেকটা হালকা লাগছে।'
              : 'Your 2-minute guided calm session is complete. Hope you feel much lighter now.';
          speakRobotReply(doneMsg);
          return null;
        }
        const next = prev - 1;
        if (next === 90) {
          speakRobotReply(language === 'bn' ? GUIDED_CALM_STEPS[1].bn : GUIDED_CALM_STEPS[1].en);
        } else if (next === 60) {
          speakRobotReply(language === 'bn' ? GUIDED_CALM_STEPS[2].bn : GUIDED_CALM_STEPS[2].en);
        } else if (next === 30) {
          speakRobotReply(language === 'bn' ? GUIDED_CALM_STEPS[3].bn : GUIDED_CALM_STEPS[3].en);
        }
        return next;
      });
    }, 1000);
  };

  const handleActivateTherapyChip = () => {
    setTherapyMode(true);
    setEmergencyActive(false);
    const started = ambientSoundEngine.start(ambientVolume);
    setAmbientPlaying(started);
    const prompt =
      language === 'bn'
        ? 'আমার মন খারাপ বা অস্থির লাগছে। মন ভালো করার জন্য প্রশান্তির কবিতা বা গান ও থেরাপি দিন।'
        : 'I am feeling stressed and low. Please share soothing poetic lyrics, calming guidance, and therapy.';
    void sendMessageToRobot(prompt, true);
  };

  const handleToggleTherapyMode = () => {
    const nextTherapy = !therapyMode;
    setTherapyMode(nextTherapy);
    if (nextTherapy) {
      setEmergencyActive(false);
      const started = ambientSoundEngine.start(ambientVolume);
      setAmbientPlaying(started);
      const calmWelcome =
        language === 'bn'
          ? 'মানসিক প্রশান্তি ও মিউজিক থেরাপি মোড চালু হয়েছে। ৪৩২ হার্জ শান্ত সুর বাজছে—আপনার মনের কথা বলুন বা ২ মিনিটের প্রশান্তি সেশন শুরু করুন।'
          : 'Mental Wellness & Music Therapy Mode is active with soothing 432Hz ambient sound. Share how you feel or start the 2-minute guided calm session.';
      setMessages((prev) => [
        ...prev,
        {
          id: `therapy_welcome_${Date.now()}`,
          role: 'assistant',
          text: calmWelcome,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      speakRobotReply(calmWelcome);
    } else {
      stopGuidedCalmSession();
      ambientSoundEngine.stop();
      setAmbientPlaying(false);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (nextMuted) {
      stopSpeechOutput();
    }
  };

  const handleToggleMaternalMode = () => {
    const nextMaternal = !maternalMode;
    setMaternalMode(nextMaternal);
    if (nextMaternal && therapyMode) {
      stopGuidedCalmSession();
      ambientSoundEngine.stop();
      setAmbientPlaying(false);
      setTherapyMode(false);
    }
    stopSpeechOutput();
    const greetingText = getWelcomeScript(language, nextMaternal);

    setMessages((prev) => {
      if (prev.length === 1 && prev[0]?.welcomeVariant) {
        return [
          {
            ...prev[0],
            welcomeVariant: nextMaternal ? 'maternal' : 'general',
            text: greetingText,
          },
        ];
      }
      return [
        ...prev,
        {
          id: `welcome_mode_${Date.now()}`,
          role: 'assistant',
          welcomeVariant: nextMaternal ? 'maternal' : 'general',
          text: greetingText,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ];
    });

    speakRobotReply(greetingText);
  };

  const handleResetChat = () => {
    stopListening();
    stopSpeechOutput();
    stopGuidedCalmSession();
    ambientSoundEngine.stop();
    setAmbientPlaying(false);
    setTherapyMode(false);
    setEmergencyActive(false);
    setVoiceNotice(null);
    const freshGreeting = getWelcomeScript(language, maternalMode);
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: 'assistant',
        welcomeVariant: maternalMode ? 'maternal' : 'general',
        text: freshGreeting,
        timestamp: '',
      },
    ]);
    speakRobotReply(freshGreeting);
  };

  const handleOpenRobot = () => {
    setIsOpen(true);
    if (messages.length === 1 && messages[0]?.welcomeVariant && !isMutedRef.current) {
      speakRobotReply(getWelcomeScript(language, maternalMode));
    }
  };

  const activeGuidedStepIndex =
    guidedCalmSecondsLeft === null
      ? 0
      : guidedCalmSecondsLeft > 90
        ? 0
        : guidedCalmSecondsLeft > 60
          ? 1
          : guidedCalmSecondsLeft > 30
            ? 2
            : 3;

  const stateLabel = (() => {
    if (emergencyActive && robotState !== 'thinking' && robotState !== 'listening') {
      return language === 'bn'
        ? 'জরুরি সতর্কতা! দ্রুত পদক্ষেপ নিন'
        : 'Emergency Alert! Take Immediate Action';
    }
    if (guidedCalmSecondsLeft !== null) {
      return language === 'bn'
        ? `মানসিক প্রশান্তি সেশন (${formatCountdown(guidedCalmSecondsLeft)})`
        : `Guided Mind-Calm (${formatCountdown(guidedCalmSecondsLeft)})`;
    }
    switch (robotState) {
      case 'listening':
        return language === 'bn' ? 'সেবা শুনছে... (Listening)' : 'Seba is listening...';
      case 'thinking':
        return language === 'bn' ? 'সেবা ভাবছে... (Thinking)' : 'Seba is thinking...';
      case 'speaking':
        return language === 'bn' ? 'সেবা কথা বলছে... (Speaking)' : 'Seba is speaking...';
      default:
        if (therapyMode) {
          return language === 'bn'
            ? 'সেবা · মানসিক প্রশান্তি ও মিউজিক থেরাপি'
            : 'Seba · Mental Wellness & Music Therapy';
        }
        return language === 'bn'
          ? maternalMode
            ? 'সেবা · মাতৃস্বাস্থ্য সহায়ক (ট্যাপ করে বলুন)'
            : 'সেবা · কথা বলতে মাইকে ট্যাপ করুন'
          : maternalMode
            ? 'Seba · Maternal Care Mode (Tap mic)'
            : 'Seba · Tap mic to speak';
    }
  })();

  const starterPrompts =
    language === 'bn'
      ? maternalMode
        ? [
            'আমার গর্ভাবস্থার ২৬ সপ্তাহ চলছে, আজ পা কিছুটা ফোলা ও ক্লান্ত লাগছে',
            'বাচ্চার নড়াচড়া আজ একটু কম মনে হচ্ছে, কী করব?',
            'গর্ভাবস্থায় তীব্র মাথাব্যথা, চোখে ঝাপসা দেখা ও অতিরিক্ত রক্তপাত হচ্ছে',
          ]
        : therapyMode
          ? [
              'খুব একা আর দুশ্চিন্তা লাগছে, একটি শান্ত কবিতা ও সান্ত্বনা দিন',
              'কাজের চাপে মাথা ভার হয়ে আছে, ঘুম আসছে না',
              'মন ভালো করার জন্য বৃষ্টির গল্প আর আশার কথা শোনাও',
            ]
          : [
              'আমার কাল রাত থেকে খুব ক্লান্ত লাগছে আর হালকা জ্বর জ্বর ভাব',
              'হঠাৎ বুকে তীব্র চাপ ও শ্বাসকষ্ট হচ্ছে',
              'আমার প্রেগন্যান্সি বা মাসিক হেলথ রিপোর্ট নিয়ে পরামর্শ চাই',
            ]
      : maternalMode
        ? [
            'I am 26 weeks pregnant and my feet feel swollen today',
            'I noticed reduced fetal movement today, what should I do?',
            'I have severe headache, blurred vision, or heavy bleeding in pregnancy',
          ]
        : therapyMode
          ? [
              'I feel overwhelmed and anxious, please share calming verses',
              'I cannot sleep because of stress, help me relax',
              'Recite a peaceful poem about rain and hope',
            ]
          : [
              'I have been feeling very tired with a mild fever since last night',
              'I have sudden severe chest pain and shortness of breath',
              'I want advice on my monthly health report or pregnancy care',
            ];

  return (
    <>
      {/* Floating AI Voice Robot Trigger Button */}
      <div className="fixed bottom-20 right-4 z-40 print:hidden">
        <button
          type="button"
          onClick={handleOpenRobot}
          className={`group relative flex items-center gap-2.5 h-12 px-4 rounded-full shadow-lg border transition-transform active:scale-95 ${
            emergencyActive
              ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-400 shadow-rose-600/35'
              : therapyMode
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-violet-400 shadow-indigo-700/25'
                : maternalMode
                  ? 'bg-pink-600 hover:bg-pink-700 text-white border-pink-400 shadow-pink-700/25'
                  : 'bg-teal-600 hover:bg-teal-700 text-white border-teal-500 shadow-teal-700/25'
          }`}
          aria-label={language === 'bn' ? 'সেবা AI ভয়েস রোবট খুলুন' : 'Open Seba AI Voice Robot'}
        >
          <span
            className={`absolute -inset-0.5 rounded-full opacity-40 animate-ping pointer-events-none ${
              emergencyActive
                ? 'bg-rose-500'
                : therapyMode
                  ? 'bg-violet-400'
                  : maternalMode
                    ? 'bg-pink-400'
                    : 'bg-teal-400'
            }`}
          />
          <Bot className="w-5 h-5 relative shrink-0" />
          <span className="relative text-xs font-bold whitespace-nowrap">
            {language === 'bn' ? 'সেবা (AI রোবট)' : 'Seba (AI Voice)'}
          </span>
        </button>
      </div>

      {/* Interactive Voice Health Assistant Sheet / Modal */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={
              language === 'bn'
                ? 'সেবা AI ভয়েস স্বাস্থ্য সহায়ক'
                : 'Seba AI Voice Health Assistant'
            }
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`w-full sm:max-w-2xl h-[92vh] sm:h-[85vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border flex flex-col overflow-hidden ${
                emergencyActive
                  ? 'border-rose-300'
                  : therapyMode
                    ? 'border-violet-200'
                    : maternalMode
                      ? 'border-pink-200'
                      : 'border-teal-100'
              }`}
            >
              {/* Top Bar + Animated Robot Avatar Card */}
              <div
                className={`p-4 border-b transition-colors shrink-0 ${
                  emergencyActive
                    ? 'bg-rose-50 border-rose-200'
                    : therapyMode
                      ? 'bg-gradient-to-br from-violet-50 via-indigo-50/80 to-purple-50 border-violet-200'
                      : maternalMode
                        ? 'bg-pink-50/70 border-pink-200'
                        : robotState === 'listening'
                          ? 'bg-teal-50 border-teal-200'
                          : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles
                      className={`w-4 h-4 shrink-0 ${
                        emergencyActive
                          ? 'text-rose-600'
                          : therapyMode
                            ? 'text-indigo-600'
                            : maternalMode
                              ? 'text-pink-600'
                              : 'text-teal-600'
                      }`}
                    />
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                      {language === 'bn'
                        ? 'সেবা · AI স্বাস্থ্য সহায়ক'
                        : 'Seba · AI Health Assistant'}
                    </h2>
                    <span className="text-[11px] text-slate-500 truncate hidden sm:inline">
                      · {location || 'Noakhali, Bangladesh'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleToggleTherapyMode}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border flex items-center gap-1 transition-colors ${
                        therapyMode
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-violet-50 hover:border-violet-200'
                      }`}
                      title={
                        language === 'bn'
                          ? 'মানসিক প্রশান্তি ও মিউজিক থেরাপি মোড'
                          : 'Toggle Music & Mental Therapy Mode'
                      }
                    >
                      <Music className="w-3.5 h-3.5" />
                      <span className="whitespace-nowrap">
                        {language === 'bn' ? 'থেরাপি' : 'Therapy'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleMaternalMode}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border flex items-center gap-1 transition-colors ${
                        maternalMode && !therapyMode
                          ? 'bg-pink-600 text-white border-pink-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-pink-50 hover:border-pink-200'
                      }`}
                      title={
                        language === 'bn'
                          ? 'গর্ভবতী মায়েদের বিশেষ সেবা মোড'
                          : 'Switch Maternal Care Mode'
                      }
                    >
                      <Baby className="w-3.5 h-3.5" />
                      <span className="whitespace-nowrap hidden sm:inline">
                        {language === 'bn' ? 'মাতৃস্বাস্থ্য' : 'Maternal'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border flex items-center gap-1 transition-colors ${
                        isMuted
                          ? 'bg-slate-200 text-slate-700 border-slate-300'
                          : 'bg-white text-teal-800 border-teal-200 hover:bg-teal-50'
                      }`}
                    >
                      {isMuted ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span className="whitespace-nowrap hidden md:inline">
                        {isMuted
                          ? language === 'bn'
                            ? 'ভয়েস বন্ধ'
                            : 'Muted'
                          : language === 'bn'
                            ? 'ভয়েস চালু'
                            : 'Voice On'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResetChat}
                      className="min-h-[36px] min-w-[36px] p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center"
                      title={language === 'bn' ? 'নতুন কথোপকথন' : 'New Conversation'}
                      aria-label="Reset conversation"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        stopListening();
                        stopSpeechOutput();
                        stopGuidedCalmSession();
                        ambientSoundEngine.stop();
                        setAmbientPlaying(false);
                        setIsOpen(false);
                      }}
                      className="min-h-[36px] min-w-[36px] p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center"
                      aria-label="Close Voice Robot"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Animated Robot Avatar Card */}
                <div
                  className={`rounded-2xl p-3.5 border flex items-center gap-3.5 transition-all ${
                    emergencyActive
                      ? 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-600/25'
                      : therapyMode
                        ? 'bg-white/95 text-indigo-950 border-violet-200 shadow-sm'
                        : 'bg-white text-slate-900 border-slate-200 shadow-sm'
                  }`}
                >
                  <div className="relative shrink-0">
                    {/* Animated Glow Ring */}
                    {(robotState !== 'idle' || emergencyActive || therapyMode) && (
                      <span
                        className={`absolute -inset-1.5 rounded-2xl animate-pulse ${
                          emergencyActive
                            ? 'bg-rose-300/60'
                            : therapyMode
                              ? 'bg-violet-400/50'
                              : robotState === 'listening'
                                ? 'bg-teal-400/50'
                                : robotState === 'speaking'
                                  ? 'bg-emerald-400/50'
                                  : 'bg-sky-400/40'
                        }`}
                      />
                    )}

                    {/* Custom Animated SVG Robot Face */}
                    <motion.div
                      animate={
                        robotState === 'listening'
                          ? { scale: [1, 1.06, 1] }
                          : robotState === 'speaking'
                            ? { y: [0, -2, 0] }
                            : robotState === 'thinking'
                              ? { rotate: [-2, 2, -2] }
                              : { scale: 1 }
                      }
                      transition={{
                        repeat: robotState === 'idle' ? 0 : Infinity,
                        duration: robotState === 'speaking' ? 0.5 : 1.2,
                      }}
                      className={`relative w-14 h-14 rounded-2xl flex items-center justify-center border ${
                        emergencyActive
                          ? 'bg-rose-700 border-rose-300 text-white'
                          : therapyMode
                            ? 'bg-indigo-600 border-violet-300 text-white'
                            : robotState === 'listening'
                              ? 'bg-teal-600 border-teal-400 text-white'
                              : robotState === 'speaking'
                                ? 'bg-emerald-600 border-emerald-400 text-white'
                                : robotState === 'thinking'
                                  ? 'bg-sky-600 border-sky-400 text-white'
                                  : 'bg-teal-50 border-teal-200 text-teal-700'
                      }`}
                    >
                      <svg
                        viewBox="0 0 64 64"
                        className="w-10 h-10"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        {/* Antenna */}
                        <line
                          x1="32"
                          y1="6"
                          x2="32"
                          y2="14"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                        <circle cx="32" cy="6" r="3" fill="currentColor" />
                        {/* Head */}
                        <rect
                          x="12"
                          y="14"
                          width="40"
                          height="34"
                          rx="10"
                          stroke="currentColor"
                          strokeWidth="3"
                        />
                        {/* Eyes */}
                        <circle cx="24" cy="28" r="3.5" fill="currentColor" />
                        <circle cx="40" cy="28" r="3.5" fill="currentColor" />
                        {/* Mouth changes by state */}
                        {robotState === 'speaking' ? (
                          <rect
                            x="23"
                            y="36"
                            width="18"
                            height="6"
                            rx="3"
                            fill="currentColor"
                          />
                        ) : robotState === 'listening' ? (
                          <circle cx="32" cy="39" r="3.5" fill="currentColor" />
                        ) : (
                          <path
                            d="M24 38 C28 42, 36 42, 40 38"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                        )}
                      </svg>
                    </motion.div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold truncate">{stateLabel}</span>
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 leading-snug ${
                        emergencyActive ? 'text-rose-100' : 'text-slate-600'
                      }`}
                    >
                      {interimTranscript
                        ? `"${interimTranscript}"`
                        : emergencyActive
                          ? language === 'bn'
                            ? 'গুরুত্বপূর্ণ জরুরি লক্ষণ শনাক্ত হয়েছে। নিচের কল বাটনে ট্যাপ করুন।'
                            : 'Critical red-flag symptom detected. Use the emergency buttons below.'
                          : language === 'bn'
                            ? 'বাংলা বা ইংরেজিতে আপনার সমস্যার কথা স্বাভাবিকভাবে বলুন।'
                            : 'Speak naturally in Bengali or English about how you feel.'}
                    </p>
                  </div>

                  {robotState === 'speaking' && (
                    <button
                      type="button"
                      onClick={stopSpeechOutput}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold shrink-0 ${
                        emergencyActive
                          ? 'bg-white text-rose-700'
                          : 'bg-slate-900 text-white'
                      }`}
                    >
                      {language === 'bn' ? 'থামান' : 'Stop'}
                    </button>
                  )}
                </div>
                {/* Ambient Music & 2-Min Guided Calm Bar (visible in Therapy Mode) */}
                {therapyMode && !emergencyActive && (
                  <div className="mt-3 rounded-2xl p-3 bg-indigo-950 text-white border border-indigo-700/70 space-y-2.5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleToggleAmbientMusic}
                          className="min-h-[34px] px-3 py-1 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                        >
                          {ambientPlaying ? (
                            <Square className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                          <span>
                            {ambientPlaying
                              ? language === 'bn'
                                ? 'মিউজিক থামান (432Hz)'
                                : 'Stop Ambient (432Hz)'
                              : language === 'bn'
                                ? 'শান্ত মিউজিক চালু (432Hz)'
                                : 'Play Healing Music (432Hz)'}
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-indigo-900/80 border border-indigo-700">
                          <Volume2 className="w-3.5 h-3.5 text-violet-200 shrink-0" />
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={ambientVolume}
                            onChange={(e) => handleAmbientVolumeChange(parseFloat(e.target.value))}
                            aria-label={language === 'bn' ? 'মিউজিক ভলিউম' : 'Ambient music volume'}
                            className="w-20 accent-violet-400 cursor-pointer"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleStartGuidedCalmSession}
                        className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                          guidedCalmSecondsLeft !== null
                            ? 'bg-rose-500 hover:bg-rose-600 text-white'
                            : 'bg-white text-indigo-950 hover:bg-violet-100'
                        }`}
                      >
                        <Wind className="w-3.5 h-3.5" />
                        <span>
                          {guidedCalmSecondsLeft !== null
                            ? language === 'bn'
                              ? `বন্ধ করুন (${formatCountdown(guidedCalmSecondsLeft)})`
                              : `Stop Calm (${formatCountdown(guidedCalmSecondsLeft)})`
                            : language === 'bn'
                              ? '২ মিনিটের মানসিক প্রশান্তি'
                              : '2-Min Guided Calm'}
                        </span>
                      </button>
                    </div>

                    {guidedCalmSecondsLeft !== null && (
                      <div className="p-2.5 rounded-xl bg-indigo-900/90 border border-violet-400/40 text-[11px] text-violet-100 leading-relaxed flex items-start justify-between gap-2">
                        <span>
                          {language === 'bn'
                            ? GUIDED_CALM_STEPS[activeGuidedStepIndex].bn
                            : GUIDED_CALM_STEPS[activeGuidedStepIndex].en}
                        </span>
                        <span className="font-mono font-bold text-violet-200 shrink-0 tabular-nums">
                          {formatCountdown(guidedCalmSecondsLeft)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Conversational Chat Body */}
              <div
                className={`flex-1 overflow-y-auto p-4 space-y-3 transition-colors ${
                  therapyMode && !emergencyActive
                    ? 'bg-gradient-to-b from-violet-50/70 to-indigo-50/50'
                    : 'bg-slate-50/60'
                }`}
              >
                {/* Prominent Quick Chip for Mental Wellness & Music Therapy */}
                {!therapyMode && !emergencyActive && (
                  <div className="flex flex-wrap items-center gap-2 pb-1">
                    <button
                      type="button"
                      onClick={handleActivateTherapyChip}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-bold shadow-sm transition-transform active:scale-95"
                    >
                      <span>
                        {language === 'bn'
                          ? '🎵 মন খারাপ / গান ও থেরাপি চাই'
                          : '🎵 Feeling Low / Music & Mental Therapy'}
                      </span>
                    </button>
                  </div>
                )}

                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm ${
                        msg.role === 'user'
                          ? therapyMode
                            ? 'bg-indigo-600 text-white rounded-br-md'
                            : 'bg-teal-600 text-white rounded-br-md'
                          : msg.isEmergency
                            ? 'bg-rose-50 text-rose-950 border border-rose-300 rounded-bl-md'
                            : therapyMode
                              ? 'bg-white/95 text-indigo-950 border border-violet-200 rounded-bl-md'
                              : 'bg-white text-slate-800 border border-slate-200 rounded-bl-md'
                      }`}
                    >
                      <p className="whitespace-pre-line">
                        {msg.welcomeVariant
                          ? getWelcomeScript(language, msg.welcomeVariant === 'maternal')
                          : msg.text}
                      </p>

                      {/* Replay voice button on assistant messages */}
                      {msg.role === 'assistant' && (
                        <div className="mt-2 pt-2 border-t border-current/10 flex items-center justify-between gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              speakRobotReply(
                                msg.welcomeVariant
                                  ? getWelcomeScript(language, msg.welcomeVariant === 'maternal')
                                  : msg.speechText || msg.text
                              )
                            }
                            className="inline-flex items-center gap-1 font-semibold opacity-80 hover:opacity-100"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>
                              {language === 'bn' ? 'আবার শুনুন' : 'Listen Again'}
                            </span>
                          </button>
                          {msg.timestamp && (
                            <span className="opacity-60 tabular-nums">{msg.timestamp}</span>
                          )}
                        </div>
                      )}

                      {/* High-Visibility Red Emergency Action Card */}
                      {msg.isEmergency && msg.emergencyHospital && (
                        <div className="mt-3 p-3.5 rounded-2xl bg-rose-600 text-white space-y-2.5 shadow-md">
                          <div className="flex items-start gap-2">
                            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-100" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold uppercase tracking-wide text-rose-100">
                                {language === 'bn'
                                  ? 'জরুরি চিকিৎসা সতর্কতা (Emergency Action)'
                                  : 'Emergency Medical Action'}
                              </div>
                              {msg.emergencyHospital.reason && (
                                <div className="text-[11px] text-rose-100 mt-0.5">
                                  {msg.emergencyHospital.reason}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="p-2.5 rounded-xl bg-rose-700/80 border border-rose-400/40 text-xs space-y-1">
                            <div className="font-bold text-white">
                              {msg.emergencyHospital.name}
                            </div>
                            <div className="text-rose-100 text-[11px]">
                              {msg.emergencyHospital.address}
                            </div>
                            <div className="text-rose-50 font-mono text-[11px] font-semibold">
                              Tel: {msg.emergencyHospital.phone}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <a
                              href={sanitizeTelHref(msg.emergencyHospital.phone)}
                              className="min-h-[42px] px-3 py-2 bg-white text-rose-700 hover:bg-rose-50 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <PhoneCall className="w-4 h-4 shrink-0" />
                              <span className="whitespace-nowrap">
                                {language === 'bn'
                                  ? 'কল করুন (Call Hospital)'
                                  : 'Call Hospital'}
                              </span>
                            </a>

                            <a
                              href={`tel:${msg.emergencyHospital.national_emergency || '999'}`}
                              className="min-h-[42px] px-3 py-2 bg-rose-900 hover:bg-rose-950 text-white border border-rose-400/50 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <PhoneCall className="w-4 h-4 shrink-0" />
                              <span className="whitespace-nowrap">
                                {language === 'bn'
                                  ? `৯৯৯ জরুরি সেবা (Call ${msg.emergencyHospital.national_emergency || '999'})`
                                  : `Call ${msg.emergencyHospital.national_emergency || '999'} Emergency`}
                              </span>
                            </a>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                msg.emergencyHospital.maps_query ||
                                  `${msg.emergencyHospital.name} ${msg.emergencyHospital.address}`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 min-h-[40px] px-3 py-2 bg-rose-800 hover:bg-rose-900 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-rose-400/40"
                            >
                              <MapPin className="w-4 h-4 shrink-0" />
                              <span>
                                {language === 'bn'
                                  ? 'Google Maps-এ রাস্তা দেখুন'
                                  : 'Directions on Google Maps'}
                              </span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>

                            {msg.emergencyHospital.health_helpline && (
                              <a
                                href={`tel:${msg.emergencyHospital.health_helpline}`}
                                className="min-h-[40px] px-3 py-2 bg-rose-800 hover:bg-rose-900 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1 border border-rose-400/40"
                              >
                                <PhoneCall className="w-3.5 h-3.5" />
                                <span>{msg.emergencyHospital.health_helpline}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Grounding Web Sources if present */}
                      {msg.groundingSources && msg.groundingSources.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-current/10 flex flex-wrap gap-2 text-[11px]">
                          {msg.groundingSources.slice(0, 3).map((src, idx) =>
                            src.web?.uri ? (
                              <a
                                key={idx}
                                href={src.web.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 underline opacity-80 hover:opacity-100"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>{src.web.title || 'Hospital Source'}</span>
                              </a>
                            ) : null
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Starter Quick Prompts (when conversation just started) */}
                {messages.length === 1 && (
                  <div className="pt-2 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {language === 'bn'
                        ? 'উদাহরণ হিসেবে ট্যাপ করে শুরু করতে পারেন:'
                        : 'Tap an example to start talking:'}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {starterPrompts.map((prompt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void sendMessageToRobot(prompt)}
                          className="text-left px-3.5 py-2.5 bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-300 rounded-xl text-xs text-slate-700 font-medium transition-colors"
                        >
                          “{prompt}”
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {robotState === 'thinking' && (
                  <div className="flex items-start">
                    <div className="px-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs text-slate-600 inline-flex items-center gap-2 shadow-sm">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                      <span>
                        {language === 'bn'
                          ? 'সেবা আপনার কথা বিশ্লেষণ করছে...'
                          : 'Seba is analyzing...'}
                      </span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Voice / Network Notice + Iframe Recovery Action */}
              {voiceNotice && (
                <div className="px-4 py-2.5 bg-amber-50 border-t border-amber-200 text-[11px] text-amber-950 space-y-2 shrink-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{voiceNotice}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVoiceNotice(null);
                        setMicPermissionBlocked(false);
                        setCanRetryLast(false);
                      }}
                      className="text-amber-700 hover:text-amber-950 font-bold shrink-0"
                      aria-label="Dismiss notice"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {canRetryLast && (
                    <div className="flex flex-wrap items-center gap-2 pl-5">
                      <button
                        type="button"
                        onClick={handleRetryLastMessage}
                        disabled={robotState === 'thinking'}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold transition-colors disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {language === 'bn' ? 'পুনরায় চেষ্টা করুন' : 'Retry'}
                        </span>
                      </button>
                    </div>
                  )}

                  {micPermissionBlocked && standaloneUrl && (
                    <div className="flex flex-wrap items-center gap-2 pl-5">
                      <a
                        href={standaloneUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-[11px] font-bold transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>
                          {language === 'bn'
                            ? 'নতুন ট্যাবে অ্যাপ খুলুন (মাইক চালু করতে)'
                            : 'Open App in New Tab (Enable Mic)'}
                        </span>
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Voice Mic + Text Chat Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessageToRobot(textInput);
                }}
                className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
              >
                <button
                  type="button"
                  onClick={handleToggleMic}
                  disabled={robotState === 'thinking'}
                  className={`min-h-[44px] min-w-[44px] px-3 rounded-2xl flex items-center justify-center gap-1.5 text-xs font-bold transition-all shrink-0 ${
                    robotState === 'listening'
                      ? 'bg-rose-600 text-white animate-pulse shadow-md'
                      : therapyMode
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
                        : 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm'
                  } disabled:opacity-50`}
                  aria-label={
                    robotState === 'listening'
                      ? language === 'bn'
                        ? 'মাইক্রোফোন বন্ধ করুন'
                        : 'Stop Listening'
                      : language === 'bn'
                        ? 'কথা বলুন'
                        : 'Speak'
                  }
                >
                  {robotState === 'listening' ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">
                    {robotState === 'listening'
                      ? language === 'bn'
                        ? 'থামান'
                        : 'Stop'
                      : language === 'bn'
                        ? 'বলুন'
                        : 'Speak'}
                  </span>
                </button>

                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={
                    language === 'bn'
                      ? 'এখানে লিখুন বা মাইকে বলুন...'
                      : 'Type here or tap mic to speak...'
                  }
                  disabled={robotState === 'thinking'}
                  className={`flex-1 min-h-[44px] px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-2xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:bg-white ${
                    therapyMode ? 'focus:ring-indigo-500' : 'focus:ring-teal-500'
                  }`}
                />

                <button
                  type="submit"
                  disabled={!textInput.trim() || robotState === 'thinking'}
                  className="min-h-[44px] min-w-[44px] px-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center disabled:opacity-40 transition-colors shrink-0"
                  aria-label={language === 'bn' ? 'পাঠান' : 'Send'}
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
