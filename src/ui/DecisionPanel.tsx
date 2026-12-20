import { buildDecisionSupport, type DecisionSupport } from './diagnosisPresentation'
import { statusLabel } from './statusLabels'
import type { Diagnosis } from './types'

export function StatusPanel({ diagnosis, sugarUnit = 'babo' }: { diagnosis?: Diagnosis | null; sugarUnit?: 'babo' | 'brix' }) {
  const decision = buildDecisionSupport(diagnosis, sugarUnit)
  if (!diagnosis || !decision) return null
  return (
    <section className={`panel status-panel decision-panel ${decision.tone}`}>
      <div className="status-head">
        <div>
          <span className="eyebrow">Lettura</span>
          <h2>{decision.headline}</h2>
          <p>{statusLabel(diagnosis.status)}</p>
        </div>
        <span className="decision-status-dot" aria-hidden="true" />
      </div>
      <DecisionBlock decision={decision} />
    </section>
  )
}

function DecisionBlock({ decision }: { decision: DecisionSupport }) {
  return (
    <div className="diagnosis-main decision-card">
      <div className="decision-row">
        <span>Osservazione</span>
        <p>{decision.observation}</p>
      </div>
      <div className="decision-row">
        <span>Prossima verifica</span>
        <p>{decision.nextCheck}</p>
      </div>
      {decision.usefulData.length > 0 && (
        <div className="decision-row">
          <span>Dati utili</span>
          <p>{decision.usefulData.join(', ')}</p>
        </div>
      )}
    </div>
  )
}
