import {resume,updates} from './update'
import {methods,methodOf,actionLabels} from './labels'
import {lotFile} from './tables'
import { compareTime } from './time'
import {chart} from './chart'
import {emptyArchive, encode, inspectBackup, type Archive, type Batch} from './archive'
import {load, migrate, openCellar, recovery, save} from './storage'
import {diagnose} from './diagnostics'
import {copy} from './messages'

const main = document.querySelector('main')!
const byId = (id:string) => document.getElementById(id)!
const escapeText = (s:string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;')
const now = () => new Date().toISOString()
const showDate = (s:string) => new Date(s).toLocaleString('it-IT')
const nextId = (rows:{id:number}[]) => rows.reduce((id,row)=>Math.max(id,row.id+1),1)
type Reading = Batch['measurements'][number]
type Intervention = Batch['interventions'][number]
let db: IDBDatabase
let snapshot: Awaited<ReturnType<typeof load>>
let demo = false
let current: number | undefined
let pending: Awaited<ReturnType<typeof inspectBackup>> | undefined
const dirty = new Set<HTMLFormElement>()
let busy = false
let hasRecovery = false
let lastExport = ''

const previous = resume()
void updates(()=>({blocked:busy || !!dirty.size || !!pending || !snapshot,demo,current}))

function batch(id:number, lot_code:string, style:Batch['style'], initial_sugar:number, vintage:number):Batch {
  return {id,lot_code,style,initial_sugar,vintage,created_at:now(),updated_at:now(),closed:false,
    winery_name:'',wine_name:'',tank_code:'',grape_variety:'',vessel_type:'other',
    has_cap:false,has_maceration:false,cap_management:'',sugar_unit:'babo',usual_instrument:'mustimeter',
    start_type:'unknown',start_details:'',must_notes:'',measurements:[],interventions:[],diagnoses:[]}
}

function record(b:Batch) {
  const result = diagnose(b)
  b.diagnoses.push({...result,method_uncertain:methodUncertain(b),id:nextId(b.diagnoses),batch_id:b.id,generated_at:now()})
}

function example() {
  const a = emptyArchive()
  const b = batch(1,'Esempio R01','red',22,2026)
  b.measurements.push({id:1,batch_id:1,measured_at:'2026-09-10T09:00:00Z',created_at:now(),updated_at:now(),
    sugar_value:20,temperature_mass:24,instrument:'mustimeter',refractometer_correction:'not_applicable',
    measured_after_homogenization:true,sensory_notes:''})
  record(b)
  a.batches.push(b)
  return a
}

async function start(useDemo:boolean,selected?:number,compatible=false) {
  const connection = await openCellar(useDemo?'bubbler-example':'bubbler-wine')
  try {
    const state = await load(connection)
    if (state.legacy && !compatible) {
      db?.close()
      db = connection
      snapshot = state
      demo = useDemo
      current = selected
      dirty.clear()
      pending = undefined
      main.innerHTML = `<h1>Aggiorna il formato dell’archivio${demo?' di esempio':''}</h1>
        <p>Prima di continuare scarica e verifica una copia. Custodiscila perché contiene informazioni della cantina.
        Durante l’aggiornamento conserveremo anche una copia su questo dispositivo.</p>
        <button data-action="export">Esporta archivio JSON</button><p id="exported"></p>
        <button data-action="migrate">Aggiorna archivio</button>
        <button data-action="compatible">Apri nel formato precedente</button>`
      return
    }
    try {
      const probe = connection.transaction('cellar','readwrite')
      await new Promise<void>((resolve,reject)=>{
        probe.oncomplete = ()=>resolve()
        probe.onabort = ()=>reject(probe.error)
        const table = probe.objectStore('cellar')
        table.put(true,'probe')
        table.delete('probe')
      })
    } catch (error) {
      // If reading still works, keep a way out even when no more writes are possible.
      if (db || useDemo || !state.archive.batches.length) throw error
      db = connection
      snapshot = state
      main.innerHTML = `<h1>Inserimento disabilitato</h1>
        <p>Archivio locale non disponibile in scrittura. Controlla spazio e permessi del browser.
        Prima di cancellare dati, scarica e verifica una copia. Il file contiene informazioni della cantina.</p>
        <button data-action="export">Esporta archivio JSON</button><p id="exported"></p>`
      return
    }
    if (useDemo && !state.archive.batches.length) {
      state.archive = example()
      state.revision = await save(connection,state)
    }
    hasRecovery = !useDemo && !!await recovery(connection).catch(()=>undefined)
    db?.close()
    db = connection
    snapshot = state
    demo = useDemo
    current = state.archive.batches.some(b=>b.id===selected)?selected:undefined
    pending = undefined
    lastExport = ''
    try {lastExport = localStorage.getItem(db.name+'-export') ?? ''} catch {}
    render()
    if (!demo && !state.legacy) {
      void navigator.serviceWorker?.ready.then(r=>r.active?.postMessage('archive-ready')).catch(()=>{})
    }
  } catch(e) {connection.close(); throw e}
}

async function commit(archive:Archive, selected=current) {
  const revision = await save(db,{...snapshot,archive})
  snapshot = {...snapshot,archive,revision}
  current = selected
  pending = undefined
  render('Salvato su questo dispositivo.')
}

function assessment(b:Batch) {
  if (!b.measurements.length) return '<p>Nessuna misura registrata.</p>'
  return observation(diagnose(b),false,methodUncertain(b),b.start_type==='unknown')
}

function methodUncertain(b:Batch) {
  return b.measurements.some(r=>r.instrument==='other' ||
    (r.instrument==='refractometer' && r.refractometer_correction!=='corrected'))
}

function observation(result:ReturnType<typeof diagnose>,historical:boolean,uncertain=false,unknownStart=false) {
  const insufficient = result.status === 'insufficient_trend'
  const slow = result.status === 'slow_active'
  const missing = [...new Set([...result.data_missing,...result.messages.flatMap(m=>m.missing_data)])]
  const messages = result.messages.filter(m=>!((insufficient || slow || uncertain) && m.observation === copy.regular.observation))
  // Keep the original result in the archive. Only qualify the current presentation.
  const has = (id:string)=>messages.some(m=>m.rule_id===id)
  const nutrition = has(copy.nutrition.rule_id)
  const tail = has(copy.tail.rule_id)
  const notes = has(copy.sensory.rule_id) || messages.some(m=>m.data_used.sensory_note_categories?.length || m.data_used.sensory_notes)
  function summary(m:typeof messages[number]) {
    if (historical) return m.observation
    if (m.rule_id===copy.nutrition.rule_id)
      return 'Il possibile stress nutrizionale è un’ipotesi da verificare. Una nota da sola non dimostra un rallentamento.'
    if (m.rule_id===copy.rescue.rule_id)
      return 'La variazione dei °Babo è ridotta. Prima di concludere che la fermentazione sia ferma verifica le misure e gli zuccheri residui.'
    if (m.rule_id===copy.tail.rule_id)
      return 'Verifica come sta procedendo la fase finale. La durata della coda non è stata misurata dall’app.'
    if (m.rule_id===copy.sensory.rule_id)
      return 'Una parola nella nota sensoriale richiede una verifica del testo.'
    return m.observation
  }
  return `<aside><strong>${historical?'Osservazione salvata':'Osservazioni sulla serie'}</strong>
    ${historical ? '<p>Valutazione alla data indicata. Le misure possono essere state corrette in seguito.</p>' : ''}
    ${uncertain ? '<p>Prima di interpretare la curva verifica il metodo di misura. Se hai usato un rifrattometro, controlla la correzione.</p>' : ''}
    ${result.data_used.alcohol_abv != null && result.data_used.alcohol_abv_measured_at ?
      '<p>Ultimo titolo alcolometrico misurato · '+result.data_used.alcohol_abv+' % vol · '+showDate(result.data_used.alcohol_abv_measured_at)+'</p>' : ''}
    ${insufficient ? '<p>Dati insufficienti per valutare l’andamento.</p>' : ''}
    ${slow ? '<p>Consumo zuccherino lento. Ricontrolla l’andamento alla prossima misura.</p>' : ''}
    ${messages.map(m=>`<p>${escapeText(summary(m))}</p><p><b>Prossimo controllo</b> ${escapeText(m.next_check)}</p>`).join('')}
    ${notes ? '<p>Rileggi la nota completa. Il riconoscimento per parole chiave può ignorare una negazione.</p>' : ''}
    ${nutrition && unknownStart ? '<p>Avvio non noto. Controlla come è partita la fermentazione prima di interpretare i dati.</p>' : ''}
    ${tail ? '<p>Considera anche durata, recipiente e storia del lotto. Questa segnalazione non identifica una contaminazione.</p>' : ''}
    ${historical && nutrition ? '<p>Una nota da sola non dimostra un rallentamento.</p>' : ''}
    ${missing.length ? '<p>Dati mancanti · '+escapeText(missing.join(', '))+'</p>' : ''}
  </aside>`
}

function localTime(iso=now()) {
  const d = new Date(iso)
  return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
function readingForm(b:Batch,r?:Reading) {
  return `<form id="reading" data-id="${r?.id ?? ''}">
    <div class="fields">
    <label>Data e ora<input name="time" type="datetime-local" required value="${localTime(r?.measured_at)}"></label>
    <label>Metodo<select name="method" required>
      ${Object.entries(methods).map(([key,label])=>`<option value="${key}" ${r && methodOf(r)===key?'selected':''}>${label}</option>`).join('')}
    </select></label>
    <label>Lettura (°Babo)<input name="sugar" type="number" step="any" min="-10" max="45" required value="${r?.sugar_value ?? ''}"></label>
    <small>Solo valori espressi in °Babo. Nessuna conversione da °Brix o densità.</small>
    <label>Massa (°C)<input name="temp" type="number" min="-5" max="45" step="any" value="${r?.temperature_mass ?? ''}"></label>
    ${b.has_cap ? `<label>Cappello (°C)<input name="cap" type="number" step="any" min="-5" max="50" value="${r?.temperature_cap ?? ''}"></label>` : ''}
    <label>YAN/APA (mg N/L)<input name="yan" type="number" step="any" min="0" max="1000" value="${r?.yan_apa ?? ''}"></label>
    <label>pH<input name="ph" type="number" step="any" min="2.5" max="4.5" value="${r?.ph ?? ''}"></label>
    <label>SO₂ libera (mg/L)<input name="free" type="number" step="any" min="0" max="300" value="${r?.free_so2 ?? ''}"></label>
    <label>Titolo alcolometrico misurato (% vol alla data della misura)<input name="alcohol" type="number" step="any" min="0" max="25" value="${r?.alcohol_abv ?? ''}"></label>
    <label>Zuccheri residui (g/L)<input name="residual" type="number" step="any" min="0" max="300" value="${r?.residual_sugar ?? ''}"></label>
    <label>Acidità volatile (g/L)<input name="volatile" type="number" step="any" min="0" max="5" value="${r?.volatile_acidity ?? ''}"></label>
    <label>Note sensoriali<textarea name="notes" maxlength="16000">\n${escapeText(r?.sensory_notes ?? '')}</textarea></label>
    <label><input type="checkbox" name="mixed" ${r?.measured_after_homogenization?'checked':''}> Misura dopo omogeneizzazione</label>
    </div><div class="row"><button class="primary">${r?'Salva correzione':'Salva misura'}</button>
    ${r?'<button type="button" data-action="cancel">Annulla</button>':''}</div></form>`
}

function interventionForm(i?:Intervention) {
  return `<details id="intervention" ${i?'open':''}><summary>${i?'Correggi intervento':'Registra intervento'}</summary>
    <form id="action" data-id="${i?.id ?? ''}"><div class="fields">
    <label>Data intervento<input name="time" type="datetime-local" required value="${localTime(i?.occurred_at)}"></label>
    <label>Tipo<select name="actionType">${Object.entries(actionLabels).map(([k,v])=>
      `<option value="${k}" ${k===i?.intervention_type?'selected':''}>${v}</option>`).join('')}</select></label>
    <label>Descrizione<textarea name="description" maxlength="16000" required>\n${escapeText(i?.description ?? '')}</textarea></label></div>
    <div class="row"><button>${i?'Salva modifiche intervento':'Salva intervento'}</button>
    ${i?'<button type="button" data-action="cancel">Annulla</button>':''}</div></form></details>`
}

function identity(b?:Batch) {
  return `<label>Codice lotto<input name="code" required maxlength="120" pattern=".*\\S.*" value="${escapeText(b?.lot_code ?? '')}"></label>
    <label>Vendemmia<input name="year" type="number" min="1900" max="2100" required value="${b?.vintage ?? new Date().getFullYear()}"></label>
    <label>Vino<input name="wine" maxlength="16000" value="${escapeText(b?.wine_name ?? '')}"></label>
    <label>Vasca<input name="tank" maxlength="16000" value="${escapeText(b?.tank_code ?? '')}"></label>
    <label>Vitigno<input name="grape" maxlength="16000" value="${escapeText(b?.grape_variety ?? '')}"></label>`
}

function diary(b:Batch) {
  const editable = !b.closed && b.sugar_unit==='babo'
  const events = [
    ...b.measurements.map(r=>({time:r.measured_at,html:`<div><small>${showDate(r.measured_at)}</small>
      <b>${r.sugar_value} ${b.sugar_unit==='babo'?'°Babo':'°Bx'}</b> · Massa ${r.temperature_mass ?? 'n.d.'} °C
      ${r.temperature_cap!=null?' · Cappello '+r.temperature_cap+' °C':''}
      ${r.alcohol_abv != null ? ' · Alcol '+r.alcohol_abv+' % vol' : ''}
      ${r.residual_sugar != null ? ' · Residui '+r.residual_sugar+' g/L' : ''}
      ${r.volatile_acidity != null ? ' · Volatile '+r.volatile_acidity+' g/L' : ''}
      <br>${methods[methodOf(r)]} · ${r.measured_after_homogenization?'Dopo omogeneizzazione':'Omogeneizzazione da confermare'}
      <br><span class="note">${escapeText(r.sensory_notes)}</span></div>
      ${editable?`<button data-edit="${r.id}">Correggi</button>`:''}`})),
    ...b.interventions.map(i=>({time:i.occurred_at,html:`<div><small>${showDate(i.occurred_at)} · Intervento</small><span class="note">${escapeText(i.description)}</span></div>
      ${editable?`<button data-intervention="${i.id}">Correggi intervento</button>`:''}`}))
  ].sort((a,b)=>compareTime(b.time,a.time))
  return `<button data-action="list">Tutti i lotti</button>
    <h1>${escapeText(b.lot_code)}</h1>
    <div class="row">${b.vintage} · ${b.closed?'Chiuso':'Aperto'}
    <button data-action="toggle">${b.closed?'Riapri':'Chiudi'} lotto</button></div>
    <p>${[b.wine_name,b.grape_variety,b.tank_code && 'Vasca '+b.tank_code].filter(Boolean).map(escapeText).join(' · ')}</p>
    ${b.closed?'':`<details><summary>Modifica anagrafica</summary><form id="identity">
      <div class="fields">${identity(b)}</div><button>Salva anagrafica</button></form></details>`}
    ${assessment(b)}
    ${b.diagnoses.length ? `<details id="history"><summary>Storico delle osservazioni (${b.diagnoses.length})</summary>
      ${[...b.diagnoses].reverse().sort((a,b)=>compareTime(b.generated_at,a.generated_at)).map(d=>
        `<details><summary>${showDate(d.generated_at)}</summary>${observation(d,true,d.method_uncertain ?? true)}</details>`).join('')}
    </details>` : ''}
    <details><summary>Esporta lotto</summary>
      <p>Solo dati salvati. Il CSV contiene le misure. Il file Excel include anche anagrafica e interventi. Controlla nomi e note prima di condividerli. Per il ripristino salva l’archivio JSON dal diario di cantina.</p>
      <div class="row"><button data-action="csv">Scarica CSV</button><button data-action="xlsx">Scarica XLSX</button></div>
    </details>
    ${chart(b)}
    ${editable?`<h2 id="editor">Nuova misura</h2>${readingForm(b)}
    ${interventionForm()}`:''}
    <h2 id="events" tabindex="-1">Diario</h2>${events.map(e=>'<article>'+e.html+'</article>').join('')}`
}

function home(a:Archive) {
  return `<h1>${demo?'Archivio di esempio':'Diario di cantina'}</h1>
    <div class="row"><button data-action="switch">${demo?'Torna al diario':'Apri esempio separato'}</button>
    ${demo?'<button data-action="erase">Cancella esempio</button>':''}</div>
    <h2>Lotti</h2>
    ${a.batches.map(b=>`<article><div><b>${escapeText(b.lot_code)}</b><small>${b.vintage} · ${b.closed?'Chiuso':'Aperto'} · Misure ${b.measurements.length}</small></div>
      <button data-open="${b.id}">Apri lotto</button></article>`).join('') || '<p>Archivio vuoto. Crea un lotto o ripristina una copia.</p>'}
    <details><summary>Nuovo lotto</summary><form id="new"><div class="fields">
      ${identity()}
      <label>Stile<select name="style" required><option value="">Scegli</option><option value="red">Rosso</option><option value="white">Bianco</option>
      <option value="rose">Rosato</option><option value="macerated">Macerato</option></select></label>
      <label>Avvio<select name="start"><option value="unknown">Non noto</option><option value="spontaneous">Spontaneo</option>
      <option value="pied_de_cuve">Pied de cuve</option><option value="commercial_yeast">Lievito commerciale</option>
      <option value="selected_indigenous_yeast">Lievito indigeno selezionato</option><option value="other">Altro</option></select></label>
      <label>YAN/APA iniziale (mg N/L)<input name="initialYan" type="number" step="any" min="0" max="1000"></label>
      <label>Inizio (°Babo)<input name="initial" type="number" min="-5" max="40" step="any" required></label>
      <label><input type="checkbox" name="cap"> Con cappello</label>
      <label><input type="checkbox" name="maceration"> Con macerazione</label>
    </div><button class="primary">Crea lotto</button></form></details>
    ${demo?'':backup()}`
}

function backup() {
  return `<h2>Copia dell’archivio</h2>
    <p>I dati restano in questo profilo e sono visibili a chi lo usa. Se cambi sito o dispositivo, cancelli i dati del browser o chiudi la navigazione privata, potresti perderli. Conserva una copia esterna protetta.</p>
    <p id="exported">${lastExport?'Ultima esportazione avviata il '+escapeText(lastExport):'Nessuna esportazione registrata.'}</p>
    <button data-action="export">Esporta archivio JSON</button>
    ${hasRecovery?'<button data-action="recovery">Scarica copia precedente all’aggiornamento</button>':''}
    <details><summary>Ripristina da una copia</summary>
    <label>Archivio JSON o vecchio JSON di un lotto<input id="file" type="file" accept=".json,application/json"></label>
    <div id="preview"></div></details>`
}

function render(message='',focusHeading=true) {
  dirty.clear()
  byId('notice').textContent = message
  byId('error').textContent = ''
  const b = snapshot.archive.batches.find(b=>b.id===current)
  main.innerHTML = (demo?'<p><b>Dati di esempio separati</b></p>':'') + (snapshot.legacy?'<p>Formato precedente in uso. Riapri la pagina per riprovare l’aggiornamento.</p>':'') + (b?diary(b):home(snapshot.archive))
  if (!focusHeading) return
  const heading = main.querySelector('h1')!
  heading.tabIndex = -1
  requestAnimationFrame(()=>heading.focus({preventScroll:true}))
  window.scrollTo(0,0)
}

async function run(task:()=>Promise<void>,failure='Salvataggio non riuscito. Controlla i dati e lo spazio disponibile.') {
  if (busy) return
  busy = true
  main.inert = true
  byId('notice').textContent = ''
  byId('error').textContent = ''
  try { await task() }
  catch(e) {
    byId('error').textContent = e instanceof DOMException && e.name==='QuotaExceededError'
      ? 'Spazio esaurito. Scrittura non riuscita. Libera spazio senza cancellare i dati di questo sito e riprova.'
      : e instanceof Error && e.message.startsWith('Archivio modificato') ? e.message : failure
    byId('error').scrollIntoView()
  } finally { main.inert = false; busy = false }
}
const discard = () => !dirty.size || confirm('Scartare le modifiche non salvate?')
main.oninput = e => {
  const form = (e.target as HTMLElement).closest('form')
  if (form) dirty.add(form)
  if (e.target instanceof HTMLTextAreaElement && e.target.name==='description')
    e.target.setCustomValidity(e.target.value.trim() ? '' : 'Inserisci una descrizione.')
}
window.onbeforeunload = e => { if (dirty.size || busy) e.preventDefault() }

main.onsubmit = e => {
  e.preventDefault()
  const form = e.target as HTMLFormElement
  if ([...dirty].some(other=>other!==form) &&
      !confirm('Salvare e scartare i dati non salvati nell’altro modulo?')) return
  const data = new FormData(form)
  const field = (name:string)=>String(data.get(name) ?? '')
  // The browser normalizes line endings in textarea controls.
  const multiline = (name:string,original?:string) =>
    original !== undefined && original.replace(/\r\n?/g,'\n')===field(name) ? original : field(name)
  void run(async()=>{
    const archive = structuredClone(snapshot.archive)
    const details = () => ({lot_code:field('code').trim(),vintage:+field('year'),
      wine_name:field('wine'),tank_code:field('tank'),grape_variety:field('grape')})
    if (form.id==='new') {
      const b = batch(nextId(archive.batches),field('code').trim(),field('style') as Batch['style'],+field('initial'),+field('year'))
      Object.assign(b,details())
      b.start_type = field('start') as Batch['start_type']
      b.initial_yan_apa = field('initialYan') ? +field('initialYan') : null
      b.has_cap = data.has('cap')
      b.has_maceration = data.has('maceration')
      archive.batches.push(b)
      return commit(archive,b.id)
    }
    const b = archive.batches.find(b=>b.id===current)!
    if (b.closed) return
    if (form.id==='identity') {
      Object.assign(b,details(),{updated_at:now()})
      return commit(archive)
    }
    const time = new Date(field('time')).toISOString()
    if (localTime(time)!==field('time')) throw new Error()
    if (form.id==='reading') {
      const old = b.measurements.find(r=>r.id===Number(form.dataset.id))
      const method = field('method')
      if (!Object.hasOwn(methods,method)) throw new Error()
      const optical = method==='corrected' || method==='uncorrected' || method==='unknown'
      const unchanged = old && methodOf(old)===method
      const r:Reading = {id:nextId(b.measurements),batch_id:b.id,created_at:now(),
        ...old,instrument:optical?'refractometer':method as Reading['instrument'],
        refractometer_correction:unchanged ? old.refractometer_correction : optical ? method : 'not_applicable',
        updated_at:now(),measured_at:old && localTime(old.measured_at)===field('time')?old.measured_at:time,
        sugar_value:+field('sugar'),temperature_mass:field('temp')?+field('temp'):null,
        measured_after_homogenization:data.has('mixed'),sensory_notes:multiline('notes',old?.sensory_notes)}
      r.alcohol_abv = field('alcohol') ? +field('alcohol') : null
      r.residual_sugar = field('residual') ? +field('residual') : null
      r.volatile_acidity = field('volatile') ? +field('volatile') : null
      r.yan_apa = field('yan') ? +field('yan') : null
      r.ph = field('ph') ? +field('ph') : null
      r.free_so2 = field('free') ? +field('free') : null
      if (b.has_cap) r.temperature_cap = field('cap')?+field('cap'):null
      if (old) Object.assign(old,r)
      else b.measurements.push(r)
    } else if (form.id==='action') {
      const intervention_type = field('actionType') as Intervention['intervention_type']
      if (form.dataset.id) {
        const old = b.interventions.find(i=>i.id===Number(form.dataset.id))!
        if (localTime(old.occurred_at)!==field('time')) old.occurred_at = time
        old.intervention_type = intervention_type
        old.description = multiline('description',old.description)
      } else b.interventions.push({id:nextId(b.interventions),batch_id:b.id,created_at:now(),occurred_at:time,
        intervention_type,description:field('description'),quantity:'',author:''})
    }
    record(b)
    b.updated_at = now()
    await commit(archive)
  })
}

main.onchange = e => {
  const input = e.target as HTMLInputElement
  if (input.id!=='file') return
  const file = input.files?.[0]
  pending = undefined
  byId('preview').replaceChildren()
  input.value = ''
  if (!file) return
  void run(async()=>{
    const p = await inspectBackup(file)
    pending = p
    const existing = snapshot.archive.batches
    const ids = new Set(existing.map(b=>b.id))
    const conflicts = p.archive.batches.filter(b=>ids.has(b.id)).length
    const lot = p.archive.batches[0]
    const legacy = p.legacy ? `<p>Vecchio JSON di un lotto · <b>${escapeText(lot.lot_code)}</b> · ${lot.vintage}.
      ${existing.some(b=>b.lot_code===lot.lot_code && b.vintage===lot.vintage)?'Codice e annata già presenti. ':''}
      Il lotto sarà aperto. Autori e dati di account saranno esclusi. Le date senza fuso sono lette in UTC.
      ${lot.sugar_unit==='brix'?'Misure in °Bx disponibili in sola lettura.':''}</p>` : ''
    byId('preview').innerHTML = `<aside>${legacy}Lotti ${p.lots} (chiusi ${p.closed}) · Misure ${p.readings} · Interventi ${p.actions} · Osservazioni ${p.observations}
      <p>Identificativi di lotto in comune ${conflicts}. Tutti i lotti attuali (${existing.length}) saranno sostituiti. Esporta prima una copia.</p>
      <div class="row"><button data-action="export">Salva copia attuale</button>
      <button data-action="cancel">Annulla</button><button data-action="restore">Sostituisci archivio</button></div></aside>`
  },'Copia non valida, incompatibile o oltre 32 MiB. Archivio invariato.')
}

main.onclick = e => {
  const button = (e.target as HTMLElement).closest('button')
  if (!button || button.form && button.type==='submit') return
  const {open,edit,intervention,action} = button.dataset
  if (action==='migrate' || action==='compatible') {
    void run(async()=>{
      if (action==='migrate') await migrate(db,snapshot)
      await start(demo,current,action==='compatible')
    },'Apertura non riuscita. Ricarica la pagina o apri nel formato precedente.')
    return
  }
  if (action==='recovery') {
    void run(async()=>{
      const copy = await recovery(db)
      if (!copy) throw Error()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([encode(copy.archive)],{type:'application/json'}))
      link.download = 'bubbler-prima-aggiornamento.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),60000)
    },'Copia precedente non disponibile.')
    return
  }
  if (action==='export' || action==='csv' || action==='xlsx') {
    void run(async()=>{
      const latest = await load(db)
      const json = encode(latest.archive)
      if (latest.revision!==snapshot.revision || json!==encode(snapshot.archive))
        throw new Error('Archivio modificato in un’altra scheda. Ricarica prima di esportare.')
      const link = document.createElement('a')
      const lot = latest.archive.batches.find(b=>b.id===current)
      const file = action==='export' ? new Blob([json],{type:'application/json'}) : lotFile(lot!,action)
      link.href = URL.createObjectURL(file)
      const prefix = action==='export' ? 'bubbler' : 'bubbler-lotto-'+lot!.id
      link.download = prefix+'-'+now().replaceAll(':','-')+'.'+(action==='export'?'json':action)
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),60000)
      if (action!=='export') {
        byId('notice').textContent = 'Esportazione del lotto avviata. Verifica il file scaricato.'
        return
      }
      lastExport = showDate(now())
      byId('exported').textContent = 'Ultima esportazione avviata il '+lastExport+'. Verifica il file scaricato.'
      try {localStorage.setItem(db.name+'-export',lastExport)} catch {}
    },'Esportazione non riuscita. Verifica che il browser possa leggere l’archivio.')
    return
  }
  if (!discard()) return
  if (edit || intervention) {
    // Drop all discarded drafts, including any in the other forms.
    render('',false)
    const b = snapshot.archive.batches.find(b=>b.id===current)!
    if (intervention) {
      byId('intervention').outerHTML = interventionForm(b.interventions.find(i=>i.id===+intervention))
      byId('action').querySelector('input')!.focus()
      return
    }
    byId('editor').textContent = 'Correggi misura'
    byId('reading').outerHTML = readingForm(b,b.measurements.find(r=>r.id===Number(edit)))
    byId('reading').querySelector('input')!.focus()
    return
  }
  void run(async()=>{
    if (action==='switch') return start(!demo)
    if (action==='erase') {
      if (!confirm('Cancellare tutti i dati di esempio?')) return
      await commit(emptyArchive())
      return start(false)
    }
    if (action==='restore' && pending) {
      if (!confirm('Confermi la sostituzione di tutto l’archivio locale?')) return
      return commit(pending.archive)
    }
    if (action==='toggle') {
      const archive = structuredClone(snapshot.archive)
      const b = archive.batches.find(b=>b.id===current)!
      b.closed = !b.closed
      b.updated_at = now()
      return commit(archive)
    }
    if (open) current = +open
    if (action==='list') current = undefined
    pending = undefined
    render()
  })
}
void run(()=>start(previous?.demo===true,previous?.current),'Archivio locale non disponibile. Controlla spazio e permessi del browser, poi riapri la pagina.')
  .then(()=>{if(!snapshot) main.textContent='Inserimento disabilitato.'})
