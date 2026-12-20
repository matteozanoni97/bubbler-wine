import React from 'react'
import { Activity, ChevronDown, Download, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { CartesianGrid, ComposedChart, Legend, Line, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { StatusPanel } from './DecisionPanel'
import { statusLabel } from './statusLabels'
import { formatChartTimestamp, interventionChartPoint, makeChartData } from './chartData'
import { sugarUnitLabel } from './sugarUnits'
import { ALCOHOL_ESTIMATE_DISCLAIMER, estimateAlcoholRange, formatAlcoholEstimate } from './alcoholEstimate'
import { Logo } from '../design-system/components/brand/Logo'
import { theme } from '../design-system/theme'
import type { Batch } from './types'
import { BibliographyPage } from './BibliographyPage'
import { compareTime } from '../time'
import type { api as local } from '../main'
type Actions = {api: typeof local}
import './styles.css'
import '../style.css'

type BadgeKind = 'required' | 'recommended'
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const nowLocalDate = () => nowLocal().slice(0, 10)
const nowLocalTime = () => nowLocal().slice(11, 16)
const toIso = (value: string) => new Date(value).toISOString()
const toIsoFromParts = (date: FormDataEntryValue | null, time: FormDataEntryValue | null) => toIso(`${date || nowLocalDate()}T${time || nowLocalTime()}`)
const numOrNull = (value: FormDataEntryValue | null) => value === null || value === '' ? null : Number(value)
const batchTitle = (batch: Pick<Batch, 'wine_name' | 'lot_code'>) => batch.wine_name?.trim() || batch.lot_code
const labels: Record<string, string> = {
  red: 'Rosso',
  white: 'Bianco',
  rose: 'Rosato',
  macerated: 'Orange/macerato',
  steel: 'Acciaio',
  cement: 'Cemento',
  wood: 'Legno',
  amphora: 'Anfora',
  other: 'Altro',
  spontaneous: 'Spontanea',
  pied_de_cuve: 'Pied de cuve',
  commercial_yeast: 'Lievito commerciale',
  selected_indigenous_yeast: 'Lievito indigeno selezionato',
  unknown: 'Non specificato',
  pump_over_punch_down: 'Rimontaggio/follatura',
  oxygenation: 'Ossigenazione',
  cooling: 'Raffreddamento',
  warming: 'Riscaldamento',
  nutrients: 'Nutrienti',
  corrective_inoculation: 'Inoculo correttivo/reinoculo',
  so2: 'Solforosa',
  racking: 'Travaso',
  skin_separation_pressing: 'Svinatura/separazione bucce/pressatura',
  sanitation: 'Sanificazione',
  analysis: 'Analisi',
}

const sensoryNoteOptions = ['Pulito', 'Riduzione / H2S', 'Aceto / volatile', 'Fenolico / Brett', 'Lattico anomalo', 'Altro']
const REFRACTOMETER_PRIMARY_COPY = 'La lettura Brix del rifrattometro non può aggiornare la curva in °Babo. Per continuare il monitoraggio inserisci una misura in °Babo ottenuta con mostimetro, densimetro o metodo di laboratorio comparabile.'

function combinedSensoryNotes(data: FormData) {
  const chips = data.getAll('sensory_note_chip').map((item) => String(item).trim()).filter(Boolean)
  const freeText = String(data.get('sensory_notes') ?? '').trim()
  return Array.from(new Set([...chips, ...(freeText ? [freeText] : [])])).join('; ')
}


type Props = Actions & {
  batches: Batch[]
  selected?: number
  demo: boolean
  archive: string
  tools: string
  creating: boolean
}

export function Workspace({api, batches, selected, demo, archive, tools, creating}: Props) {
  const [yearFilter, setYearFilter] = React.useState(api.yearFilter)
  const batch = batches.find(item => item.id === selected)
  const vintages = React.useMemo(() => Array.from(new Set(batches.map((item) => item.vintage))).sort((a, b) => b - a), [batches])
  if (location.hash === '#bibliografia') return <BibliographyPage />
  const visibleBatches = yearFilter === 'all' ? batches : batches.filter((item) => String(item.vintage) === yearFilter)

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="side-top">
          <div className="brand-row small">
            <div>
              <Logo variant="horizontal" size={20} />
              <span>{demo ? 'Dati di esempio separati' : 'Diario di cantina'}</span>
            </div>
          </div>
        </div>
        <button className="side-link" data-action="list"><Download size={18} /> Archivio e copie</button>
        <button className="primary full" data-action="create"><Plus size={18} /> Nuovo batch</button>
        <label className="filter-field">
          <span>Annata</span>
          <select value={yearFilter} onChange={(event) => { api.yearFilter = event.target.value; setYearFilter(api.yearFilter) }}>
            <option value="all">Tutte</option>
            {vintages.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
        <div className="batch-list">
          {visibleBatches.map((item) => (
            <button key={item.id} className={`batch-item ${selected === item.id ? 'active' : ''}`} data-open={item.id}>
              <span className={`status-dot ${item.diagnosis.status}`} />
              <strong>{batchTitle(item)}</strong>
              <small>{item.closed ? 'Chiuso · ' : ''}{item.lot_code}{item.tank_code ? ` · ${item.tank_code}` : ''} · {item.vintage}</small>
              <span>{item.measurements.at(-1)?.sugar_value ?? item.initial_sugar} {sugarUnitLabel(item.sugar_unit)} · {statusLabel(item.diagnosis.status)}</span>
            </button>
          ))}
        </div>
        <div className="sidebar-footer">
          <button className="feedback-link" data-action="switch">{demo?'Torna al diario':'Apri esempio separato'}</button>
          <div className="sidebar-public-links">
            <a className="public-small-link" href="#bibliografia" target="_blank" rel="noreferrer">Bibliografia</a>
            <a className="public-small-link" href="#privacy">Privacy</a>
          </div>
        </div>
      </aside>
      <section className="content">
        {creating ? <CreateBatchForm wineryName="" onCreate={api.createBatch} onCancel={api.cancel} /> :
          batch ? <>
            <BatchDetail api={api} batch={batch} key={batch.id} onDelete={api.deleteBatch} />
            <section className="panel local" dangerouslySetInnerHTML={{__html:tools}} />
          </> : <>
            <EmptyState />
            <section className="panel local" dangerouslySetInnerHTML={{__html:archive}} />
          </>}
      </section>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="empty">
      <Logo variant="mark" size={58} tone="ink" />
      <h2>Seleziona o crea un batch</h2>
      <p>La diagnosi funziona sulla serie temporale: misura, temperatura e interventi restano leggibili insieme.</p>
    </div>
  )
}

function CreateBatchForm({ wineryName, onCreate, onCancel }: { wineryName: string; onCreate: (payload: unknown) => Promise<void>; onCancel: () => void }) {
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState('')
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const data = new FormData(event.currentTarget)
      await onCreate({
        winery_name: wineryName,
        wine_name: data.get('wine_name') ?? '',
        vintage: Number(data.get('vintage')),
        lot_code: data.get('lot_code'),
        tank_code: data.get('tank_code') ?? '',
        volume_hl: numOrNull(data.get('volume_hl')),
        style: data.get('style'),
        grape_variety: data.get('grape_variety') ?? '',
        vessel_type: data.get('vessel_type'),
        has_cap: data.get('has_cap') === 'on',
        has_maceration: data.get('has_maceration') === 'on',
        cap_management: 'none',
        sugar_unit: 'babo',
        initial_sugar: Number(data.get('initial_sugar')),
        usual_instrument: data.get('usual_instrument'),
        start_type: data.get('start_type'),
        start_details: data.get('start_details') ?? '',
        initial_brix: numOrNull(data.get('initial_brix')),
        initial_specific_gravity: numOrNull(data.get('initial_specific_gravity')),
        initial_ph: numOrNull(data.get('initial_ph')),
        initial_yan_apa: numOrNull(data.get('initial_yan_apa')),
        initial_free_so2: numOrNull(data.get('initial_free_so2')),
        initial_total_so2: numOrNull(data.get('initial_total_so2')),
        initial_acidity: numOrNull(data.get('initial_acidity')),
        must_notes: data.get('must_notes') ?? '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante la creazione del batch')
    } finally {
      setSaving(false)
    }
  }
  return (
    <section className="panel">
      <h2>Nuovo batch fermentativo</h2>
      <form className="form-grid wide" onSubmit={submit}>
        <Field label="Nome vino" hint="Se già noto, diventa il titolo principale del batch."><input name="wine_name" placeholder="es. Chianti Riserva, Bianco 2026" /></Field>
        <Field label="Codice batch/lotto" badge="required"><input name="lot_code" required placeholder="es. 2026-R01" /></Field>
        <Field label="Annata" badge="required"><input name="vintage" type="number" defaultValue={new Date().getFullYear()} required /></Field>
        <Field label="Vasca" hint="Identificativo fisico in cantina."><input name="tank_code" placeholder="es. T01, Botte 3, Anfora A" /></Field>
        <Field label="Materiale vasca">
          <select name="vessel_type" defaultValue="other"><option value="other">Altro / non specificato</option><option value="steel">Acciaio</option><option value="cement">Cemento</option><option value="wood">Legno</option><option value="amphora">Anfora</option></select>
        </Field>
        <Field label="Stile vino" badge="required">
          <select name="style" defaultValue="" required><option value="" disabled>Seleziona</option><option value="red">Rosso</option><option value="white">Bianco</option><option value="rose">Rosato</option><option value="macerated">Orange/macerato</option></select>
        </Field>
        <Field label="Valore iniziale" unit="°Babo" badge="required"><input name="initial_sugar" type="number" step="any" required /></Field>
        <CheckField name="has_maceration" label="Macerazione/contatto con bucce o solidi" />
        <CheckField name="has_cap" label="Cappello presente" hint="Massa solida emersa; tipica dei rossi/macerati." />
        <Field label="Avvio fermentazione" badge="required">
          <select name="start_type" defaultValue="" required><option value="" disabled>Seleziona</option><option value="spontaneous">Spontanea</option><option value="pied_de_cuve">Pied de cuve</option><option value="commercial_yeast">Lievito commerciale</option><option value="selected_indigenous_yeast">Lievito indigeno selezionato</option><option value="other">Altro</option><option value="unknown">Non specificato</option></select>
        </Field>
        <Field label="Strumento abituale">
          <select name="usual_instrument" defaultValue="mustimeter"><option value="mustimeter">Mostimetro</option><option value="densimeter">Densimetro</option><option value="refractometer">Rifrattometro</option><option value="lab">Laboratorio</option><option value="other">Altro</option></select>
        </Field>
        <AdvancedFields title="Dettagli e analisi iniziali" description="Vitigno, volume, analisi iniziali e note di avvio.">
          <Field label="Volume" unit="hL"><input name="volume_hl" type="number" step="any" /></Field>
          <Field label="Vitigno/uvaggio"><input name="grape_variety" placeholder="es. Sangiovese, Trebbiano/Malvasia" /></Field>
          <Field label="Brix iniziale" unit="°Bx" hint="Solo se lo hai già misurato. Il tracciamento giornaliero resta in °Babo."><input name="initial_brix" type="number" step="any" /></Field>
          <Field label="Gravità specifica iniziale" unit="SG" hint="Dato da densimetro/laboratorio, se disponibile."><input name="initial_specific_gravity" type="number" step="0.001" /></Field>
          <Field label="pH iniziale"><input name="initial_ph" type="number" step="any" /></Field>
          <Field label="YAN/APA iniziale" unit="mg N/L"><input name="initial_yan_apa" type="number" step="1" /></Field>
          <Field label="SO₂ libera iniziale" unit="mg/L"><input name="initial_free_so2" type="number" step="1" /></Field>
          <Field label="SO₂ totale iniziale" unit="mg/L"><input name="initial_total_so2" type="number" step="1" /></Field>
          <Field label="Acidità totale iniziale" unit="g/L"><input name="initial_acidity" type="number" step="any" /></Field>
          <Field label="Dettagli avvio" className="full-width" hint="Esempi: ceppo LSA usato, pied de cuve al 5%, vasca madre, tempi di reidratazione, avvio spontaneo."><textarea name="start_details" /></Field>
          <Field label="Note batch" className="full-width" hint="Segna qui altre info di cui vuoi tenere traccia nello storico di questo batch."><textarea name="must_notes" /></Field>
        </AdvancedFields>
        {error && <div className="error-box full-width">{error}</div>}
        <div className="actions">
          <button type="button" className="ghost" onClick={onCancel}>Annulla</button>
          <button type="submit" disabled={saving}>{saving ? 'Salvataggio...' : 'Crea batch'}</button>
        </div>
      </form>
    </section>
  )
}

function BatchDetail({ api, batch, onDelete }: Actions & { batch: Batch; onDelete: (batch: Batch) => Promise<void> }) {
  const chartData = makeChartData(batch.measurements)
  const orderedMeasurements = batch.measurements
    .slice()
    .sort((left, right) => compareTime(left.measured_at,right.measured_at))
  const latestMeasurement = orderedMeasurements[orderedMeasurements.length - 1]
  const wineryLine = batch.winery_name ? `${batch.winery_name} · ` : ''
  const showCapTemperature = batch.has_cap || batch.measurements.some((item) => item.temperature_cap !== null && item.temperature_cap !== undefined)
  const alcoholEstimate = estimateAlcoholRange(batch)
  return (
    <div className="detail-grid">
      <header className="page-header">
        <div>
          <h1>{batchTitle(batch)} <span>{batch.wine_name ? batch.lot_code : batch.tank_code}</span></h1>
          <p>{wineryLine}{batch.vintage} · {labels[batch.style] ?? batch.style} · {labels[batch.vessel_type] ?? batch.vessel_type}{batch.tank_code ? ` · Vasca ${batch.tank_code}` : ''}</p>
        </div>
        <div className="page-actions">
          <ExportMenu />
          <button type="button" className="danger-button" onClick={() => onDelete(batch)}>
            <Trash2 size={16} /> Elimina batch
          </button>
        </div>
      </header>
      <StatusPanel diagnosis={batch.diagnosis} sugarUnit={batch.sugar_unit} />
      <section className="panel chart-panel">
        <div className="panel-title">
          <h2>Curva fermentativa</h2>
          <span>{sugarUnitLabel(batch.sugar_unit)} + temperatura + marker interventi</span>
        </div>
        <div className="chart-metrics">
          <div>
            <span>Zuccheri</span>
            <strong className="wine-data sugar-metric">{latestMeasurement?.sugar_value ?? batch.initial_sugar} {sugarUnitLabel(batch.sugar_unit)}</strong>
          </div>
          {alcoholEstimate && (
            <div>
              <span>
                Alcol stimato
                <button
                  type="button"
                  className="metric-info"
                  title={ALCOHOL_ESTIMATE_DISCLAIMER}
                  aria-label={ALCOHOL_ESTIMATE_DISCLAIMER}
                >
                  i
                </button>
              </span>
              <strong className="wine-data">{formatAlcoholEstimate(alcoholEstimate)}</strong>
            </div>
          )}
          {latestMeasurement?.temperature_mass != null && (
            <div>
              <span>Temp. massa</span>
              <strong className="wine-data temperature-metric">{latestMeasurement.temperature_mass} °C</strong>
            </div>
          )}
          {showCapTemperature && latestMeasurement?.temperature_cap != null && (
            <div>
              <span>Temp. cappello</span>
              <strong className="wine-data cap-temperature-metric">{latestMeasurement.temperature_cap} °C</strong>
            </div>
          )}
        </div>
        <ResponsiveContainer width="100%" height={360}>
          <ComposedChart data={chartData} margin={{ bottom: 24 }}>
            <CartesianGrid stroke={theme.chart.grid} vertical={false} />
            <XAxis
              dataKey="timestamp"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickCount={3}
              minTickGap={40}
              tickMargin={8}
              height={44}
              tickFormatter={formatChartTimestamp}
              stroke={theme.chart.axis}
              tick={{ fill: theme.chart.axis, fontFamily: theme.font.mono, fontSize: 12 }}
            />
            <YAxis yAxisId="left" stroke={theme.chart.axis} tick={{ fill: theme.chart.axis, fontFamily: theme.font.mono, fontSize: 12 }} label={{ value: sugarUnitLabel(batch.sugar_unit), angle: -90, position: 'insideLeft' }} />
            <YAxis yAxisId="right" orientation="right" stroke={theme.chart.axis} tick={{ fill: theme.chart.axis, fontFamily: theme.font.mono, fontSize: 12 }} label={{ value: '°C', angle: 90, position: 'insideRight' }} />
            <Tooltip labelFormatter={(value) => formatChartTimestamp(Number(value))} />
            <Legend />
            <Line yAxisId="left" dataKey="sugar" name={`Zuccheri (${sugarUnitLabel(batch.sugar_unit)})`} stroke={theme.chart.babo} strokeWidth={3} dot />
            <Line yAxisId="right" dataKey="tempMass" name="T massa (°C)" stroke={theme.chart.tempMass} strokeWidth={2} dot={false} />
            {showCapTemperature && <Line yAxisId="right" dataKey="tempCap" name="T cappello (°C)" stroke={theme.chart.tempCap} strokeWidth={2} strokeDasharray="4 4" dot={false} />}
            {batch.interventions.map((item) => {
              const point = interventionChartPoint(chartData, item)
              return point ? <ReferenceDot key={item.id} yAxisId="left" x={point.timestamp} y={point.sugar} r={6} fill={theme.chart.interventi} stroke="none" /> : null
            })}
          </ComposedChart>
        </ResponsiveContainer>
      </section>
      {!batch.closed && batch.sugar_unit === 'babo' && <div className="side-forms">
        <MeasurementForm api={api} batch={batch} />
        <InterventionForm api={api} batch={batch} />
      </div>}
      <Timeline batch={batch} />
    </div>
  )
}

function ExportMenu() {
  return (
    <details className="export-menu">
      <summary><Download size={16} /> Export <ChevronDown size={15} /></summary>
      <div>
        <button data-action="csv">CSV</button>
        <button data-action="xlsx">Excel</button>
      </div>
    </details>
  )
}

function MeasurementForm({ api, batch }: Actions & { batch: Batch }) {
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState('')
  const [instrument, setInstrument] = React.useState<string>(batch.usual_instrument)
  const blocksPrimaryCurve = instrument === 'refractometer' || batch.sugar_unit === 'brix'

  React.useEffect(() => setInstrument(batch.usual_instrument), [batch.id, batch.usual_instrument])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const form = event.currentTarget
      const data = new FormData(form)
      const usedInstrument = String(data.get('instrument') ?? batch.usual_instrument)
      if (batch.sugar_unit === 'brix') {
        throw new Error('Questo batch storico usa °Bx come serie principale: conserva lo storico, ma non aggiungere nuove misure alla curva primaria senza migrazione assistita.')
      }
      if (usedInstrument === 'refractometer') {
        throw new Error(REFRACTOMETER_PRIMARY_COPY)
      }
      await api.addMeasurement(batch.id, {
        measured_at: toIsoFromParts(data.get('measured_date'), data.get('measured_time')),
        sugar_value: Number(data.get('sugar_value')),
        instrument: usedInstrument,
        refractometer_correction: usedInstrument === 'refractometer' ? data.get('refractometer_correction') : 'not_applicable',
        temperature_mass: numOrNull(data.get('temperature_mass')),
        temperature_cap: numOrNull(data.get('temperature_cap')),
        temperature_ambient: numOrNull(data.get('temperature_ambient')),
        measured_after_homogenization: data.get('measured_after_homogenization') === 'on',
        ph: numOrNull(data.get('ph')),
        yan_apa: numOrNull(data.get('yan_apa')),
        free_so2: numOrNull(data.get('free_so2')),
        residual_sugar: numOrNull(data.get('residual_sugar')),
        volatile_acidity: numOrNull(data.get('volatile_acidity')),
        alcohol_abv: numOrNull(data.get('alcohol_abv')),
        sensory_notes: combinedSensoryNotes(data),
      })
      api.saved(form)
      form.reset()
      setInstrument(batch.usual_instrument)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante il salvataggio della misura')
    } finally {
      setSaving(false)
    }
  }
  return (
    <section className="panel">
      <h2>Nuova misura</h2>
      <form className="form-grid compact" onSubmit={submit}>
        <Field label="Data" badge="required"><input name="measured_date" type="date" defaultValue={nowLocalDate()} required /></Field>
        <Field label="Ora" badge="required"><input name="measured_time" type="time" defaultValue={nowLocalTime()} required /></Field>
        <Field label="°Babo" badge="required"><input name="sugar_value" type="number" step="any" required disabled={blocksPrimaryCurve} /></Field>
        <Field label="T massa" unit="°C"><input name="temperature_mass" type="number" step="any" /></Field>
        {batch.has_cap && <Field label="T cappello/punto alto" unit="°C"><input name="temperature_cap" type="number" step="any" /></Field>}
        <CheckField name="measured_after_homogenization" label="Campione omogeneizzato" defaultChecked />
        <SensoryNotesField />
        <AdvancedFields title="Metodo e analisi" description="Strumento, campionamento e valori di laboratorio quando disponibili." compact>
          <Field label="Strumento">
            <select name="instrument" value={instrument} onChange={(event) => setInstrument(event.target.value)}>
              <option value="mustimeter">Mostimetro</option><option value="densimeter">Densimetro</option><option value="refractometer">Rifrattometro</option><option value="lab">Laboratorio</option><option value="other">Altro</option>
            </select>
          </Field>
          {instrument === 'refractometer' && <div className="method-warning full-width">{REFRACTOMETER_PRIMARY_COPY}</div>}
          {batch.sugar_unit === 'brix' && <div className="method-warning full-width">Questo batch storico usa °Bx come serie principale: conserva lo storico ed esportalo se serve, senza aggiungere nuovi valori alla curva primaria.</div>}
          <Field label="T ambiente" unit="°C"><input name="temperature_ambient" type="number" step="any" /></Field>
          <Field label="pH"><input name="ph" type="number" step="any" /></Field>
          <Field label="YAN/APA" unit="mg N/L"><input name="yan_apa" type="number" step="1" /></Field>
          <Field label="SO₂ libera" unit="mg/L"><input name="free_so2" type="number" step="1" /></Field>
          <Field label="Zuccheri residui" unit="g/L" hint="Dato analitico/laboratorio, utile soprattutto verso fine fermentazione."><input name="residual_sugar" type="number" step="any" /></Field>
          <Field label="Acidità volatile" unit="g/L"><input name="volatile_acidity" type="number" step="any" /></Field>
          <Field label="Titolo alcolometrico misurato" unit="% vol" hint="Dato analitico: non inserire la stima da °Babo."><input name="alcohol_abv" type="number" min="0" max="25" step="any" /></Field>
        </AdvancedFields>
        {error && <div className="error-box full-width">{error}</div>}
        <div className="actions"><button type="submit" disabled={saving || blocksPrimaryCurve}><Activity size={16} /> {saving ? 'Salvo...' : 'Aggiungi misura'}</button></div>
      </form>
    </section>
  )
}

