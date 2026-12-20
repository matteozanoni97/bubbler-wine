import { z } from 'zod'

const id = z.number().int().positive()
const date = z.iso.datetime({ offset: true })
const text = z.string().max(16000)
const optional = (min: number, max: number) => z.number().min(min).max(max).nullish()
const instrument = z.enum(['mustimeter', 'densimeter', 'refractometer', 'lab', 'other'])
const event = { id, batch_id: id, created_at: date }

const reading = z.strictObject({
  ...event, measured_at: date, updated_at: date,
  sugar_value: z.number().min(-10).max(45), instrument,
  refractometer_correction: z.enum(['not_applicable', 'corrected', 'uncorrected', 'unknown']),
  measured_after_homogenization: z.boolean(), sensory_notes: text,
  temperature_mass: optional(-5,45), temperature_cap: optional(-5,50),
  temperature_ambient: optional(-10,50), ph: optional(2.5,4.5),
  yan_apa: optional(0,1000), free_so2: optional(0,300),
  residual_sugar: optional(0,300), volatile_acidity: optional(0,5), alcohol_abv: optional(0,25),
})
const action = z.strictObject({
  ...event, occurred_at: date, description: text, quantity: text, author: text,
  intervention_type: z.enum(['pump_over_punch_down','oxygenation','cooling','warming',
    'nutrients','corrective_inoculation','so2','racking','skin_separation_pressing',
    'sanitation','analysis','other']),
})

// Persist the historical observation independently of future recalculations.
const confidence = z.enum(['low','medium','high'])
const evidence = z.strictObject({
  batch_id: id.optional(), sugar_unit: z.enum(['babo','brix']).optional(),
  latest_measurement_id: id.nullish(), latest_sugar: optional(-10,45),
  compatible_primary_series: z.boolean().optional(), message_count: z.number().int().nonnegative().optional(),
  ph: reading.shape.ph, free_so2: reading.shape.free_so2,
  residual_sugar: reading.shape.residual_sugar, volatile_acidity: reading.shape.volatile_acidity,
  sensory_note_categories: z.array(z.enum(['aceto/volatile','fenolico/Brett','lattico anomalo'])).max(3).optional(),
  yan_apa: reading.shape.yan_apa, sensory_notes: text.optional(),
  recent_interventions: z.array(action.shape.intervention_type).max(3).optional(),
  recent_rate: z.number().nullish(), previous_rate: z.number().nullish(),
  progress_fraction: optional(0,1), alcohol_abv: optional(0,25), alcohol_abv_measured_at: date.nullish(),
  outlier_ids: z.array(id).optional(), previous_sugar: optional(-10,45),
  suspect_sugar: optional(-10,45), following_sugar: optional(-10,45),
  instrument: instrument.nullish(), correction: reading.shape.refractometer_correction.optional(),
  latest_interval_hours: z.number().nonnegative().nullish(), measured_after_homogenization: z.boolean().optional(),
  sugar_quality_state: text.optional(), trend_measurement_ids: z.array(id).optional(),
  ignored_measurement_ids: z.array(id).optional(), style: z.enum(['red','white','rose','macerated']).optional(),
  temperature_mass: optional(-5,45), temperature_cap: optional(-5,50),
})
const observation = z.strictObject({
  id, batch_id: id, measurement_id: id.nullish(), generated_at: date, method_uncertain: z.boolean().optional(), rule_registry_version: text.min(1),
  status: text.min(1), confidence, data_used: evidence, messages: z.array(z.strictObject({
    rule_id: text.min(1), version: text.min(1), observation: text, next_check: text, message: text,
    confidence, data_used: evidence, hypotheses: z.array(text), missing_data: z.array(text),
    severity: z.enum(['info','caution','warning','critical']),
  })), data_missing: z.array(text),
})
export type Observation = z.infer<typeof observation>
export const batchSchema = z.strictObject({
  id, closed: z.boolean(), created_at: date, updated_at: date,
  winery_name: text, wine_name: text, vintage: z.number().int().min(1900).max(2100),
  lot_code: text.max(120).refine(s => s.trim().length > 0), tank_code: text,
  volume_hl: z.number().nonnegative().nullish(), style: z.enum(['red','white','rose','macerated']),
  grape_variety: text, vessel_type: z.enum(['steel','cement','wood','amphora','other']),
  has_cap: z.boolean(), has_maceration: z.boolean(), cap_management: text,
  sugar_unit: z.enum(['babo','brix']), initial_sugar: z.number().min(-5).max(40),
  usual_instrument: instrument, start_type: z.enum(['spontaneous','pied_de_cuve',
    'commercial_yeast','selected_indigenous_yeast','other','unknown']),
  start_details: text, initial_brix: optional(0,40), initial_specific_gravity: optional(.9,1.2),
  initial_ph: optional(2.5,4.5), initial_yan_apa: optional(0,1000),
  initial_free_so2: optional(0,300), initial_total_so2: optional(0,500),
  initial_acidity: optional(0,30), must_notes: text,
  measurements: z.array(reading), interventions: z.array(action), diagnoses: z.array(observation),
}).refine(b => [b.measurements, b.interventions, b.diagnoses].every(items =>
  items.every(item => item.batch_id === b.id) && new Set(items.map(item => item.id)).size === items.length
), 'Riferimenti al lotto errati o eventi duplicati').refine(b => {
  // A correction changes values, but historical evidence still points to the same records.
  const ids = new Set(b.measurements.map(r => r.id))
  const valid = (data: z.infer<typeof evidence>) =>
    (data.batch_id === undefined || data.batch_id === b.id) &&
    (data.latest_measurement_id == null || ids.has(data.latest_measurement_id)) &&
    (data.trend_measurement_ids ?? []).every(id => ids.has(id)) &&
    (data.outlier_ids ?? []).every(id => ids.has(id)) &&
    (data.ignored_measurement_ids ?? []).every(id => ids.has(id))
  return b.diagnoses.every(d => (d.measurement_id == null || ids.has(d.measurement_id)) && valid(d.data_used) && d.messages.every(m => valid(m.data_used)))
}, 'Riferimenti delle osservazioni non validi')

