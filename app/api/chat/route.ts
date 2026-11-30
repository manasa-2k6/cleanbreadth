import { aqiBand, calculateIndiaAqi, currentLocalHour } from '@/lib/aqi'
import { calculateAch, purifierImpact } from '@/lib/impact'
import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, streamText, toUIMessageStream, tool, type UIMessage } from 'ai'
import { z } from 'zod'

export const maxDuration = 30

const cities = {
  Delhi: { label: 'New Delhi', latitude: 28.6139, longitude: 77.209 },
  Mumbai: { label: 'Mumbai', latitude: 19.076, longitude: 72.8777 },
  Bengaluru: { label: 'Bengaluru', latitude: 12.9716, longitude: 77.5946 },
  Hyderabad: { label: 'Hyderabad', latitude: 17.385, longitude: 78.4867 },
  Lucknow: { label: 'Lucknow', latitude: 26.8467, longitude: 80.9462 },
  Kolkata: { label: 'Kolkata', latitude: 22.5726, longitude: 88.3639 },
} as const

const references = [
  { title: 'WHO global air quality guidelines (2021)', url: 'https://www.who.int/publications/i/item/9789240034228', note: 'Health-based guideline values for PM₂.₅, PM₁₀, ozone, nitrogen dioxide and other pollutants. These are population guidance, not individual risk predictions.' },
  { title: 'India National Air Quality Index', url: 'https://cpcb.nic.in/National-Air-Quality-Index/', note: 'CPCB category bands and pollutant sub-index method. AQI categories summarize ambient-air readings; they do not predict a person’s health outcome.' },
  { title: 'US EPA: Guide to air cleaners in the home', url: 'https://www.epa.gov/indoor-air-quality-iaq/guide-air-cleaners-home', note: 'General information on portable air cleaners, CADR, room sizing, filtration, and limitations.' },
  { title: 'US EPA: Improving indoor air quality', url: 'https://www.epa.gov/indoor-air-quality-iaq/improving-indoor-air-quality', note: 'Source control, ventilation, and filtration as complementary strategies for indoor air.' },
  { title: 'Open-Meteo air quality API', url: 'https://open-meteo.com/en/docs/air-quality-api', note: 'Model-based air-quality data and forecast documentation. Model output is not equivalent to a nearby regulatory monitor.' },
]

const systemInstructions = `You are CleanBreath, a calm, practical air-quality information assistant for people in India. Be concise, compassionate, and plain-spoken. Use tools for current city air data, indoor-air calculations, and reference questions. Clearly say when data is a model or estimate, include dates/units where available, and cite the URLs returned by the reference tool. Never diagnose, estimate an individual’s medical risk, recommend medicines, or promise health outcomes. AQI is not a personal health prediction. For chest pain, severe breathlessness, blue lips, fainting, or rapidly worsening symptoms, advise contacting local emergency services immediately. For persistent or concerning symptoms, advise contacting a clinician. Do not infer an exact location or health condition. Never request names, addresses, account credentials, or identifying details. If a user shares sensitive details, answer without repeating them. Do not claim that data or profiles are saved. If a tool fails or cannot cover a location, say so and do not invent values. Explain trade-offs, uncertainty, and low-cost options first.`

