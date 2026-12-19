import { compareTime, pythonDate } from './time'
import type { Batch, Observation } from './archive'
import { copy, sensoryTail } from './messages'

type Diagnosis = Omit<Observation, 'id' | 'batch_id' | 'generated_at'>
type Message = Diagnosis['messages'][number]
const rule_registry_version = '2026.07.12-v3'

function message(key: keyof typeof copy, data_used: Message['data_used'], missing_data: string[]): Message {
  const template = copy[key]
  return {...template, hypotheses: [...template.hypotheses], data_used, missing_data}
}

export function diagnose(batch: Batch): Diagnosis {
  const {id: batch_id, sugar_unit, style, has_cap, initial_sugar} = batch
  const ordered = [...batch.measurements].sort((a,b) => compareTime(a.measured_at,b.measured_at))
  const latest = ordered.at(-1)
  if (sugar_unit !== 'babo') {
    const data_missing = ['misura °Babo comparabile']
    if (latest?.temperature_mass == null) data_missing.push('temperatura massa')
    const used = {batch_id, sugar_unit, latest_measurement_id: latest?.id ?? null,
      latest_sugar: latest?.sugar_value ?? null, compatible_primary_series: false}
    return {rule_registry_version, status: latest ? 'insufficient_trend' : 'insufficient_data',
      confidence: 'low', messages: [message('legacy', used, data_missing)],
      data_used: {...used, message_count: 1}, data_missing}
  }
  if (!latest) return {rule_registry_version, status: 'insufficient_data', confidence: 'low',
    messages: [message('empty', {batch_id}, ['misura zuccherina','temperatura massa'])],
    data_used: {batch_id}, data_missing: ['misura Babo/Brix','temperatura massa']}

  const notes = latest.sensory_notes.toLowerCase()
  const messages: Message[] = []
  const data_missing: string[] = []
  const {state, series, outliers, detail} = sugarQuality(ordered)
  let blocked = state === 'unstable_method' || state === 'first_suspect'
  if (state === 'unstable_method') data_missing.push('metodo/campione coerente')
  if (state !== 'valid' && state !== 'suspect_isolated') {
    messages.push(message(state, {sugar_quality_state:state, outlier_ids:outliers, ...detail}, []))
  }

  // Sampling uses the last two raw readings, even if the trend excludes one.
  const prior = ordered.at(-2)
  const hours = prior ? secondsBetween(prior, latest) / 3600 : null
  const sampling = []
  if (hours != null && hours < 4) sampling.push('misura a distanza 4-6 ore')
  if (!latest.measured_after_homogenization) sampling.push('campione omogeneizzato')
  if (sampling.length) {
    blocked = true
    data_missing.push(...sampling)
    if (!messages.length) messages.push(message('sampling_quality', {
      sugar_quality_state:'sampling_quality', latest_interval_hours:hours == null ? null : roundedHours(hours),
      measured_after_homogenization:latest.measured_after_homogenization,
    }, sampling))
  }
  const {instrument, refractometer_correction: correction} = latest
  if (prior && instrument === 'refractometer' && (correction === 'uncorrected' || correction === 'unknown')) {
    blocked = true
    messages.push(message('uncorrected', {instrument, correction}, []))
  }

  const rates: number[] = []
  for (let i=1; i<series.length; i++) {
    const a = series[i-1], b = series[i]
    rates.push((a.sugar_value - b.sugar_value) / Math.max(secondsBetween(a,b) / 86400, 0.01))
  }
  const recent_rate = rates.at(-1) ?? null
  const previous_rate = rates.at(-2) ?? null
  const latest_sugar = latest.sugar_value
  const progress_fraction = initial_sugar <= 0 ? null :
    Math.min(Math.max(initial_sugar - latest_sugar, 0) / initial_sugar, 1)
  const trend = {latest_sugar, recent_rate, progress_fraction}
  const temperature_mass = latest.temperature_mass ?? null
  const temperature_cap = latest.temperature_cap ?? null
  const temps = [temperature_mass, temperature_cap].filter(t => t != null)
  const cold = style === 'white' && Math.min(...temps) <= 15
  const hot = style === 'red' && Math.max(...temps) >= 32
  const missingCap = has_cap && temperature_cap == null
  if (cold || hot) messages.push(message(cold ? 'cold' : 'hot',
    {style, temperature_mass, temperature_cap}, missingCap ? ['temperatura in piu punti'] : []))
  if (missingCap) data_missing.push('temperatura cappello/punto alto')
  if (temperature_mass == null) data_missing.push('temperatura massa')
  const slowdown = !blocked && previous_rate != null && previous_rate > 0.25 &&
    recent_rate != null && recent_rate < previous_rate * 0.45
  const low = recent_rate != null && recent_rate <= 0.1
  const analysis = [...ordered].reverse().find(r => r.alcohol_abv != null)
  const alcohol = {
    alcohol_abv: analysis?.alcohol_abv ?? null,
    alcohol_abv_measured_at: analysis ? pythonDate(analysis.measured_at) : null,
  }
  if (!blocked) {
    const natural = batch.start_type === 'spontaneous' || batch.start_type === 'pied_de_cuve'
    const yan_apa = latest.yan_apa ?? batch.initial_yan_apa ?? null
    const nutrition = progress_fraction != null && progress_fraction >= 0.15 && progress_fraction <= 0.65 &&
      latest_sugar > Math.max(initial_sugar * 0.25, 3) && (yan_apa == null || yan_apa < 150) &&
      (slowdown || (recent_rate != null && recent_rate < 0.8) || /riduzione|h2s|h₂s|solf|uovo|gomma/.test(notes))
    const missingYan = yan_apa == null ? ['YAN/APA'] : []
    if (nutrition) {
      const missing = natural && !notes ? [...missingYan,'note olfattive'] : missingYan
      messages.push({...message(natural ? 'natural' : 'nutrition',
        {progress_fraction, yan_apa, recent_rate, sensory_notes:latest.sensory_notes}, missing),
        confidence: yan_apa == null ? 'low' : 'medium'})
    } else if (slowdown) {
      messages.push(message('slowdown', {recent_rate, previous_rate, latest_sugar}, missingYan))
    }
    const advanced = progress_fraction != null && progress_fraction >= 0.7
    function addRisk(key:'late'|'rescue', evidence:Message['data_used']) {
      const missing = analysis ? [] : ['titolo alcolometrico misurato']
      messages.push({...message(key, {...evidence, ...alcohol}, missing), confidence:analysis ? 'medium' : 'low'})
      data_missing.push(...missing)
    }
    if (slowdown && advanced) addRisk('late', {progress_fraction, recent_rate, yan_apa})
    if (slowdown && !natural && !advanced && latest_sugar > 3) {
      const recent_interventions = [...batch.interventions]
        .sort((a,b) => compareTime(a.occurred_at,b.occurred_at))
        .slice(-3).map(i => i.intervention_type)
      if (!recent_interventions.includes('oxygenation'))
        messages.push(message('oxygen', {recent_rate, recent_interventions}, []))
    }

    if (low && latest_sugar > 2 && progress_fraction != null && progress_fraction >= 0.55)
      addRisk('rescue', trend)

    const sensory_note_categories: NonNullable<Message['data_used']['sensory_note_categories']> = []
    if (/aceto|acetico|acetica|volatile|acesc|acetato/.test(notes)) sensory_note_categories.push('aceto/volatile')
    if (/brett|fenolic[oa]|stalla|cuoio|cerotto|medicinale/.test(notes)) sensory_note_categories.push('fenolico/Brett')
    if (/lattico anomalo|lattica anomala|yogurt|latte|diacetile|topo|mousy|filante|geranio/.test(notes))
      sensory_note_categories.push('lattico anomalo')
    const sensory = sensory_note_categories.length > 0
    const inTail = sensory && progress_fraction != null && progress_fraction >= 0.65 &&
      latest_sugar <= Math.max(initial_sugar * 0.25, 5)
    const residual_sugar = latest.residual_sugar ?? null
    const tail = inTail || (low && ((latest_sugar <= 3 && ordered.length >= 4) || (residual_sugar ?? 0) > 2))
    if (tail || sensory) {
      const ph = latest.ph ?? batch.initial_ph ?? null
      const free_so2 = latest.free_so2 ?? batch.initial_free_so2 ?? null
      const volatile_acidity = latest.volatile_acidity ?? null
      const evidence = {residual_sugar, latest_sugar, ph, free_so2, volatile_acidity, sensory_note_categories}
      const missing = []
      if (residual_sugar == null) missing.push('zuccheri residui')
      if (ph == null) missing.push('pH')
      if (free_so2 == null) missing.push('SO2 libera')
      if (volatile_acidity == null) missing.push('acidità volatile')
      const confidence = missing.length ? 'low' : 'medium'
      if (tail) messages.push({...message('tail', evidence, missing), ...(inTail ? sensoryTail : {}), confidence})
      if (sensory && !inTail) messages.push({...message('sensory', {...evidence, progress_fraction}, missing), confidence})
      data_missing.push(...missing)
    }

    // The nutrition message replaces the priority message, but not its evidence.
    const priority = temperature_mass == null ? ['temperatura massa'] : []
    if (slowdown || low) priority.push(...missingYan)
    if ((low || latest_sugar <= 3) && (latest.ph ?? batch.initial_ph) == null) priority.push('pH')
    if (latest_sugar <= 3 && (latest.free_so2 ?? batch.initial_free_so2) == null) priority.push('SO2 libera')
    data_missing.push(...priority)
    if (priority.length && !nutrition) messages.push({...message('missing', trend, priority),
      message: `Per migliorare la diagnosi inserisci: ${priority.join(', ')}.`})
  }
  if (!messages.length) messages.push(message('regular', trend, []))
  return {rule_registry_version, messages, data_missing:[...new Set(data_missing)].sort(),
    status: blocked ? 'insufficient_trend' :
      messages.some(m=>m.rule_id === copy.rescue.rule_id) ? 'stuck_or_high_risk' :
      messages.some(m=>m.rule_id === copy.tail.rule_id) ? 'long_tail_post_fermentative_risk' :
      messages.some(m=>m.rule_id === copy.sensory.rule_id) ? 'sensory_check' :
      cold || hot ? 'temperature_check' :
      slowdown ? 'slowing' : recent_rate != null && recent_rate < 0.5 ? 'slow_active' : series.length < 3 ? 'insufficient_trend' : 'regular',
    confidence: data_missing.length || messages.some(m => m.confidence === 'low') ? 'low' : ordered.length >= 4 ? 'high' : 'medium',
    data_used: {...trend, batch_id, sugar_unit, latest_measurement_id: latest.id, previous_rate,
      ...alcohol, sugar_quality_state: state,
      trend_measurement_ids: series.map(r => r.id),
      ignored_measurement_ids: state === 'suspect_isolated' ? outliers : [], message_count: messages.length}}
}

