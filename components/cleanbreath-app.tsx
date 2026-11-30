'use client'

import { useMemo, useState } from 'react'
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpen, Check, ChevronDown, CircleHelp, Cloud, Droplets, HeartPulse, Home, Leaf, MapPin, Menu, Moon, Mountain, ShieldCheck, SlidersHorizontal, Sparkles, Sun, Wind, X } from 'lucide-react'
import type { AirReading } from '@/lib/aqi'
import { aqiBand } from '@/lib/aqi'
import { calculateAch, commuteCo2e, purifierImpact } from '@/lib/impact'
import { AssistantPanel } from '@/components/assistant-panel'

type Props = { reading: AirReading }
const personas = ['Family with toddler · Delhi', 'Elderly couple · Hyderabad', 'Hostel community · Lucknow']
const nav = [
  { id: 'Today', icon: Home }, { id: 'IAQ Lab', icon: Wind }, { id: 'Alternatives', icon: Leaf },
  { id: 'My impact', icon: Activity }, { id: 'Community', icon: Mountain }, { id: 'How it works', icon: BookOpen },
]
const actions = [
  { time: 'MORNING · 7:00–9:00', title: 'Keep the school run low-exposure', text: 'Choose the quieter side street for the walk, or share a ride. Keep windows closed while traffic is heaviest.', impact: 'Less time beside idling traffic', icon: '↗', tag: 'Family', done: false },
  { time: 'DAYTIME · 12:00–3:00', title: 'Air out rooms in the better window', text: 'Forecast PM₂.₅ is lower around midday. Open opposite windows briefly, then close them as levels climb.', impact: 'A short, well-timed air exchange', icon: '⌁', tag: 'At home', done: false },
  { time: 'EVENING · 5:00–8:00', title: 'Cook with the exhaust on', text: 'Use the kitchen exhaust fan during cooking and for 15 minutes after. Prefer covered pans and avoid indoor burning.', impact: 'Reduces particles from cooking', icon: '⌂', tag: 'At home', done: true },
]

