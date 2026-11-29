export type ImpactResult = { valueLow: number; valueCentral: number; valueHigh: number; unit: string; label: 'Calculated' | 'Estimate'; assumptions: string[] }

export function calculateAch(cadrM3h: number, lengthM: number, widthM: number, heightM: number): number {
  if (![cadrM3h, lengthM, widthM, heightM].every(Number.isFinite)) return 0
  const volume = lengthM * widthM * heightM
  if (volume <= 0 || cadrM3h <= 0) return 0
  return cadrM3h / volume
}

function reductionAfterRunTime(purifierAch: number, hours: number, backgroundRemovalAch: number) {
  const totalRemoval = purifierAch + backgroundRemovalAch
  if (purifierAch <= 0 || hours <= 0 || totalRemoval <= 0) return 0
  const residualFraction = backgroundRemovalAch / totalRemoval + purifierAch / totalRemoval * Math.exp(-totalRemoval * hours)
  return Math.max(0, Math.min(100, (1 - residualFraction) * 100))
}

export function purifierImpact(ach: number, hours: number, outdoorPm25: number): ImpactResult {
  const purifierAch = Number.isFinite(ach) ? Math.max(0, ach) : 0
  const runHours = Number.isFinite(hours) ? Math.min(24, Math.max(0, hours)) : 0
  const outdoorConcentration = Number.isFinite(outdoorPm25) ? Math.max(0, outdoorPm25) : 0
  const central = reductionAfterRunTime(purifierAch, runHours, 0.8)
  const low = reductionAfterRunTime(purifierAch, runHours, 1.2)
  const high = reductionAfterRunTime(purifierAch, runHours, 0.6)
  const baselineIndoor = outdoorConcentration * 0.7 * 0.5 / (0.5 + 0.3)
  const avoided = baselineIndoor * central / 100
  return {
    valueLow: Math.round(low), valueCentral: Math.round(central), valueHigh: Math.round(high),
    unit: '% estimated indoor PM2.5 reduction', label: 'Estimate',
    assumptions: [`Single-zone mass balance; estimated ${avoided.toFixed(1)} µg/m³ reduction from a modeled ${baselineIndoor.toFixed(1)} µg/m³ baseline at ${outdoorConcentration.toFixed(1)} µg/m³ outdoor PM₂.₅.`, 'Assumes 0.7 outdoor-to-indoor penetration, 0.5 h⁻¹ air exchange, 0.3 h⁻¹ deposition, steady-state starting concentration, and stated purifier run time. Range varies background removal; not a measured indoor result.'],
  }
}

export function commuteCo2e(distanceKm: number, days: number, carKgPerKm = 0.192, transitKgPerKm = 0.041): ImpactResult {
  const inputs = [distanceKm, days, carKgPerKm, transitKgPerKm].map((value) => Number.isFinite(value) ? Math.max(0, value) : 0)
  const central = inputs[0] * inputs[1] * Math.max(0, inputs[2] - inputs[3])
  return { valueLow: +(central * 0.75).toFixed(1), valueCentral: +central.toFixed(1), valueHigh: +(central * 1.25).toFixed(1), unit: 'kg CO₂e avoided per week', label: 'Estimate', assumptions: ['Illustrative passenger-kilometre factors; actual vehicle occupancy, fuel, and local grid mix vary.', 'Factors are configurable assumptions, not live emissions data.'] }
}
