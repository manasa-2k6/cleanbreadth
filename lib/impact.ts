export type ImpactResult = { valueLow: number; valueCentral: number; valueHigh: number; unit: string; label: 'Calculated' | 'Estimate'; assumptions: string[] }

export function calculateAch(cadrM3h: number, lengthM: number, widthM: number, heightM: number): number {
  const volume = lengthM * widthM * heightM
  if (volume <= 0 || cadrM3h < 0) return 0
  return cadrM3h / volume
}

export function purifierImpact(ach: number, hours: number, outdoorPm25: number): ImpactResult {
  const effectiveHours = Math.max(0, hours)
  const central = Math.min(95, (1 - Math.exp(-Math.max(0, ach) * effectiveHours / 4)) * 65)
  const avoided = outdoorPm25 * central / 100
  return {
    valueLow: Math.round(Math.max(0, central * 0.65)), valueCentral: Math.round(central), valueHigh: Math.round(Math.min(95, central * 1.3)),
    unit: '% estimated indoor PM2.5 reduction', label: 'Estimate',
    assumptions: [`Single-zone room model; estimated ${Math.round(avoided)} µg/m³ outdoor-equivalent avoided at ${outdoorPm25} µg/m³`, 'Range reflects room leakage, filter fit, and mixing; not a measured indoor reading.'],
  }
}

export function commuteCo2e(distanceKm: number, days: number, carKgPerKm = 0.192, transitKgPerKm = 0.041): ImpactResult {
  const central = Math.max(0, distanceKm) * Math.max(0, days) * Math.max(0, carKgPerKm - transitKgPerKm)
  return { valueLow: +(central * 0.75).toFixed(1), valueCentral: +central.toFixed(1), valueHigh: +(central * 1.25).toFixed(1), unit: 'kg CO₂e avoided per week', label: 'Estimate', assumptions: ['Illustrative passenger-kilometre factors; actual vehicle occupancy, fuel, and local grid mix vary.', 'Factors are configurable assumptions, not live emissions data.'] }
}
