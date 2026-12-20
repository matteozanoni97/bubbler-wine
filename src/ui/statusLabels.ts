export type StatusTone = 'ok' | 'check' | 'warning' | 'critical'

export const STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  regular: { label: 'Regolare', tone: 'ok' },
  insufficient_data: { label: 'Dati insufficienti', tone: 'check' },
  insufficient_trend: { label: 'Dato da verificare', tone: 'check' },
  slow_active: { label: 'Lenta ma attiva', tone: 'check' },
  sensory_check: { label: 'Nota da verificare', tone: 'check' },
  temperature_check: { label: 'Temperatura da seguire', tone: 'warning' },
  slowing: { label: 'Rallentata', tone: 'warning' },
  long_tail_post_fermentative_risk: { label: 'Coda lunga', tone: 'warning' },
  stuck_or_high_risk: { label: 'A rischio arresto', tone: 'critical' },
}

export function statusLabel(status: string) {
  return STATUS_META[status]?.label ?? 'Da verificare'
}

export function statusTone(status: string): StatusTone {
  return STATUS_META[status]?.tone ?? 'check'
}
