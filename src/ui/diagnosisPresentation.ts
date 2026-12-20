import type { Diagnosis, RuleMessage } from './types'
import { statusTone } from './statusLabels'

export type DecisionTone = 'ok' | 'check' | 'warning' | 'critical'

export type DecisionSupport = {
  headline: string
  observation: string
  nextCheck: string
  usefulData: string[]
  tone: DecisionTone
}

const rulePriority = [
  'measurement_outlier',
  'uncorrected_refractometer',
  'rescue_inoculation_risk',
  'tail_brett_lab_risk',
  'temperature_critical',
  'sensory_note_check',
  'nutrition_window',
  'late_nitrogen_block',
  'slowdown_flex',
  'oxygenation_check',
  'missing_priority_data',
]

function primaryMessage(messages: RuleMessage[]) {
  const priority = (message: RuleMessage) => {
    const idx = rulePriority.indexOf(message.rule_id)
    return idx === -1 ? 999 : idx
  }
  return messages
    .filter((message) => message.severity !== 'info')
    .sort((a, b) => priority(a) - priority(b))[0] ?? messages[0]
}

function sensoryCategories(message?: RuleMessage) {
  const categories = message?.data_used?.sensory_note_categories
  return Array.isArray(categories) ? categories.filter((item) => typeof item === 'string') : []
}

function uniqueMissingData(diagnosis: Diagnosis, message?: RuleMessage) {
  const items = Array.from(new Set(message?.missing_data ?? diagnosis.data_missing))
  const categories = sensoryCategories(message)
  const microbiologyRule = message?.rule_id === 'tail_brett_lab_risk' || message?.rule_id === 'sensory_note_check'
  const priority = categories.includes('aceto/volatile')
    ? ['acidità volatile', 'pH', 'SO2 libera', 'zuccheri residui']
    : microbiologyRule
      ? ['pH', 'SO2 libera', 'acidità volatile', 'zuccheri residui']
      : []
  const sorted = priority.length
    ? items.slice().sort((a, b) => {
      const aIdx = priority.indexOf(a)
      const bIdx = priority.indexOf(b)
      return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx)
    })
    : items
  return sorted.slice(0, microbiologyRule ? 4 : 3)
}

function toneFrom(diagnosis: Diagnosis, message?: RuleMessage): DecisionTone {
  const statusBasedTone = statusTone(diagnosis.status)
  if (message?.rule_id === 'measurement_outlier' || message?.rule_id === 'uncorrected_refractometer') return 'check'
  if (message?.severity === 'critical' || statusBasedTone === 'critical') return 'critical'
  if (message?.severity === 'warning' || statusBasedTone === 'warning') return 'warning'
  if (message || statusBasedTone !== 'ok') return 'check'
  return statusBasedTone
}

function sugarQualityState(message?: RuleMessage) {
  const state = message?.data_used?.sugar_quality_state
  return typeof state === 'string' ? state : ''
}

function isColdWhiteTemperature(message?: RuleMessage) {
  if (message?.rule_id !== 'temperature_critical') return false
  const style = message.data_used?.style
  const mass = message.data_used?.temperature_mass
  const cap = message.data_used?.temperature_cap
  const values = [mass, cap].filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  return style === 'white' && values.length > 0 && Math.min(...values) <= 15
}