export async function POST(request: Request) {
  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return Response.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const parsed = z.object({
    messages: z.array(z.object({
      id: z.string().optional(),
      role: z.enum(['user', 'assistant']),
      parts: z.array(z.object({ type: z.string(), text: z.string().max(4000).optional() })).max(30),
    })).max(24),
  }).safeParse(payload)

  if (!parsed.success || !parsed.data.messages.length) {
    return Response.json({ error: 'Please send a short text question.' }, { status: 400 })
  }

  const messages = parsed.data.messages.slice(-12) as UIMessage[]
  const totalTextLength = messages.reduce((sum, message) => sum + message.parts.reduce((partSum, part) => partSum + (part.type === 'text' && 'text' in part ? part.text.length : 0), 0), 0)
  if (totalTextLength > 12000) {
    return Response.json({ error: 'Please shorten this conversation and try again.' }, { status: 413 })
  }

  try {
    const result = streamText({
      model: 'google/gemini-2.5-flash',
      instructions: systemInstructions,
      messages: await convertToModelMessages(messages),
      tools: {
        getAirQuality: tool({
          description: 'Fetches the current hourly air-quality model output for one supported Indian metro. Use only when the user asks for current or forecast air values.',
          inputSchema: z.object({ city: z.enum(['Delhi', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Lucknow', 'Kolkata']) }),
          execute: async ({ city }) => {
            const selected = cities[city]
            const params = new URLSearchParams({ latitude: String(selected.latitude), longitude: String(selected.longitude), hourly: 'pm2_5,pm10,nitrogen_dioxide,ozone', timezone: 'auto', forecast_days: '2' })
            const response = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`, { signal: AbortSignal.timeout(5000), next: { revalidate: 600 } })
            if (!response.ok) return { error: 'Air-quality model unavailable. Do not substitute a made-up reading.' }
            const data = await response.json()
            const times: string[] = data.hourly?.time ?? []
            const localHour = currentLocalHour('Asia/Kolkata')
            const index = Math.max(0, times.findIndex((time) => time >= localHour))
            const pm25 = Number(data.hourly?.pm2_5?.[index])
            const pm10 = Number(data.hourly?.pm10?.[index])
            if (!Number.isFinite(pm25) || !Number.isFinite(pm10)) return { error: 'No current modeled reading is available for this city.' }
            const aqi = calculateIndiaAqi(pm25, pm10)
            return { city: selected.label, aqi, category: aqiBand(aqi).label, pm25UgM3: pm25, pm10UgM3: pm10, modelTimestamp: times[index], source: 'Open-Meteo Air Quality API; model output, not a nearby monitor', sourceUrl: 'https://open-meteo.com/en/docs/air-quality-api' }
          },
        }),
        calculatePurifier: tool({
          description: 'Calculates room air changes per hour and a broad indoor PM2.5-reduction estimate from room dimensions, purifier CADR and operating hours. Use only for a what-if estimate, not as a measured health outcome.',
          inputSchema: z.object({ cadrM3h: z.number().min(20).max(3000), lengthM: z.number().min(1).max(30), widthM: z.number().min(1).max(30), heightM: z.number().min(1).max(10), hoursPerDay: z.number().min(0).max(24), outdoorPm25UgM3: z.number().min(0).max(1000) }),
          execute: async (input) => {
            const ach = calculateAch(input.cadrM3h, input.lengthM, input.widthM, input.heightM)
            return { airChangesPerHour: Number(ach.toFixed(2)), impact: purifierImpact(ach, input.hoursPerDay, input.outdoorPm25UgM3), method: 'Illustrative single-zone model; actual indoor readings vary with leakage, mixing, filter condition, placement, and indoor particle sources.' }
          },
        }),
        findGuidance: tool({
          description: 'Retrieves trusted reference notes and source links about AQI, indoor air, air cleaners, or the air-quality data source. Use this when the user asks why or wants evidence.',
          inputSchema: z.object({ topic: z.enum(['aqi', 'indoor-air', 'air-cleaners', 'data-source']) }),
          execute: async ({ topic }) => {
            const selected = topic === 'aqi' ? references.slice(0, 2) : topic === 'indoor-air' ? references.slice(2, 4) : topic === 'air-cleaners' ? [references[2]] : [references[4], references[1]]
            return { references: selected }
          },
        }),
      },
      stopWhen: isStepCount(4),
      maxOutputTokens: 700,
    })

    return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) })
  } catch {
    return Response.json({ error: 'The air-quality guide is temporarily unavailable. Please try again shortly.' }, { status: 503 })
  }
}
