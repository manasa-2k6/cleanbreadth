import { CleanBreathApp } from '@/components/cleanbreath-app'
import { getAirReading } from '@/lib/aqi'

export default async function Page() {
  const reading = await getAirReading()
  return <CleanBreathApp reading={reading} />
}
