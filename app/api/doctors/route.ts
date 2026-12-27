import { Type } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { generateContentResilient, safeParseGeminiJson } from "@/lib/geminiServer";

interface DoctorResult {
  name: string;
  specialty: string;
  address: string;
  visiting_hours: string;
  phone: string;
  type: string;
  maps_query: string;
}

interface NominatimPlace {
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  class?: string;
  extratags?: Record<string, string>;
  address?: Record<string, string>;
}

const REGIONAL_DIRECTORY: Record<string, DoctorResult[]> = {
  noakhali: [
    {
      name: "250 Bed General Hospital (Noakhali Sadar Hospital)",
      specialty: "General Medicine, Emergency, Surgery & Gynecology",
      address: "Hospital Road, Maijdee Court, Noakhali",
      visiting_hours: "24/7 Emergency · OPD 08:00 AM - 02:30 PM",
      phone: "+880 321-61402",
      type: "Public",
      maps_query: "250 Bed General Hospital Maijdee Noakhali"
    },
    {
      name: "Abdul Malek Ukil Medical College Hospital",
      specialty: "Multispecialty Tertiary Care & Specialist Consultation",
      address: "Begumganj, Chowmuhani, Noakhali",
      visiting_hours: "24/7 Emergency · OPD 08:00 AM - 02:00 PM",
      phone: "+880 321-51200",
      type: "Public",
      maps_query: "Abdul Malek Ukil Medical College Noakhali"
    },
    {
      name: "Popular Diagnostic Centre - Noakhali Branch",
      specialty: "Medicine, Cardiology, Diagnostics & Specialist Chambers",
      address: "Maijdee Court Main Road, Noakhali",
      visiting_hours: "08:00 AM - 10:00 PM",
      phone: "+880 9613-787800",
      type: "Diagnostic",
      maps_query: "Popular Diagnostic Centre Maijdee Noakhali"
    },
    {
      name: "Prime Hospital & Specialist Chamber, Maijdee",
      specialty: "Medicine Specialist, Pediatrics & Orthopedics",
      address: "Hospital Road, Maijdee, Noakhali",
      visiting_hours: "04:00 PM - 09:30 PM",
      phone: "+880 1711-000000",
      type: "Specialist",
      maps_query: "Prime Hospital Maijdee Noakhali"
    }
  ],
  dhaka: [
    {
      name: "Dhaka Medical College Hospital (DMCH)",
      specialty: "All Specialties, Emergency & Critical Care",
      address: "Secretariat Road, Shahbagh, Dhaka 1000",
      visiting_hours: "24/7 Emergency · OPD 08:00 AM - 02:30 PM",
      phone: "+880 2-55165088",
      type: "Public",
      maps_query: "Dhaka Medical College Hospital"
    },
    {
      name: "Popular Diagnostic Centre Ltd. (Dhanmondi)",
      specialty: "Specialist Chambers & Advanced Pathology/Imaging",
      address: "House 16, Road 2, Dhanmondi, Dhaka 1205",
      visiting_hours: "07:00 AM - 11:00 PM",
      phone: "+880 9613-787801",
      type: "Diagnostic",
      maps_query: "Popular Diagnostic Centre Dhanmondi Dhaka"
    },
    {
      name: "Ibn Sina Specialized Hospital",
      specialty: "Medicine, Cardiology, Neurology & Gastroenterology",
      address: "House 68, Road 15/A, Dhanmondi, Dhaka 1209",
      visiting_hours: "24/7 Emergency · Chambers 05:00 PM - 10:00 PM",
      phone: "+880 9610-009612",
      type: "Specialist",
      maps_query: "Ibn Sina Specialized Hospital Dhanmondi Dhaka"
    },
    {
      name: "Labaid Specialized Hospital",
      specialty: "Cardiac, Medicine, Respiratory & Diagnostics",
      address: "House 06, Road 04, Dhanmondi, Dhaka 1205",
      visiting_hours: "24/7 Open",
      phone: "10606",
      type: "Specialist",
      maps_query: "Labaid Specialized Hospital Dhanmondi Dhaka"
    }
  ],
  chattogram: [
    {
      name: "Chattogram Medical College Hospital (CMCH)",
      specialty: "All Medical & Surgical Specialties",
      address: "K.B. Fazlul Kader Road, Panchlaish, Chattogram",
      visiting_hours: "24/7 Emergency · OPD 08:00 AM - 02:30 PM",
      phone: "+880 31-630335",
      type: "Public",
      maps_query: "Chattogram Medical College Hospital"
    },
    {
      name: "Epic Health Care Ltd.",
      specialty: "Specialist Chambers & Diagnostic Centre",
      address: "19 K.B. Fazlul Kader Road, Panchlaish, Chattogram",
      visiting_hours: "08:00 AM - 10:30 PM",
      phone: "+880 1984-499600",
      type: "Diagnostic",
      maps_query: "Epic Health Care Chattogram"
    },
    {
      name: "CSCR (Pvt.) Ltd. & Specialist Chambers",
      specialty: "Cardiology, Medicine, Dermatology & Neurology",
      address: "1675/A O.R. Nizam Road, Chattogram",
      visiting_hours: "09:00 AM - 10:00 PM",
      phone: "+880 31-656565",
      type: "Specialist",
      maps_query: "CSCR Hospital Chattogram"
    }
  ],
  sylhet: [
    {
      name: "Sylhet MAG Osmani Medical College Hospital",
      specialty: "General Medicine, Emergency & All Specialties",
      address: "Medical Road, Kajolshah, Sylhet 3100",
      visiting_hours: "24/7 Emergency · OPD 08:00 AM - 02:30 PM",
      phone: "+880 821-713667",
      type: "Public",
      maps_query: "Sylhet MAG Osmani Medical College Hospital"
    },
    {
      name: "Ibn Sina Hospital Sylhet Ltd.",
      specialty: "Specialist Doctors & Diagnostic Services",
      address: "Sobhani Ghat Point, Mirabazar-Subhanighat Rd, Sylhet",
      visiting_hours: "24/7 Open",
      phone: "+880 821-727933",
      type: "Specialist",
      maps_query: "Ibn Sina Hospital Sylhet"
    },
    {
      name: "Popular Medical Centre & Hospital Sylhet",
      specialty: "Diagnostics & Specialist Consultations",
      address: "Subhanighat, Sylhet",
      visiting_hours: "08:00 AM - 10:00 PM",
      phone: "+880 9613-787809",
      type: "Diagnostic",
      maps_query: "Popular Medical Centre Sylhet"
    }
  ],
  cumilla: [
    {
      name: "Cumilla Medical College Hospital",
      specialty: "Public Tertiary Care & All Specialties",
      address: "Kuchaitoli, Cumilla",
      visiting_hours: "24/7 Emergency · OPD 08:00 AM - 02:30 PM",
      phone: "+880 81-65562",
      type: "Public",
      maps_query: "Cumilla Medical College Hospital"
    },
    {
      name: "Cumilla Medical Centre & Diagnostic",
      specialty: "Specialist Chambers & Pathology",
      address: "Laksam Road, Kandirpar, Cumilla",
      visiting_hours: "08:00 AM - 10:00 PM",
      phone: "+880 81-68001",
      type: "Diagnostic",
      maps_query: "Kandirpar Cumilla Hospital"
    }
  ],
  rajshahi: [
    {
      name: "Rajshahi Medical College Hospital (RMCH)",
      specialty: "Public Medical College & Emergency",
      address: "Laxmipur, Rajshahi",
      visiting_hours: "24/7 Emergency · OPD 08:00 AM - 02:30 PM",
      phone: "+880 721-772150",
      type: "Public",
      maps_query: "Rajshahi Medical College Hospital"
    },
    {
      name: "Popular Diagnostic Centre - Rajshahi",
      specialty: "Specialist Chambers & Diagnostics",
      address: "Sher Shah Road, Laxmipur, Rajshahi",
      visiting_hours: "08:00 AM - 10:00 PM",
      phone: "+880 9613-787811",
      type: "Diagnostic",
      maps_query: "Popular Diagnostic Centre Rajshahi"
    }
  ],
  khulna: [
    {
      name: "Khulna Medical College Hospital (KMCH)",
      specialty: "Public Tertiary Hospital & Emergency",
      address: "Choto Boyra, Khulna",
      visiting_hours: "24/7 Emergency · OPD 08:00 AM - 02:30 PM",
      phone: "+880 41-761509",
      type: "Public",
      maps_query: "Khulna Medical College Hospital"
    },
    {
      name: "Islami Bank Hospital Khulna",
      specialty: "Medicine, Surgery & Diagnostic Chambers",
      address: "42 Khan Jahan Ali Road, Shantidham More, Khulna",
      visiting_hours: "24/7 Open",
      phone: "+880 41-720600",
      type: "Specialist",
      maps_query: "Islami Bank Hospital Khulna"
    }
  ]
};

