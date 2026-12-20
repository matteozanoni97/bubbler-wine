import type { Intervention, Measurement } from './types'

export type FermentationChartPoint = {
  timestamp: number
  measuredAt: string
  sugar: number
  tempMass?: number | null
  tempCap?: number | null
}

export function makeChartData(measurements: Measurement[]): FermentationChartPoint[] {
  return measurements
    .map((item) => ({
      timestamp: new Date(item.measured_at).getTime(),
      measuredAt: item.measured_at,
      sugar: item.sugar_value,
      tempMass: item.temperature_mass,
      tempCap: item.temperature_cap,
    }))
    .filter((point) => Number.isFinite(point.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp)
}

export function formatChartTimestamp(value: number | string): string {
  const date = typeof value === 'number' ? new Date(value) : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function interventionChartPoint(
  points: FermentationChartPoint[],
  intervention: Pick<Intervention, 'occurred_at'>,
): FermentationChartPoint | undefined {
  if (points.length === 0) return undefined
  const occurredAt = new Date(intervention.occurred_at).getTime()
  if (!Number.isFinite(occurredAt)) return undefined
  return points.find((point) => point.timestamp >= occurredAt) ?? points[points.length - 1]
}