type Reading = Batch['measurements'][number]
const secondsBetween = (a:Reading,b:Reading) => compareTime(b.measured_at,a.measured_at) / 1_000_000

// Python round(x, 2) chooses the even hundredth at exact binary ties.
function roundedHours(hours:number) {
  return hours % 0.5 === 0.125 ? Math.floor(hours * 100) / 100 : Number(hours.toFixed(2))
}

function sugarQuality(ordered:Reading[]) {
  const jumps = ordered.flatMap((r,i) => i && r.sugar_value - ordered[i-1].sugar_value > 1 ? [i] : [])
  const outliers = jumps.map(i => ordered[i].id)
  const empty = {previous_sugar:null, suspect_sugar:null, following_sugar:null, instrument:null}
  if (!jumps.length) return {state:'valid', series:ordered, outliers, detail:empty} as const
  if (jumps.length > 1) return {state:'unstable_method', series:[], outliers, detail:empty} as const

  const i = jumps[0]
  const previous_sugar = ordered[i-1].sugar_value
  const following_sugar = ordered[i+1]?.sugar_value ?? null
  const detail = {previous_sugar, suspect_sugar:ordered[i].sugar_value, following_sugar, instrument:ordered[i].instrument}
  if (following_sugar == null)
    return {state:'first_suspect', series:ordered.slice(0,i), outliers, detail} as const
  if (following_sugar <= previous_sugar + 0.5)
    return {state:'suspect_isolated', series:ordered.filter((_,index) => index !== i), outliers, detail} as const
  return {state:'confirmed_shift', series:ordered.slice(i), outliers, detail} as const
}
