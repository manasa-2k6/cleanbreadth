export type AirReading = {
  city: string
  pm25: number
  pm10: number
  no2: number
  ozone: number
  aqi: number
  category: string
  source: string
  observedAt: string
  hourly: number[]
  live: boolean
}

const cpcbPm25 = [0, 30, 60, 90, 120, 250, 500]
const cpcbAqi = [0, 50, 100, 200, 300, 400, 500]
const cpcbPm10 = [0, 50, 100, 250, 350, 430, 600]

function subIndex(value: number, concentration: number[], index: number[]) {
  if (!Number.isFinite(value) || value < 0) return 0
  for (let i = 0; i < concentration.length - 1; i += 1) {
    if (value <= concentration[i + 1]) {
      return Math.round(((index[i + 1] - index[i]) / (concentration[i + 1] - concentration[i])) * (value - concentration[i]) + index[i])
    }
  }
  return 500
}

export function calculateIndiaAqi(pm25: number, pm10: number) {
  return Math.max(subIndex(pm25, cpcbPm25, cpcbAqi), subIndex(pm10, cpcbPm10, cpcbAqi))
}

export function aqiBand(aqi: number) {
  if (aqi <= 50) return { label: 'Good', tone: 'good' }
  if (aqi <= 100) return { label: 'Satisfactory', tone: 'satisfactory' }
  if (aqi <= 200) return { label: 'Moderate', tone: 'moderate' }
  if (aqi <= 300) return { label: 'Poor', tone: 'poor' }
  if (aqi <= 400) return { label: 'Very poor', tone: 'very-poor' }
  return { label: 'Severe', tone: 'severe' }
}

export const demoReading: AirReading = {
  city: 'New Delhi', pm25: 86, pm10: 142, no2: 28, ozone: 19, aqi: 173,
  category: 'Moderate', source: 'Demo estimate', observedAt: 'Demo data · not a live measurement',
  hourly: [82, 78, 74, 70, 67, 63, 61, 64, 71, 85, 94, 102, 110, 104, 98, 89, 82, 79, 84, 92, 98, 96, 91, 86], live: false,
}

export async function getAirReading(): Promise<AirReading> {
  try {
    const url = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=28.6139&longitude=77.2090&hourly=pm2_5,pm10,nitrogen_dioxide,ozone,us_aqi&timezone=Asia%2FKolkata&forecast_days=2'
    const response = await fetch(url, { next: { revalidate: 600 }, signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw new Error('Air quality service unavailable')
    const data = await response.json()
    const index = data.hourly.time.findIndex((time: string) => time >= new Date().toISOString().slice(0, 13))
    const safeIndex = Math.max(index, 0)
    const pm25 = Number(data.hourly.pm2_5[safeIndex])
    const pm10 = Number(data.hourly.pm10[safeIndex])
    const aqi = calculateIndiaAqi(pm25, pm10)
    const band = aqiBand(aqi)
    return {
      city: 'New Delhi', pm25, pm10, no2: Number(data.hourly.nitrogen_dioxide[safeIndex] ?? 0),
      ozone: Number(data.hourly.ozone[safeIndex] ?? 0), aqi, category: band.label,
      source: 'Open-Meteo model · CPCB breakpoints', observedAt: `${data.hourly.time[safeIndex]} local time`,
      hourly: data.hourly.pm2_5.slice(safeIndex, safeIndex + 24).map((n: number) => calculateIndiaAqi(n, 0)), live: true,
    }
  } catch {
    return demoReading
  }
}
