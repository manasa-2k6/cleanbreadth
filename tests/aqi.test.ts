import { describe, expect, it } from 'vitest'
import { aqiBand, calculateIndiaAqi, currentLocalHour, demoReading } from '../lib/aqi'

describe('India AQI estimate helpers', () => {
  it('uses the PM2.5 CPCB breakpoint interpolation', () => {
    expect(calculateIndiaAqi(30, 0)).toBe(50)
    expect(calculateIndiaAqi(60, 0)).toBe(100)
    expect(calculateIndiaAqi(250, 0)).toBe(400)
  })

  it('uses the higher pollutant sub-index', () => {
    expect(calculateIndiaAqi(0, 50)).toBe(50)
    expect(calculateIndiaAqi(60, 250)).toBe(200)
  })

  it('keeps invalid concentration inputs non-negative and bounded', () => {
    expect(calculateIndiaAqi(-1, Number.NaN)).toBe(0)
    expect(calculateIndiaAqi(900, 0)).toBe(500)
  })

  it('maps categories at the defined AQI boundaries', () => {
    expect(aqiBand(50).label).toBe('Good')
    expect(aqiBand(51).label).toBe('Satisfactory')
    expect(aqiBand(401).label).toBe('Severe')
  })

  it('formats time in the requested local timezone', () => {
    expect(currentLocalHour('Asia/Kolkata', new Date('2026-05-10T20:30:00.000Z'))).toBe('2026-05-11T02')
  })

  it('keeps the demo AQI consistent with its PM2.5 and PM10 concentrations', () => {
    expect(demoReading.aqi).toBe(calculateIndiaAqi(demoReading.pm25, demoReading.pm10))
    expect(demoReading.category).toBe(aqiBand(demoReading.aqi).label)
  })

  it('clearly labels fallback values as demo data', () => {
    expect(demoReading.live).toBe(false)
    expect(demoReading.source).toContain('Demo')
    expect(demoReading.hourly).toHaveLength(48)
  })
})
