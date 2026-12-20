import type { Batch, Measurement } from './types'

export type AlcoholEstimateRange = {
  minimum: number
  maximum: number
}

export const ALCOHOL_ESTIMATE_DISCLAIMER =
  'Alcol stimato dalla diminuzione dei °Babo: non e una misura del titolo alcolometrico. Presuppone letture corrette per temperatura e nessuna aggiunta o diluizione dopo la misura iniziale.'

function orderedMeasurements(measurements: Measurement[]): Measurement[] {
  return measurements.slice().sort(
    (left, right) => new Date(left.measured_at).getTime() - new Date(right.measured_at).getTime(),
  )
}

export function estimateAlcoholRange(batch: Batch): AlcoholEstimateRange | null {
  if (batch.sugar_unit !== 'babo' || !Number.isFinite(batch.initial_sugar) || batch.initial_sugar <= 0) {
    return null
  }
  const measurements = orderedMeasurements(batch.measurements)
  const latest = measurements[measurements.length - 1]
  if (!latest || !latest.measured_after_homogenization || !Number.isFinite(latest.sugar_value)) {
    return null
  }
  const instruments = new Set(measurements.map((measurement) => measurement.instrument))
  const instrument = instruments.size === 1 ? measurements[0].instrument : null
  if (instrument !== 'mustimeter' && instrument !== 'densimeter') {
    return null
  }
  const sugarQuality = batch.diagnosis?.data_used?.sugar_quality_state
  if (sugarQuality !== 'valid') {
    return null
  }
  const values = [batch.initial_sugar, ...measurements.map((measurement) => measurement.sugar_value)]
  if (values.some((value, index) => index > 0 && value > values[index - 1])) {
    return null
  }
  const deltaBabo = Math.min(Math.max(batch.initial_sugar - latest.sugar_value, 0), batch.initial_sugar)
  if (deltaBabo <= 0) {
    return null
  }
  return {
    minimum: deltaBabo * 0.5,
    maximum: deltaBabo * 0.6,
  }
}

export function formatAlcoholEstimate(range: AlcoholEstimateRange): string {
  const format = (value: number) => value.toLocaleString('it-IT', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  return `circa ${format(range.minimum)}-${format(range.maximum)} % vol`
}