export const schema = z.strictObject({
  format: z.literal('bubbler-wine'), version: z.literal(1),
  preferences: z.strictObject({ showClosed: z.boolean() }),
  batches: z.array(batchSchema),
}).refine(a => new Set(a.batches.map(b => b.id)).size === a.batches.length, 'Lotti duplicati')

export type Archive = z.infer<typeof schema>
export type Batch = Archive['batches'][number]
export const emptyArchive = (): Archive => ({
  format: 'bubbler-wine', version: 1, preferences: {showClosed: false}, batches: [],
})
export const maxBytes = 32 * 1024 * 1024
function checkSize(bytes: number) {
  if (bytes > maxBytes) throw new Error('Archivio oltre il limite di 32 MiB')
}
export function encode(archive: Archive) {
  const json = JSON.stringify(schema.parse(archive))
  checkSize(new TextEncoder().encode(json).length)
  return json
}
// The previous single-lot export used Python str(datetime) and JSON-in-text snapshots.
// The reference treats timestamps without an offset as UTC.
const oldDate = z.string().transform(value => {
  const iso = value.replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T')
  return /(?:Z|[+-]\d{2}:\d{2})$/.test(iso) ? iso : iso+'Z'
}).pipe(date)
const oldEvidence = evidence.extend({alcohol_abv_measured_at: oldDate.nullish()})
const oldMessage = observation.shape.messages.element.extend({
  wiki_sources: z.array(text), data_used: oldEvidence,
}).transform(({wiki_sources, ...message}) => message)
const nested = z.string().transform((value): unknown => JSON.parse(value))
const oldSnapshot = z.strictObject({
  id, batch_id:id, measurement_id:id.nullable(), generated_at:oldDate, created_by:text,
  status:text, confidence, rule_registry_version:text,
  activated_rules_json:nested.pipe(z.array(text)), messages_json:nested.pipe(z.array(oldMessage)),
  data_used_json:nested.pipe(oldEvidence), data_missing_json:nested.pipe(z.array(text)),
}).refine(d => d.activated_rules_json.length === d.messages_json.length &&
  d.messages_json.every((m,i) => m.rule_id === d.activated_rules_json[i]))
  .transform(({created_by,activated_rules_json,messages_json,data_used_json,data_missing_json,...fields}) =>
    ({...fields,messages:messages_json,data_used:data_used_json,data_missing:data_missing_json}))

const audit = {created_by:text,updated_by:text,created_at:oldDate,updated_at:oldDate}
const {closed,measurements,interventions,diagnoses,...oldFields} = batchSchema.shape
const oldExport = z.strictObject({
  batch:z.strictObject({...oldFields,...audit,owner_id:id})
    .transform(({owner_id,created_by,updated_by,...fields}) => fields),
  measurements:z.array(z.strictObject({...reading.shape,...audit,measured_at:oldDate})
    .transform(({created_by,updated_by,...fields}) => fields)),
  // The old application defaulted author to the signed-in user's email.
  interventions:z.array(z.strictObject({...action.shape,created_by:text,created_at:oldDate,occurred_at:oldDate})
    .transform(({created_by,...fields}) => ({...fields,author:''}))),
  diagnoses:z.array(oldSnapshot),
})

function convertLot(input:unknown) {
  const {batch,...events} = oldExport.parse(input)
  const archive = schema.parse({...emptyArchive(),batches:[{...batch,closed:false,...events}]})
  encode(archive)
  return archive
}

export async function inspectBackup(file: Blob) {
  checkSize(file.size)
  // Blob.text() silently replaces malformed bytes, altering notes before validation.
  const json = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer())
  const input:unknown = JSON.parse(json)
  const legacy = input !== null && typeof input === 'object' && Object.hasOwn(input,'batch')
  const archive = legacy ? convertLot(input) : schema.parse(input)
  const count = (key: 'measurements' | 'interventions' | 'diagnoses') =>
    archive.batches.reduce((sum, b) => sum + b[key].length, 0)
  return {archive, legacy, lots: archive.batches.length, closed: archive.batches.filter(b => b.closed).length,
    readings: count('measurements'), actions: count('interventions'), observations: count('diagnoses')}
}