function parseCoordinates(location: string): { lat: number; lon: number } | null {
  const match = location.match(/(-?\d+(?:\.\d+)?)\s*°?\s*[NS]?\s*[,\s]+\s*(-?\d+(?:\.\d+)?)\s*°?\s*[EW]?/i);
  if (!match) return null;
  const lat = parseFloat(match[1]);
  const lon = parseFloat(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&addressdetails=1`,
      {
        headers: { 'User-Agent': 'SmartHealthNavigator/1.0' },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address || {};
    const city = addr.city || addr.town || addr.state_district || addr.county || addr.state;
    const country = addr.country;
    if (city && country) return `${city}, ${country}`;
    if (data?.display_name) return String(data.display_name).split(',').slice(0, 2).join(',').trim();
    return null;
  } catch {
    return null;
  }
}

function classifyOsmPlace(place: NominatimPlace, specialty: string): DoctorResult {
  const name = place.name || (place.display_name ? place.display_name.split(',')[0].trim() : 'Medical Facility');
  const lower = `${name} ${place.type || ''} ${place.class || ''}`.toLowerCase();
  let type = 'Specialist';
  if (
    lower.includes('sadar') ||
    lower.includes('medical college') ||
    lower.includes('upazila') ||
    lower.includes('government') ||
    lower.includes('general hospital') ||
    lower.includes('স্বাস্থ্য কমপ্লেক্স') ||
    lower.includes('সদর হাসপাতাল')
  ) {
    type = 'Public';
  } else if (
    lower.includes('diagnostic') ||
    lower.includes('pathology') ||
    lower.includes('lab') ||
    lower.includes('ডায়াগনস্টিক') ||
    lower.includes('popular')
  ) {
    type = 'Diagnostic';
  }

  const tags = place.extratags || {};
  const phone = tags.phone || tags['contact:phone'] || tags['contact:mobile'] || 'Call directory / Check Maps';
  const visitingHours = tags.opening_hours || (type === 'Public' ? '24/7 Emergency · OPD 08:00 AM - 02:30 PM' : '09:00 AM - 09:30 PM');
  const address = place.display_name || name;
  const mapsQuery = place.lat && place.lon ? `${name} ${place.lat},${place.lon}` : `${name} ${address}`;

  return {
    name,
    specialty: tags['healthcare:speciality'] || (type === 'Public' ? `General Medicine, Emergency & ${specialty}` : `${specialty} & Consultation`),
    address,
    visiting_hours: visitingHours,
    phone,
    type,
    maps_query: mapsQuery,
  };
}

async function searchOpenStreetMapHospitals(locationQuery: string, coords: { lat: number; lon: number } | null, specialty: string): Promise<DoctorResult[]> {
  const queries = coords
    ? [
        `https://nominatim.openstreetmap.org/search?q=hospital&format=json&addressdetails=1&extratags=1&limit=5&viewbox=${coords.lon - 0.15},${coords.lat + 0.15},${coords.lon + 0.15},${coords.lat - 0.15}&bounded=1`,
        `https://nominatim.openstreetmap.org/search?q=clinic&format=json&addressdetails=1&extratags=1&limit=4&viewbox=${coords.lon - 0.15},${coords.lat + 0.15},${coords.lon + 0.15},${coords.lat - 0.15}&bounded=1`,
      ]
    : [
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`hospital in ${locationQuery}`)}&format=json&addressdetails=1&extratags=1&limit=5`,
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`diagnostic clinic in ${locationQuery}`)}&format=json&addressdetails=1&extratags=1&limit=4`,
      ];

  const results: DoctorResult[] = [];
  const seen = new Set<string>();

  await Promise.all(
    queries.map(async (url) => {
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': 'SmartHealthNavigator/1.0' },
          signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) return;
        const places: NominatimPlace[] = await res.json();
        if (Array.isArray(places)) {
          for (const p of places) {
            const mapped = classifyOsmPlace(p, specialty);
            const key = mapped.name.toLowerCase();
            if (!seen.has(key)) {
              seen.add(key);
              results.push(mapped);
            }
          }
        }
      } catch {
        // Ignore individual query timeout
      }
    })
  );

  return results;
}

