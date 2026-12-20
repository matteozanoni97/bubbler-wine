import type { Batch as Lot } from '../archive'
import type { diagnose } from '../diagnostics'

export type Diagnosis = ReturnType<typeof diagnose>
export type RuleMessage = Diagnosis['messages'][number]
export type Batch = Lot & {diagnosis: Diagnosis}
export type Measurement = Lot['measurements'][number]
export type Intervention = Lot['interventions'][number]