function MetricPill({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="metric-pill"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
}

function TrendChart({ values, aqi }: { values: number[]; aqi: number }) {
  const points = values.slice(0, 48)
  const max = Math.max(...points, 1)
  const path = points.map((value, i) => `${(i / Math.max(points.length - 1, 1)) * 100},${100 - (value / max) * 78}`).join(' ')
  return <div className="chart-wrap" aria-label="Hourly air quality trend, next 48 hours">
    <div className="chart-labels"><span>PM₂.₅ forecast · µg/m³</span><span className="chart-key"><i /> Next 48 hours</span></div>
    <svg className="trend-chart" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Forecast trend based on current AQI ${aqi}`}>
      {[20, 45, 70].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} className="grid-line" />)}
      <polyline points={path} className="chart-area" />
      <polyline points={path} className="chart-line" />
    </svg>
    <div className="chart-times"><span>Now</span><span>+6 h</span><span>+12 h</span><span>+24 h</span><span>+48 h</span></div>
    <div className="best-window"><Sun size={15} /><span><strong>Forecast low point</strong> · {Math.round(Math.min(...points))} µg/m³ PM₂.₅ modeled in this 48-hour window; choose a relatively cleaner period for brief airing.</span></div>
  </div>
}

function ExplainModal({ close }: { close: () => void }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <section className="explain-modal" role="dialog" aria-modal="true" aria-labelledby="explain-title">
      <button className="icon-button modal-close" onClick={close} aria-label="Close explanation"><X size={18} /></button>
      <span className="eyebrow">HOW WE CALCULATE</span><h2 id="explain-title">A useful estimate, not a promise.</h2>
      <p>Air-cleaner impact is calculated from clean-air delivery rate, room volume and run time with a single-room model. The displayed range allows for room leakage, filter fit and imperfect mixing.</p>
      <div className="formula-box"><span>Room air changes per hour</span><code>ACH = CADR (m³/h) ÷ room volume (m³)</code></div>
      <p>Indoor results depend on outdoor air entering the room, particle sources and where the purifier sits. We do not measure your indoor air, so the app never labels this as a measured result.</p>
      <button className="primary-button" onClick={close}>Got it</button>
    </section>
  </div>
}

export function CleanBreathApp({ reading }: Props) {
  const [activeTab, setActiveTab] = useState('Today')
  const [currentReading, setCurrentReading] = useState(reading)
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [persona, setPersona] = useState(personas[0])
  const [showPersonas, setShowPersonas] = useState(false)
  const [demoAqi, setDemoAqi] = useState(currentReading.aqi)
  const [isDemo, setIsDemo] = useState(false)
  const [checked, setChecked] = useState([false, false, true])
  const [lowEffort, setLowEffort] = useState(true)
  const [showExplain, setShowExplain] = useState(false)
  const [roomCadr, setRoomCadr] = useState(250)
  const [chatOpen, setChatOpen] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [communitySize, setCommunitySize] = useState(200)
  const [participation, setParticipation] = useState(50)
  const band = aqiBand(demoAqi)
  const trend = useMemo(() => currentReading.hourly.map((value) => isDemo ? Math.round(value * demoAqi / Math.max(currentReading.aqi, 1)) : value), [currentReading.hourly, isDemo, demoAqi, currentReading.aqi])
  const ach = calculateAch(roomCadr, 4, 3.5, 2.7)
  const purifier = purifierImpact(ach, 8, currentReading.pm25)
  const commute = commuteCo2e(8, 5)
  const scenarioActions = actions.map((action, index) => {
    if (!isDemo) return action
    if (demoAqi >= 301 && index === 0) return { ...action, time: 'TODAY · VERY POOR AIR', title: 'Move strenuous activity indoors', text: 'Skip hard outdoor exercise in this simulated scenario. Choose a short indoor movement break instead.', impact: 'Less time breathing heavily outdoors' }
    if (demoAqi >= 301 && index === 1) return { ...action, time: 'TODAY · CHECK THE FORECAST', title: 'Keep windows closed during higher readings', text: 'Use the lower-pollution forecast window for a brief air exchange, then close windows again.', impact: 'Avoids unnecessary outdoor-air exchange' }
    if (demoAqi >= 201 && index === 0) return { ...action, title: 'Choose a lower-exposure school run', text: 'Avoid the busiest road edge where possible and keep the trip brief. Consider sharing a ride.', impact: 'Less time beside traffic' }
    return action
  })
  const visibleActions = lowEffort ? scenarioActions.slice(0, 3) : scenarioActions

  async function changeLocation(city: string) {
    if (locationLoading || city === currentReading.city) return
    setLocationLoading(true)
    setLocationError('')
    try {
      const response = await fetch(`/api/air-quality?city=${encodeURIComponent(city)}`)
      const nextReading = await response.json()
      if (!response.ok) throw new Error(nextReading.error || 'Could not update location.')
      setCurrentReading(nextReading as AirReading)
      setDemoAqi(nextReading.aqi)
      setIsDemo(false)
    } catch (error) {
      setLocationError(error instanceof Error ? error.message : 'Could not update location.')
    } finally {
      setLocationLoading(false)
    }
  }

  function renderToday() {
  const localHour = Number(currentReading.observedAt.slice(11, 13))
  const greeting = Number.isFinite(localHour) ? localHour < 12 ? 'Good morning' : localHour < 17 ? 'Good afternoon' : 'Good evening' : 'Hello'
  return <>
      <div className="greeting-row"><div><div className="eyebrow">YOUR DAILY BRIEFING <span className="dot-separator">·</span> CLEAR STEPS FOR TODAY</div><h1>Good morning, Asha.</h1><p className="subheading">Small choices today can make the air around you a little easier.</p></div><button className="icon-button alert-button" aria-label="Notifications"><Bell size={18} /><span /></button></div>
      <section className="air-hero" aria-label="Current air quality">
        <div className="air-hero-main"><div className="air-topline"><span className={`aqi-dot ${band.tone}`} /><span className="eyebrow">{isDemo ? 'SIMULATED AQI SCENARIO' : 'AIR QUALITY NOW'}</span><span className="live-badge">{isDemo ? 'DEMO' : currentReading.live ? 'LIVE MODEL' : 'DEMO DATA'}</span></div>
          <div className="location-line"><MapPin size={15} /><span>{currentReading.city}, India</span><label className="sr-only" htmlFor="city-select">Change location</label><select id="city-select" className="location-select" value={currentReading.city === 'New Delhi' ? 'Delhi' : currentReading.city} disabled={locationLoading} onChange={(event) => void changeLocation(event.target.value)}><option value="Delhi">Change location</option><option value="Mumbai">Mumbai</option><option value="Bengaluru">Bengaluru</option><option value="Hyderabad">Hyderabad</option><option value="Kolkata">Kolkata</option></select>{locationLoading && <span role="status">Loading…</span>}{locationError && <span role="alert">{locationError}</span>}</div>
          <div className="aqi-score-row"><strong>{demoAqi}</strong><div><span className={`aqi-category ${band.tone}`}>{band.label}</span><span className="aqi-sub">Indicative CPCB-breakpoint estimate · hourly model, not regulatory 24-hour AQI</span></div></div>
          <p className="air-summary">{demoAqi >= 200 ? 'Sensitive groups should reduce prolonged outdoor exertion today.' : 'A few thoughtful adjustments can help lower exposure for your household.'}</p>
        </div>
        <div className="air-hero-side"><div className="sunrise-art"><div className="sun-disc" /><div className="horizon" /><div className="haze haze-one" /><div className="haze haze-two" /><span className="art-caption">A clearer plan starts here</span></div><div className="data-footnote"><span>{currentReading.source}</span><span>{currentReading.observedAt}</span></div></div>
        <div className="pollutant-row"><MetricPill label="PM₂.₅" value={`${Math.round(currentReading.pm25)} µg/m³`} note="WHO daily guide: 15" /><MetricPill label="PM₁₀" value={`${Math.round(currentReading.pm10)} µg/m³`} note="India 24h standard: 60" /><MetricPill label="NO₂" value={`${Math.round(currentReading.no2)} µg/m³`} note="Modelled" /><MetricPill label="O₃" value={`${Math.round(currentReading.ozone)} µg/m³`} note="Modelled" /></div>
      </section>
      <div className="data-note"><ShieldCheck size={16} /><span>Air values are modelled, not nearby monitor readings. The displayed AQI is an indicative estimate from hourly values—not the regulatory 24-hour AQI. Reference values: WHO 2021 PM₂.₅ (15 µg/m³) and India NAAQS 24-hour PM₂.₅ (60 µg/m³).</span><button onClick={() => setShowExplain(true)} aria-label="Explain air quality data"><CircleHelp size={16} /></button></div>
      <div className="dashboard-grid"><section className="card chart-card"><div className="section-heading"><div><span className="eyebrow">PLAN AHEAD</span><h2>Next 48 hours of air</h2></div><button className="quiet-button">48 hours <ChevronDown size={14} /></button></div><TrendChart values={trend} aqi={demoAqi} /></section>
        <section className="card why-card"><span className="eyebrow">THE OUTLOOK</span><h2>What&apos;s shaping the air?</h2><div className="weather-row"><div className="weather-icon"><Cloud size={19} /></div><div><strong>Still air can hold pollution close</strong><p>Forecast-based context, not a confirmed pollution source.</p></div></div><div className="weather-facts"><span><Wind size={14} /> Light winds</span><span><Droplets size={14} /> Dry conditions</span></div><div className="soft-callout"><span className="callout-icon"><HeartPulse size={17} /></span><p><strong>For your household</strong><br />With a young child at home, keep outdoor play short and choose the cleanest available time.</p></div></section>
      </div>
      <section className="plan-section"><div className="section-heading plan-heading"><div><span className="eyebrow">YOUR PERSONAL PLAN</span><h2>Three things to do today</h2><p>Built for {persona.toLowerCase()} · refreshed for today&apos;s air</p></div><div className="mode-toggle"><button className={!lowEffort ? 'selected' : ''} onClick={() => setLowEffort(false)}>Go further</button><button className={lowEffort ? 'selected' : ''} onClick={() => setLowEffort(true)}>Low effort</button></div></div>
        <div className="action-list">{visibleActions.map((action, index) => <article className={`action-card ${checked[index] ? 'is-done' : ''}`} key={action.title}><button className="check-button" onClick={() => setChecked((current) => current.map((value, i) => i === index ? !value : value))} aria-label={`${checked[index] ? 'Mark incomplete' : 'Mark done'}: ${action.title}`}>{checked[index] && <Check size={15} />}</button><div className="action-content"><span className="eyebrow action-time">{action.time}</span><h3>{action.title}</h3><p>{action.text}</p><div className="action-bottom"><span className="impact-chip"><Sparkles size={13} /> DIRECT IMPACT <b>{action.impact}</b></span><span className="action-tag">{action.tag}</span></div></div><button className="action-more" aria-label={`Explain ${action.title}`} onClick={() => setShowExplain(true)}><ArrowRight size={17} /></button></article>)}</div>
      </section>
      <div className="lower-grid"><section className="card quick-iaq"><div className="quick-icon mint"><Wind size={19} /></div><div><span className="eyebrow">INDOOR AIR</span><h3>Start with the source</h3><p>Use your kitchen exhaust while cooking. It&apos;s free, immediate, and helps reduce particles at the source.</p><button className="inline-link" onClick={() => setActiveTab('IAQ Lab')}>Explore IAQ tips <ArrowRight size={14} /></button></div></section><section className="card quick-community"><div className="quick-icon peach"><Leaf size={19} /></div><div><span className="eyebrow">TOGETHER, BETTER</span><h3>Cleaner air is a team effort</h3><p>Coordinate one car-free school run or a no-idling reminder with your neighbours.</p><button className="inline-link" onClick={() => setActiveTab('Community')}>Open community plan <ArrowRight size={14} /></button></div></section></div>
    </>
  }

  function renderIaq() {
    return <><div className="greeting-row"><div><span className="eyebrow">INDOOR AIR QUALITY LAB</span><h1>Make your home a cleaner-air haven.</h1><p className="subheading">Start with source control. Then use ventilation and filtration where they help most.</p></div></div><section className="card lab-card"><div className="section-heading"><div><span className="eyebrow">ROOM SETUP WIZARD</span><h2>Right-size your purifier</h2></div><span className="calculated-pill">CALCULATED</span></div><p className="body-copy">A 4 × 3.5 m bedroom with a 2.7 m ceiling has about 38 m³ of air volume.</p><label className="field-label" htmlFor="cadr">Purifier CADR <span>{roomCadr} m³/h</span></label><input id="cadr" className="range-input" type="range" min="80" max="600" step="10" value={roomCadr} onChange={(event) => setRoomCadr(Number(event.target.value))} /><div className="wizard-results"><div><span>Estimated air changes</span><strong>{ach.toFixed(1)} <small>ACH</small></strong><small>Target 4–5 ACH during smoggy periods</small></div><div><span>Estimated reduction</span><strong>{purifier.valueLow}–{purifier.valueHigh}<small>%</small></strong><small>{purifier.label} · range, not a room measurement</small></div></div><button className="text-link" onClick={() => setShowExplain(true)}>Explain this estimate <ArrowRight size={14} /></button></section><div className="section-heading sub-section"><div><span className="eyebrow">LOW-COST FIRST</span><h2>Practical steps that add up</h2></div></div><div className="tip-grid">{[['01', 'Stop particles at the source', 'Avoid indoor smoking, incense and aerosol sprays. Use an exhaust fan while cooking.'], ['02', 'Time your ventilation', 'Open windows when outdoor PM₂.₅ is lower. Close them during nearby traffic peaks.'], ['03', 'Choose filtration carefully', 'A HEPA purifier sized for the room can help. Avoid ozone-generating ionizers.'], ['04', 'Keep surfaces dust-aware', 'Wet-mop or use a well-sealed HEPA vacuum instead of dry sweeping.']].map(([num, title, copy]) => <article className="card tip-card" key={num}><span className="tip-number">{num}</span><h3>{title}</h3><p>{copy}</p><span className="evidence-label">Evidence-informed · practical guidance</span></article>)}</div><div className="notice-box"><ShieldCheck size={17} /><p><strong>Safety note:</strong> Never burn charcoal or biomass indoors. Don&apos;t seal a room completely if using fuel-burning appliances; keep adequate ventilation and use a carbon monoxide alarm. Houseplants have negligible effect on room-scale PM₂.₅.</p></div></>
  }

  function renderAlternatives() {
    return <><div className="greeting-row"><div><span className="eyebrow">SUSTAINABLE ALTERNATIVES</span><h1>Choose a lighter footprint.</h1><p className="subheading">Options ranked for practical change, with honest trade-offs and no one-size-fits-all.</p></div></div><div className="category-tabs">{['Transport', 'Home', 'Cooking', 'Waste', 'Community'].map((name, i) => <button className={i === 0 ? 'selected' : ''} key={name}>{name}</button>)}</div><div className="alternative-feature"><div className="alternative-copy"><span className="eyebrow">A SMALL SWITCH, A REAL DIFFERENCE</span><h2>Trade one car commute for a shared ride.</h2><p>For an 8 km commute, 5 days a week, a shared transit trip can reduce estimated travel emissions compared with a solo car trip. The exact benefit depends on vehicle occupancy and the local energy mix.</p><div className="alternatives-stats"><div><span>ESTIMATED SAVING</span><strong>{commute.valueLow}–{commute.valueHigh} kg</strong><small>CO₂e / week · {commute.label}</small></div><div><span>EFFORT</span><strong>Low–medium</strong><small>Coordinate your route</small></div></div><button className="primary-button" onClick={() => setShowExplain(true)}>Explain this estimate <ArrowRight size={15} /></button></div><div className="route-visual"><div className="route-line"><span className="route-dot start" /><span className="route-dot end" /></div><div className="route-label origin">HOME <span>8 km</span></div><div className="route-label destination">WORK</div><div className="route-option"><span className="route-transport">CAR → METRO</span><span className="route-badge">GOOD FIT</span></div></div></div><div className="section-heading sub-section"><div><span className="eyebrow">OTHER OPTIONS</span><h2>Choose what fits your day</h2></div></div><div className="tip-grid alternatives-grid">{[['Ride together', 'Carpool for school or work trips. Low cost; coordinate pickup times.', 'Feasible'], ['Walk or cycle', 'For shorter trips when conditions and safe routes allow. Check the AQI first.', 'Free'], ['Avoid open burning', 'Keep leaves and household waste out of fires. Separate waste for collection.', 'Free'], ['Layer up indoors', 'Warm clothing and blankets can reduce reliance on fuel-burning heaters.', 'Low cost']].map(([title, copy, tag]) => <article className="card alternative-card" key={title}><span className="alternative-icon"><Leaf size={17} /></span><span className="action-tag">{tag}</span><h3>{title}</h3><p>{copy}</p></article>)}</div></>
  }

  function renderImpact() {
    const completed = checked.filter(Boolean).length
    return <><div className="greeting-row"><div><span className="eyebrow">YOUR WEEK, IN PERSPECTIVE</span><h1>Every small step counts.</h1><p className="subheading">A personal tracker of completed habits and transparent impact estimates.</p></div></div><div className="impact-summary"><article className="impact-total"><span className="eyebrow">THIS WEEK</span><strong>{completed}<small> / 7</small></strong><p>actions completed</p><div className="progress-track"><span style={{ width: `${Math.min(completed / 7 * 100, 100)}%` }} /></div><span className="streak-label">A steady start</span></article><article className="card impact-stat"><div className="quick-icon mint"><Wind size={18} /></div><span className="eyebrow">INDOOR AIR</span><strong>Estimated improvement</strong><p>Using a purifier may reduce indoor particles. Your room result depends on CADR, leakage and use.</p><button className="inline-link" onClick={() => setActiveTab('IAQ Lab')}>See room estimate <ArrowRight size={14} /></button></article><article className="card impact-stat"><div className="quick-icon peach"><Leaf size={18} /></div><span className="eyebrow">TRAVEL</span><strong>{commute.valueCentral} kg <small>CO₂e / week</small></strong><p>Illustrative estimate for an 8 km daily commute shifted to shared transit, five days.</p><button className="inline-link" onClick={() => setShowExplain(true)}>Explain the math <ArrowRight size={14} /></button></article></div><section className="card impact-explainer"><span className="eyebrow">A NOTE ON HEALTH</span><h2>Guidelines, not predictions.</h2><p>WHO and India NAAQS values provide reference points for air quality. They are not individual health forecasts. We do not calculate personal disease risk or promise a specific health outcome.</p><button className="text-link" onClick={() => setShowExplain(true)}>How calculations work <ArrowRight size={14} /></button></section></>
  }

  function renderCommunity() {
    const total = communitySize * participation / 100
    return <><div className="greeting-row"><div><span className="eyebrow">COMMUNITY MODE</span><h1>Cleaner air, together.</h1><p className="subheading">A practical, shareable plan for your school, RWA or neighbourhood group.</p></div></div><section className="community-banner"><div><span className="eyebrow">THIS WEEK&apos;S COMMUNITY FOCUS</span><h2>Make the school run a little cleaner.</h2><p>One coordinated action can be easier than asking every family to change everything at once.</p></div><div className="community-symbol"><Mountain size={48} strokeWidth={1.3} /><span>TOGETHER</span></div></section><div className="section-heading sub-section"><div><span className="eyebrow">A SIMPLE 7-DAY PLAN</span><h2>Start with these shared actions</h2></div></div><div className="community-list">{[['01', 'Set a no-idling reminder', 'Ask drivers to switch off engines while waiting at the gate.', 'School lead · Today'], ['02', 'Coordinate one car-free day', 'Share safe walking, cycling and carpool options with families.', 'Volunteer group · This week'], ['03', 'Share a calm air advisory', 'Post today’s AQI category and remind sensitive groups to take it easy outdoors.', 'RWA admin · Daily'], ['04', 'Keep leaves and waste out of fires', 'Post collection timings and a simple waste-separation reminder.', 'Neighbourhood team · Ongoing']].map(([num, title, copy, owner]) => <article className="card community-action" key={num}><span className="tip-number">{num}</span><div><h3>{title}</h3><p>{copy}</p><span className="action-tag">{owner}</span></div><Check className="community-check" size={17} /></article>)}</div><section className="card participation-card"><div><span className="eyebrow">PARTICIPATION SCENARIO</span><h2>See what participation could mean</h2><p>Scenario only—does not represent measured community reductions.</p></div><label htmlFor="households">Households <input id="households" type="number" min="1" value={communitySize} onChange={(e) => setCommunitySize(Math.max(1, Number(e.target.value)))} /></label><label htmlFor="participation">Participating <strong>{participation}%</strong><input id="participation" type="range" min="0" max="100" value={participation} onChange={(e) => setParticipation(Number(e.target.value))} /></label><div className="scenario-total"><strong>{Math.round(total)}</strong><span>households in this scenario</span></div></section><button className="primary-button share-button" onClick={() => window.print()}>Print community plan <ArrowRight size={15} /></button></>
  }

  function renderHow() {
    return <><div className="greeting-row"><div><span className="eyebrow">TRANSPARENCY & TRUST</span><h1>How CleanBreath works.</h1><p className="subheading">A calm companion for informed choices—not a monitor, clinician or source of certainty.</p></div></div><div className="how-grid">{[['01', 'Air data', 'Open-Meteo modelled air quality and forecast data for New Delhi. No ground-station reading is shown here. India AQI is calculated from PM₂.₅ and PM₁₀ using CPCB breakpoint bands.'], ['02', 'Practical guidance', 'Recommendations prioritize source control, timing and low-cost steps. Guidance is general and should be adapted to your home and local conditions.'], ['03', 'Impact estimates', 'Deterministic calculations use stated assumptions, formulas and ranges. The values are estimates, not observed indoor reductions or guaranteed emissions savings.'], ['04', 'Privacy', 'This demo does not save a profile or send personal details to an AI service. Location is currently set to New Delhi for the live-data demonstration.']].map(([num, title, copy]) => <article className="card how-card" key={num}><span className="tip-number">{num}</span><h2>{title}</h2><p>{copy}</p></article>)}</div><section className="notice-box medical-note"><HeartPulse size={18} /><p><strong>Not medical advice.</strong> For breathlessness, chest pain, wheezing, severe cough, dizziness, or worsening symptoms in an infant or older adult, contact a clinician or local emergency services. Do not change prescribed treatment based on this app.</p></section><section className="card sources-card"><span className="eyebrow">SOURCES & LIMITS</span><h2>Reference points we use</h2><ul><li>Open-Meteo Air Quality API: modelled pollutant values and forecast.</li><li>CPCB National Air Quality Index breakpoint bands for PM₂.₅ and PM₁₀.</li><li>WHO Global Air Quality Guidelines (2021): PM₂.₅ 24-hour guideline of 15 µg/m³.</li><li>India NAAQS: PM₂.₅ 24-hour standard of 60 µg/m³.</li></ul><p>Modelled values may differ from local monitoring stations. Forecasts, room conditions and emission factors introduce uncertainty. This product does not diagnose illness or predict individual outcomes.</p></section></>
  }

  const pageContent: Record<string, () => React.ReactNode> = { Today: renderToday, 'IAQ Lab': renderIaq, Alternatives: renderAlternatives, 'My impact': renderImpact, Community: renderCommunity, 'How it works': renderHow }

  return <main className="app-shell"><aside className={`sidebar ${mobileNav ? 'mobile-open' : ''}`}><div className="brand"><span className="brand-mark"><Wind size={19} strokeWidth={2.2} /></span><span>cleanbreath<span className="brand-dot">.</span></span><button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X size={18} /></button></div><div className="profile-switcher"><button className="profile-button" onClick={() => setShowPersonas(!showPersonas)}><span className="avatar">A</span><span className="profile-copy"><strong>{persona.split(' · ')[0]}</strong><small>{persona.split(' · ')[1]} · Family</small></span><ChevronDown size={15} /></button>{showPersonas && <div className="persona-menu">{personas.map((item) => <button key={item} onClick={() => { setPersona(item); setShowPersonas(false) }}>{item}</button>)}</div>}</div><nav aria-label="Main navigation">{nav.map(({ id, icon: Icon }) => <button key={id} className={`nav-item ${activeTab === id ? 'active' : ''}`} onClick={() => { setActiveTab(id); setMobileNav(false) }}><Icon size={17} strokeWidth={1.8} /><span>{id}</span>{id === 'Today' && <span className="nav-indicator" />}</button>)}</nav><div className="sidebar-bottom"><div className="demo-card"><div className="demo-title"><span className="demo-indicator" /><strong>Guided demo</strong><span className="eyebrow">ON</span></div><p>Preview how advice changes across air quality levels.</p><div className="demo-level"><span>{band.label}</span><strong>{demoAqi}</strong></div><input aria-label="Adjust simulated air quality" type="range" min="40" max="450" step="5" value={demoAqi} onChange={(e) => { setDemoAqi(Number(e.target.value)); setIsDemo(true) }} /></div><button className="nav-item settings-item" onClick={() => setActiveTab('How it works')}><SlidersHorizontal size={17} /><span>Preferences</span></button><div className="privacy-mini"><ShieldCheck size={14} /><span>Your health, your pace. No tracking.</span></div></div></aside>
    {mobileNav && <button className="mobile-overlay" aria-label="Close menu" onClick={() => setMobileNav(false)} />}
    <div className="main-column"><header className="topbar"><button className="icon-button menu-toggle" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu size={19} /></button><div className="crumb"><span>CleanBreath</span><span>/</span><strong>{activeTab}</strong></div><div className="topbar-right"><span className="data-status"><span className={currentReading.live && !isDemo ? 'status-live' : 'status-demo'} />{currentReading.live && !isDemo ? 'Model data updated' : 'Demo mode'}</span><button className="icon-button" aria-label="Open help" onClick={() => setActiveTab('How it works')}><CircleHelp size={17} /></button></div></header>
      <div className="page-content">{pageContent[activeTab]()}</div><footer className="page-footer"><span>CleanBreath Companion <span className="dot-separator">·</span> Grounded in guidance, honest about uncertainty.</span><button onClick={() => setActiveTab('How it works')}>Sources & safety <ArrowUpRight size={13} /></button></footer></div>
    <button className="chat-launch" onClick={() => setChatOpen(!chatOpen)} aria-label={chatOpen ? 'Close helper' : 'Open air quality helper'}>{chatOpen ? <X size={20} /> : <Sparkles size={19} />}<span>{chatOpen ? 'Close' : 'Ask CleanBreath'}</span></button>
    <AssistantPanel open={chatOpen} onClose={() => setChatOpen(false)} />
    {showExplain && <ExplainModal close={() => setShowExplain(false)} />}
  </main>
}