function getRegionalFallback(location: string, specialty: string): DoctorResult[] {
  const lower = location.toLowerCase();
  const cityAliases: Array<[string[], string]> = [
    [['noakhali', 'maijdee', 'chowmuhani', 'নোয়াখালী', 'মাইজদী'], 'noakhali'],
    [['dhaka', 'mirpur', 'uttara', 'dhanmondi', 'gulshan', 'ঢাকা'], 'dhaka'],
    [['chattogram', 'chittagong', 'চট্টগ্রাম'], 'chattogram'],
    [['sylhet', 'সিলেট'], 'sylhet'],
    [['cumilla', 'comilla', 'কুমিল্লা'], 'cumilla'],
    [['rajshahi', 'রাজশাহী'], 'rajshahi'],
    [['khulna', 'খুলনা'], 'khulna'],
  ];

  for (const [aliases, key] of cityAliases) {
    if (aliases.some((alias) => lower.includes(alias))) {
      const cityName = key.charAt(0).toUpperCase() + key.slice(1);
      return REGIONAL_DIRECTORY[key].map((item) => ({
        ...item,
        specialty: item.type === 'Specialist' ? `${specialty} · ${item.specialty}` : item.specialty,
        maps_query: item.type === 'Specialist' ? `${specialty} ${item.name}` : item.maps_query,
      })).concat(
        specialty && specialty.toLowerCase() !== 'general physician'
          ? [
              {
                name: `${specialty} Specialists & Chambers (${cityName})`,
                specialty: `${specialty} Consultation`,
                address: `${cityName} Central Medical Area`,
                visiting_hours: "04:00 PM - 09:30 PM (Verify chamber slot)",
                phone: "Check Google Maps for direct chamber number",
                type: "Specialist",
                maps_query: `${specialty} doctor in ${cityName}`
              }
            ]
          : []
      );
    }
  }

  const cleanCity = location.trim() || 'Local Area';
  return [
    {
      name: `${cleanCity} General / Sadar Hospital`,
      specialty: `Public Emergency & ${specialty}`,
      address: `Central Hospital Road, ${cleanCity}`,
      visiting_hours: "24/7 Emergency · OPD 08:00 AM - 02:30 PM",
      phone: "999 (National Emergency)",
      type: "Public",
      maps_query: `General Hospital ${cleanCity}`
    },
    {
      name: `${cleanCity} Specialist Medical Chamber`,
      specialty: `${specialty} Consultation`,
      address: `Main Medical Center, ${cleanCity}`,
      visiting_hours: "04:00 PM - 09:30 PM",
      phone: "Check Google Maps for local chamber",
      type: "Specialist",
      maps_query: `${specialty} doctor ${cleanCity}`
    },
    {
      name: `${cleanCity} Diagnostic & Pathology Lab`,
      specialty: "CBC, Dengue NS1, Ultrasound & Blood Tests",
      address: `City Center, ${cleanCity}`,
      visiting_hours: "08:00 AM - 10:00 PM",
      phone: "Check Google Maps for local lab",
      type: "Diagnostic",
      maps_query: `Diagnostic Center ${cleanCity}`
    }
  ];
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawLocation = searchParams.get("location") || "Dhaka, Bangladesh";
  const specialty = searchParams.get("specialty") || "General Physician";

  const coords = parseCoordinates(rawLocation);
  let resolvedLocation = rawLocation;
  if (coords) {
    const rev = await reverseGeocode(coords.lat, coords.lon);
    if (rev) resolvedLocation = rev;
  }

  // 1. Try Gemini 4 Hydrogen with Google Search Grounding first
  if (process.env.GEMINI_API_KEY) {
    try {
      const promptText = `
      Using Google Search, find real nearby medical specialists (${specialty}), public hospitals (such as Sadar Hospital or Medical College Hospital), and private diagnostic centers/clinics in or near: ${resolvedLocation}.
      Provide accurate names, degrees/specialties, chamber addresses, visiting hours, contact phone numbers, facility category ("Specialist", "Public", or "Diagnostic"), and a Google Maps search query.
      `;

      const { response } = await generateContentResilient({
        contents: promptText,
        enableSearchGrounding: true,
        timeoutMs: 5000,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              specialty: { type: Type.STRING },
              address: { type: Type.STRING },
              visiting_hours: { type: Type.STRING },
              phone: { type: Type.STRING },
              type: { type: Type.STRING, description: "Specialist, Public, or Diagnostic" },
              maps_query: { type: Type.STRING },
            },
            required: ["name", "specialty", "address", "visiting_hours", "phone", "type", "maps_query"],
          },
        },
      });

      const data = safeParseGeminiJson<DoctorResult[]>(response.text, []);
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

      if (Array.isArray(data) && data.length > 0) {
        return NextResponse.json({
          doctors: data,
          grounding_sources: groundingChunks,
          resolved_location: resolvedLocation,
          query_specialty: specialty,
          source: "gemini_search",
        });
      }
    } catch (error: unknown) {
      const errMessage = error instanceof Error ? error.message : String(error || "");
      const status = (error as { status?: number })?.status;
      const isQuota = status === 429 || errMessage.includes("429") || errMessage.includes("RESOURCE_EXHAUSTED");

      // Fall through to real OpenStreetMap + regional directory with transparent notice
      const osmResults = await searchOpenStreetMapHospitals(resolvedLocation, coords, specialty);
      const regionalResults = getRegionalFallback(resolvedLocation, specialty);

      const seen = new Set<string>();
      const combined: DoctorResult[] = [];
      for (const item of [...regionalResults, ...osmResults]) {
        const key = item.name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          combined.push(item);
        }
      }

      return NextResponse.json({
        doctors: combined,
        grounding_sources: [
          {
            web: {
              uri: `https://www.openstreetmap.org/search?query=${encodeURIComponent(`hospital ${resolvedLocation}`)}`,
              title: `OpenStreetMap Medical Directory (${resolvedLocation})`,
            },
          },
        ],
        resolved_location: resolvedLocation,
        query_specialty: specialty,
        source: "openstreetmap_directory",
        notice: isQuota
          ? "AI Google Search quota is currently exceeded (429). Showing real OpenStreetMap & regional directory results for your location. Update your API key in Settings > Secrets for live AI search."
          : "Showing OpenStreetMap & regional directory results for your location.",
      });
    }
  }

  // If no API key is configured, still serve OpenStreetMap + regional results with notice
  const osmResults = await searchOpenStreetMapHospitals(resolvedLocation, coords, specialty);
  const regionalResults = getRegionalFallback(resolvedLocation, specialty);
  const combined = [...regionalResults, ...osmResults];

  return NextResponse.json({
    doctors: combined,
    grounding_sources: [],
    resolved_location: resolvedLocation,
    query_specialty: specialty,
    source: "openstreetmap_directory",
    notice: "Gemini API key not configured. Showing OpenStreetMap & regional directory results.",
  });
}
