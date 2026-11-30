export type PersonaId = 'family' | 'elderly' | 'community'

export const demoPersonas: Array<{
  id: PersonaId
  label: string
  city: 'Delhi' | 'Hyderabad' | 'Lucknow'
  household: string
  guidance: string
}> = [
  {
    id: 'family',
    label: 'Family with toddler · Delhi',
    city: 'Delhi',
    household: 'Family',
    guidance: 'For households with young children, keep outdoor play brief on poor-air days and choose the cleanest available forecast period.',
  },
  {
    id: 'elderly',
    label: 'Elderly couple with asthma · Hyderabad',
    city: 'Hyderabad',
    household: 'Older adults',
    guidance: 'Older adults and people with respiratory conditions may prefer to reduce prolonged strenuous outdoor activity when air quality is poor.',
  },
  {
    id: 'community',
    label: 'Hostel community · Lucknow',
    city: 'Lucknow',
    household: 'Community',
    guidance: 'Share calm, current air-quality guidance with residents and make lower-exposure options easy to coordinate.',
  },
]

export type DailyAction = {
  time: string
  title: string
  text: string
  impact: string
  tag: string
  done: boolean
}

export function getDailyActions(aqi: number, personaId: PersonaId): DailyAction[] {
  const value = Number.isFinite(aqi) ? Math.max(0, Math.min(500, aqi)) : 0
  const poor = value > 200
  const veryPoor = value > 300
  const persona = demoPersonas.find((item) => item.id === personaId) ?? demoPersonas[0]

  const firstAction: DailyAction = personaId === 'community'
    ? {
        time: 'TODAY · COMMUNITY',
        title: veryPoor ? 'Share a calm high-AQI community advisory' : 'Reduce idling at shared pickup points',
        text: veryPoor
          ? 'Share the modeled AQI category, timestamp and source; encourage sensitive residents to limit prolonged outdoor exertion without implying a personal diagnosis.'
          : 'Invite drivers to switch off engines while waiting and coordinate shared trips where practical.',
        impact: 'Makes lower-emission choices easier to coordinate',
        tag: 'Community',
        done: false,
      }
    : {
        time: veryPoor ? 'TODAY · VERY POOR AIR' : 'MORNING · SCHOOL OR ERRANDS',
        title: veryPoor ? 'Move strenuous activity indoors' : poor ? 'Choose a lower-exposure route' : 'Keep the school run low-exposure',
        text: personaId === 'elderly'
          ? veryPoor
            ? 'For an older-adult household, favor indoor activity and avoid prolonged strenuous outdoor exertion. If symptoms worsen, contact a clinician; seek emergency help for severe symptoms.'
            : poor
              ? 'Keep essential trips brief and use a quieter route when available. If breathing symptoms worsen, contact a clinician.'
              : 'Choose a quieter route for essential trips and avoid waiting beside idling traffic.'
          : veryPoor
            ? 'Choose a short indoor movement break instead of prolonged strenuous outdoor activity. If an outdoor trip is essential, keep it brief and away from busy roads.'
            : poor
              ? 'Keep trips brief and use a quieter route when available; avoid waiting beside idling traffic.'
              : 'Choose a quieter side street for the walk, or share a ride when that works for your household.',
        impact: 'Less time breathing near traffic and outdoor particles',
        tag: persona.household,
        done: false,
      }

  const ventilationAction: DailyAction = {
    time: 'DAYTIME · CHECK THE FORECAST',
    title: poor ? 'Time ventilation for a lower reading' : 'Use the cleaner forecast window',
    text: 'Use the lowest PM₂.₅ period shown in the model forecast for brief airing, then close windows if outdoor levels rise. Do not seal a room; maintain required ventilation around fuel-burning appliances and use a working CO alarm.',
    impact: 'Avoids unnecessary outdoor-air exchange while preserving combustion safety',
    tag: 'At home',
    done: false,
  }

  const sourceAction: DailyAction = {
    time: 'EVENING · WHILE COOKING',
    title: 'Use source control first',
    text: 'Run a kitchen exhaust fan during cooking and afterward if available; avoid indoor smoking, incense, aerosol sprays and any indoor burning. Wet-mop rather than dry-sweep dusty floors.',
    impact: 'Reduces avoidable indoor particle sources',
    tag: 'Low cost',
    done: false,
  }

  const respiratorAction: DailyAction = {
    time: 'IF OUTDOOR EXPOSURE IS UNAVOIDABLE',
    title: 'Use a well-fitting respirator where appropriate',
    text: 'Adults may consider a well-fitting N95/FFP2 respirator. Do not put masks on children under 2; cloth and surgical masks offer limited protection from fine particles.',
    impact: 'Can reduce inhaled particles when properly fitted; protection varies',
    tag: 'Conditional',
    done: false,
  }
  return veryPoor
    ? [firstAction, ventilationAction, respiratorAction, sourceAction]
    : [firstAction, ventilationAction, sourceAction]
}
