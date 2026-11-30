import { NextResponse } from 'next/server'
import { aqiBand, calculateIndiaAqi, currentLocalHour, type AirReading } from '@/lib/aqi'

const cities = {
  Delhi: { label: 'New Delhi', latitude: 28.6139, longitude: 77.209, timeZone: 'Asia/Kolkata' },
  Mumbai: { label: 'Mumbai', latitude: 19.076, longitude: 72.8777, timeZone: 'Asia/Kolkata' },
  Bengaluru: { label: 'Bengaluru', latitude: 12.9716, longitude: 77.5946, timeZone: 'Asia/Kolkata' },
  Hyderabad: { label: 'Hyderabad', latitude: 17.385, longitude: 78.4867, timeZone: 'Asia/Kolkata' },
  Lucknow: { label: 'Lucknow', latitude: 26.8467, longitude: 80.9462, timeZone: 'Asia/Kolkata' },
  Kolkata: { label: 'Kolkata', latitude: 22.5726, longitude: 88.3639, timeZone: 'Asia/Kolkata' },
} as const

export async function GET(request: Request) {
  const city = new URL(request.url).searchParams.get('city') as keyof typeof cities | null
  if (!city || !(city in cities)) return NextResponse.json({ error: 'Choose a supported city.' }, { status: 400 })

  const selected = cities[city]
  try {
    const params = new URLSearchParams({ latitude: String(selected.latitude), longitude: String(selected.longitude), hourly: 'pm2_5,pm10,nitrogen_dioxide,ozone', timezone: selected.timeZone, forecast_days: '2' })
    const response = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`, { next: { revalidate: 600 }, signal: AbortSignal.timeout(7000) })
    if (!response.ok) throw new Error('Air quality data is unavailable')
    const data = await response.json()
    const times: string[] = data.hourly?.time ?? []
    const index = times.findIndex((time) => time >= currentLocalHour(selected.timeZone))
    const safeIndex = Math.max(index, 0)
    const pm25 = Number(data.hourly?.pm2_5?.[safeIndex])
    const pm10 = Number(data.hourly?.pm10?.[safeIndex])
    if (!Number.isFinite(pm25) || !Number.isFinite(pm10)) throw new Error('Current air quality data is unavailable')
    const aqi = calculateIndiaAqi(pm25, pm10)
    const band = aqiBand(aqi)
    const reading: AirReading = {
      city: selected.label, pm25, pm10, no2: Number(data.hourly?.nitrogen_dioxide?.[safeIndex] ?? 0),
      ozone: Number(data.hourly?.ozone?.[safeIndex] ?? 0), aqi, category: band.label,
      source: 'Open-Meteo model · indicative CPCB breakpoints', observedAt: `${times[safeIndex]} local time`,
      hourly: (data.hourly?.pm2_5 ?? []).slice(safeIndex, safeIndex + 48).map(Number), live: true,
    }
    return NextResponse.json(reading)
  } catch {
    return NextResponse.json({ error: 'Could not load modeled air quality for this city. Please try again.' }, { status: 503 })
  }
}