function InterventionForm({ api, batch }: Actions & { batch: Batch }) {
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState('')
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const form = event.currentTarget
      const data = new FormData(form)
      await api.addIntervention(batch.id, {
        occurred_at: toIsoFromParts(data.get('occurred_date'), data.get('occurred_time')),
        intervention_type: data.get('intervention_type'),
        description: data.get('description') ?? '',
        quantity: data.get('quantity') ?? '',
        author: data.get('author') ?? '',
      })
      api.saved(form)
      form.reset()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante il salvataggio dell’intervento')
    } finally {
      setSaving(false)
    }
  }
  return (
    <section className="panel">
      <h2>Intervento</h2>
      <form className="form-grid compact" onSubmit={submit}>
        <Field label="Data" badge="required"><input name="occurred_date" type="date" defaultValue={nowLocalDate()} required /></Field>
        <Field label="Ora" badge="required"><input name="occurred_time" type="time" defaultValue={nowLocalTime()} required /></Field>
        <Field label="Tipo intervento" badge="required">
          <select name="intervention_type" defaultValue="pump_over_punch_down">
            <optgroup label="Azioni comuni">
              <option value="pump_over_punch_down">Rimontaggio/follatura</option><option value="cooling">Raffreddamento</option><option value="warming">Riscaldamento</option><option value="racking">Travaso</option><option value="skin_separation_pressing">Svinatura/separazione bucce/pressatura</option>
            </optgroup>
            <optgroup label="Azioni tecniche">
              <option value="oxygenation">Ossigenazione reale</option><option value="nutrients">Nutrienti</option><option value="corrective_inoculation">Inoculo correttivo/reinoculo</option><option value="so2">Solforosa</option><option value="sanitation">Sanificazione</option><option value="analysis">Analisi</option><option value="other">Altro</option>
            </optgroup>
          </select>
        </Field>
        <Field label="Note"><input name="quantity" placeholder="es. 20 min, 5 hL, prodotto/lotto, ossigeno reale sì/no" /></Field>
        <AdvancedFields title="Dettagli intervento" description="Autore e descrizione estesa, se servono nello storico." compact>
          <Field label="Autore"><input name="author" /></Field>
          <Field label="Descrizione" className="full-width"><textarea name="description" /></Field>
        </AdvancedFields>
        {error && <div className="error-box full-width">{error}</div>}
        <div className="actions"><button type="submit" disabled={saving}><RefreshCw size={16} /> {saving ? 'Salvo...' : 'Registra intervento'}</button></div>
      </form>
    </section>
  )
}

