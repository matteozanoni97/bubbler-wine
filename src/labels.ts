import type {Batch} from './archive'
type Reading = Batch['measurements'][number]
type Intervention = Batch['interventions'][number]
export const methods = {
  mustimeter:'Mostimetro',
  densimeter:'Densimetro',
  lab:'Laboratorio',
  other:'Altro metodo',
  corrected:'Rifrattometro corretto',
  uncorrected:'Rifrattometro non corretto',
  unknown:'Rifrattometro, correzione ignota',
} as const
export function methodOf(r:Reading):keyof typeof methods {
  if (r.instrument !== 'refractometer') return r.instrument
  return r.refractometer_correction==='not_applicable' ? 'unknown' : r.refractometer_correction
}

export const actionLabels:Record<Intervention['intervention_type'],string> = {
  other:'Altro', oxygenation:'Ossigenazione', pump_over_punch_down:'Rimontaggio o follatura',
  cooling:'Raffreddamento', warming:'Riscaldamento', nutrients:'Nutrienti',
  corrective_inoculation:'Reinoculo', so2:'SO₂', racking:'Travaso',
  skin_separation_pressing:'Svinatura o pressatura', sanitation:'Sanificazione', analysis:'Analisi',
}