export function buildDecisionSupport(diagnosis?: Diagnosis | null, sugarUnit: 'babo' | 'brix' = 'babo'): DecisionSupport | null {
  if (!diagnosis) return null
  const sugarLabel = sugarUnit === 'brix' ? '°Bx' : '°Babo'
  const message = primaryMessage(diagnosis.messages)
  const hasActionableMessage = diagnosis.messages.some((item) => item.severity !== 'info')
  const usefulData = uniqueMissingData(diagnosis, message)
  const tone = toneFrom(diagnosis, message)
  const compatiblePrimarySeries = diagnosis.data_used?.compatible_primary_series ?? message?.data_used?.compatible_primary_series

  if (sugarUnit === 'brix' && compatiblePrimarySeries === false) {
    return {
      headline: 'Misura °Babo necessaria',
      observation: 'Questo batch storico usa °Bx come serie principale: il dato resta nello storico, ma non è confrontabile con la curva °Babo.',
      nextCheck: 'Per continuare il monitoraggio inserisci una misura in °Babo da mostimetro, densimetro o laboratorio comparabile.',
      usefulData,
      tone: 'check',
    }
  }

  if (diagnosis.status === 'regular' && !hasActionableMessage) {
    return {
      headline: 'Curva coerente',
      observation: 'La curva sembra coerente con i dati inseriti.',
      nextCheck: `Continua a registrare ${sugarLabel} e temperatura con la stessa frequenza.`,
      usefulData,
      tone: 'ok',
    }
  }

  switch (message?.rule_id) {
    case 'measurement_outlier': {
      const state = sugarQualityState(message)
      if (state === 'confirmed_shift') {
        return {
          headline: 'Salto confermato',
          observation: 'La misura ripetuta conferma un cambio di riferimento nella curva.',
          nextCheck: 'Continua da questa misura mantenendo stesso campione, strumento e metodo.',
          usefulData,
          tone: 'check',
        }
      }
      if (state === 'unstable_method') {
        return {
          headline: 'Metodo di misura instabile',
          observation: 'I valori zuccherini oscillano troppo per leggere un trend affidabile.',
          nextCheck: 'Riallinea campione, strumento e metodo prima di usare la curva per decidere.',
          usefulData,
          tone: 'check',
        }
      }
      if (state === 'sampling_quality') {
        return {
          headline: 'Qualità dato da confermare',
          observation: 'L’ultimo dato è troppo fragile per leggere una variazione della curva.',
          nextCheck: 'Ripeti la misura a distanza 4-6 ore e conferma che il campione sia omogeneizzato.',
          usefulData,
          tone: 'check',
        }
      }
      return {
        headline: 'Dato da verificare',
        observation: 'L’ultimo valore zuccherino non segue l’andamento precedente.',
        nextCheck: 'Ripeti la misura e controlla campione, strumento e trascrizione prima di leggere la curva.',
        usefulData,
        tone,
      }
    }
    case 'uncorrected_refractometer':
      return {
        headline: 'Metodo di misura da confermare',
        observation: 'La misura arriva da rifrattometro durante una fermentazione già avviata.',
        nextCheck: 'Segna se il valore è corretto per la presenza di alcol o usalo solo come andamento relativo.',
        usefulData,
        tone,
      }
    case 'temperature_critical':
      if (isColdWhiteTemperature(message)) {
        return {
          headline: 'Temperatura fredda da seguire',
          observation: 'La massa è fredda e la fermentazione può partire o procedere più lentamente.',
          nextCheck: `Ripeti ${sugarLabel} e temperatura alla prossima misura; se puoi, controlla la massa in un secondo punto.`,
          usefulData,
          tone,
        }
      }
      return {
        headline: 'Temperatura da controllare',
        observation: 'La temperatura inserita è fuori dalla fascia di attenzione per questo batch.',
        nextCheck: 'Controlla la temperatura della massa in un secondo punto e ripeti la lettura alla prossima misura.',
        usefulData,
        tone,
      }
    case 'slowdown_flex':
      return {
        headline: 'Rallentamento da confermare',
        observation: 'Il consumo di zucchero è più lento rispetto al tratto precedente.',
        nextCheck: `Ripeti ${sugarLabel} e temperatura tra 4-8 ore prima di valutare interventi.`,
        usefulData,
        tone,
      }
    case 'nutrition_window':
      return {
        headline: 'Dato nutrizionale da chiarire',
        observation: 'La curva rallenta in una fase in cui il quadro nutrizionale può aiutare a leggere meglio l’andamento.',
        nextCheck: 'Prima di valutare interventi, confronta il rallentamento con il quadro disponibile e annota eventuali odori di riduzione.',
        usefulData,
        tone,
      }
    case 'late_nitrogen_block':
      return {
        headline: 'Rallentamento in fase avanzata',
        observation: 'La fermentazione sembra già avanti e sta rallentando.',
        nextCheck: 'Controlla vitalità e temperatura e confronta il rallentamento con il quadro aggiornato prima di valutare interventi.',
        usefulData,
        tone,
      }
    case 'oxygenation_check':
      return {
        headline: 'Interventi recenti da chiarire',
        observation: 'Nel diario non risulta chiaro se gli ultimi interventi abbiano portato ossigeno reale.',
        nextCheck: 'Segna se rimontaggio o follatura hanno mosso la massa soltanto o hanno portato ossigeno reale.',
        usefulData,
        tone,
      }
    case 'tail_brett_lab_risk':
      if (sensoryCategories(message).length > 0) {
        return {
          headline: 'Coda fermentativa da seguire',
          observation: `Hai segnato una nota ${sensoryCategories(message).join(', ')} in una fase da controllare con dati di supporto.`,
          nextCheck: 'Ricontrolla la nota e valuta il quadro microbiologico con i dati aggiornati; non usare la nota da sola come diagnosi.',
          usefulData,
          tone,
        }
      }
      return {
        headline: 'Coda fermentativa da seguire',
        observation: 'La fermentazione mostra una coda lunga o zuccheri residui con attività debole.',
        nextCheck: 'Confronta la coda con i dati aggiornati e valuta il quadro microbiologico prima di trarre conclusioni.',
        usefulData,
        tone,
      }
    case 'sensory_note_check':
      return {
        headline: 'Nota sensoriale da ricontrollare',
        observation: `Hai segnato una nota ${sensoryCategories(message).join(', ') || 'sensoriale'} che merita conferma con dati aggiornati.`,
        nextCheck: 'Ricontrolla il lotto alla prossima misura e confronta la nota con i dati aggiornati prima di trarre conclusioni.',
        usefulData,
        tone,
      }
    case 'rescue_inoculation_risk':
      return {
        headline: 'Rischio arresto da valutare',
        observation: 'Restano zuccheri e la curva mostra attività quasi nulla.',
        nextCheck: 'Verifica vitalità, temperatura e possibili cause del blocco con il quadro aggiornato prima di valutare un recupero.',
        usefulData,
        tone,
      }
    case 'missing_priority_data':
      return {
        headline: 'Dati insufficienti',
        observation: 'Mancano ancora dati chiave per leggere bene l’andamento fermentativo.',
        nextCheck: 'Completa il dato prioritario indicato qui sotto e continua il monitoraggio prima di valutare interventi.',
        usefulData,
        tone,
      }
    default:
      return {
        headline: 'Verifica consigliata',
        observation: 'La lettura richiede un controllo prima di trarre conclusioni operative.',
        nextCheck: 'Ripeti la misura principale e inserisci il dato mancante più semplice da raccogliere.',
        usefulData,
        tone,
      }
  }
}