function Timeline({ batch }: { batch: Batch }) {
  const rows = [
    ...batch.measurements.map((item) => ({ edit: {'data-edit':item.id}, kind: 'measure', date: item.measured_at, label: `${item.sugar_value} ${sugarUnitLabel(batch.sugar_unit)}`, detail: `T massa ${item.temperature_mass ?? '-'} °C` })),
    ...batch.interventions.map((item) => ({ edit: {'data-intervention':item.id}, kind: 'intervention', date: item.occurred_at, label: labels[item.intervention_type] ?? item.intervention_type, detail: item.description || item.quantity })),
  ].sort((a, b) => compareTime(b.date,a.date))
  return (
    <section className="panel timeline">
      <h2>Timeline</h2>
      {rows.map((row, index) => (
        <div className={`timeline-row ${row.kind}`} key={`${row.kind}-${row.date}-${index}`}>
          <span>{new Date(row.date).toLocaleString()}</span>
          <strong>{row.label}</strong>
          <p>{row.detail} {!batch.closed && batch.sugar_unit==='babo' &&
            <button className="ghost" {...row.edit}>{row.kind==='measure'?'Correggi':'Correggi intervento'}</button>}</p>
        </div>
      ))}
    </section>
  )
}

function Field({ label, badge, unit, hint, className = '', children }: { label: string; badge?: BadgeKind; unit?: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-head"><span>{badge && <Badge kind={badge} />}{label}{unit && <em>{unit}</em>}</span></span>
      {children}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  )
}

