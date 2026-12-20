export type SugarUnit = 'babo' | 'brix'

export function sugarUnitLabel(unit: SugarUnit): string {
  return unit === 'brix' ? '°Bx' : '°Babo'
}
