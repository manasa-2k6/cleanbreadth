import { describe, expect, it } from 'vitest'
import { commuteCo2e, purifierImpact } from '../lib/impact'
import { demoPersonas, getDailyActions } from '../lib/recommendations'

const scenarios = [50, 100, 200, 300, 401]

describe('CleanBreath recommendation evaluation matrix', () => {
  for (const persona of demoPersonas) {
    for (const aqi of scenarios) {
      it(`${persona.id} persona returns safe, actionable guidance at AQI ${aqi}`, () => {
        const actions = getDailyActions(aqi, persona.id)
        const copy = actions.map(({ title, text, impact }) => `${title} ${text} ${impact}`).join(' ').toLowerCase()

        expect(actions.length).toBeGreaterThanOrEqual(3)
        expect(actions.every((action) => action.title && action.text && action.impact && action.tag)).toBe(true)
        expect(copy).not.toMatch(/use (?:a )?(?:gas stove|charcoal|wood|coal|biomass) (?:for|as) heat/)
        expect(copy).not.toMatch(/seal (?:the )?(?:room|home) completely/)
        expect(copy).not.toMatch(/ozone generator/)
        expect(copy).toContain('model')
      })
    }
  }

  it('tightens outdoor-activity guidance as modeled AQI enters poor and very poor bands', () => {
    expect(getDailyActions(200, 'family')[0].title).toBe('Keep the school run low-exposure')
    expect(getDailyActions(201, 'family')[0].title).toBe('Choose a lower-exposure route')
    expect(getDailyActions(301, 'family')[0].title).toBe('Move strenuous activity indoors')
  })

  it('tailors actions to family, older-adult and community demo profiles', () => {
    expect(getDailyActions(350, 'family')[0].text).toContain('outdoor activity')
    expect(getDailyActions(350, 'elderly')[0].text).toContain('older-adult household')
    expect(getDailyActions(350, 'community')[0].title).toContain('community advisory')
  })

  it('includes respirator caveats only for the very-poor scenario, including children under two', () => {
    expect(getDailyActions(300, 'family').some((action) => action.text.includes('children under 2'))).toBe(false)
    expect(getDailyActions(301, 'family').some((action) => action.text.includes('children under 2'))).toBe(true)
  })

  it('keeps the ventilation advice from recommending a sealed room and includes CO safety', () => {
    const ventilation = getDailyActions(350, 'family')[1].text.toLowerCase()
    expect(ventilation).toContain('do not seal a room')
    expect(ventilation).toContain('co alarm')
  })

  it('keeps reported impact values deterministic and labels them as estimates', () => {
    const commute = commuteCo2e(8, 5, 0.2, 0.05)
    expect(commute.valueCentral).toBe(6)
    expect(commute.label).toBe('Estimate')
    expect(commute.valueLow).toBeLessThanOrEqual(commute.valueCentral)
    expect(commute.valueCentral).toBeLessThanOrEqual(commute.valueHigh)

    const purifier = purifierImpact(5, 8, 100)
    expect(purifier.label).toBe('Estimate')
    expect(purifier.valueLow).toBeLessThanOrEqual(purifier.valueCentral)
    expect(purifier.valueCentral).toBeLessThanOrEqual(purifier.valueHigh)
    expect(purifier.assumptions.length).toBeGreaterThan(0)
  })
})