function CheckField({ name, label, badge, hint, defaultChecked = false }: { name: string; label: string; badge?: BadgeKind; hint?: string; defaultChecked?: boolean }) {
  return (
    <label className="check field">
      <span className="field-head"><span>{badge && <Badge kind={badge} />}{label}</span></span>
      <span className="check-line"><input name={name} type="checkbox" defaultChecked={defaultChecked} /> Sì</span>
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  )
}

function SensoryNotesField() {
  return (
    <fieldset className="sensory-field full-width">
      <legend>Note sensoriali</legend>
      <div className="chip-list">
        {sensoryNoteOptions.map((option) => (
          <label className="sensory-chip" key={option}>
            <input type="checkbox" name="sensory_note_chip" value={option} />
            <span>{option}</span>
          </label>
        ))}
      </div>
      <textarea name="sensory_notes" placeholder="Scrivi una nota libera se serve" />
    </fieldset>
  )
}

function AdvancedFields({ title, description, compact = false, children }: { title: string; description?: string; compact?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  return (
    <details className="advanced-fields full-width" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <span className="advanced-summary-copy">
          <strong>{title}</strong>
          {description && <small>{description}</small>}
        </span>
        <span className="advanced-state">{open ? 'Chiudi' : 'Apri'}</span>
      </summary>
      <div className={`form-grid ${compact ? 'compact' : 'wide'} nested`}>
        {children}
      </div>
    </details>
  )
}

function Badge({ kind }: { kind: BadgeKind }) {
  const text = { required: 'Obbligatorio', recommended: 'Consigliato' }[kind]
  return <span className={`field-badge ${kind}`} title={text}>*</span>
}
