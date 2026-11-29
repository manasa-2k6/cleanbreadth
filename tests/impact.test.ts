import { describe, expect, it } from 'vitest'
import { calculateAch, commuteCo2e, purifierImpact } from '../lib/impact'

describe('household impact estimates', () => {
  it('calculates room air changes from CADR and room volume', () => {
    expect(calculateAch(250, 5, 4, 2.5)).toBe(5)
    expect(calculateAch(250, 0, 4, 2.5)).toBe(0)
    expect(calculateAch(Number.POSITIVE_INFINITY, 5, 4, 2.5)).toBe(0)
  })

  it('keeps purifier reduction within its physical range', () => {
    const result = purifierImpact(6.6, 8, 100)
    expect(result.valueLow).toBeGreaterThanOrEqual(0)
    expect(result.valueLow).toBeLessThanOrEqual(result.valueCentral)
    expect(result.valueCentral).toBeLessThanOrEqual(result.valueHigh)
    expect(result.valueHigh).toBeLessThanOrEqual(100)
    expect(result.assumptions.join(' ')).toContain('Single-zone mass balance')
  })

  it('returns no reduction when the purifier is off', () => {
    expect(purifierImpact(6.6, 0, 100).valueCentral).toBe(0)
    expect(purifierImpact(0, 8, 100).valueCentral).toBe(0)
  })

  it('calculates commute change from explicit configurable factors', () => {
    const result = commuteCo2e(8, 5, 0.192, 0.041)
    expect(result.valueCentral).toBe(6)
    expect(result.label).toBe('Estimate')
    expect(result.assumptions.join(' ')).toContain('Illustrative')
  })

  it('handles invalid or negative inputs without negative impact claims', () => {
    expect(calculateAch(-250, 5, 4, 2.5)).toBe(0)
    expect(purifierImpact(Number.NaN, 8, -10).valueCentral).toBe(0)
    expect(commuteCo2e(-8, 5).valueCentral).toBe(0)
  })
})
