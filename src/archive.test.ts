import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { emptyArchive, encode, inspectBackup, maxBytes, type Batch } from './archive'
import { openCellar, load, save } from './storage'

const date = '2026-09-10T10:00:00+02:00'
const event = {id: 1, batch_id: 1, created_at: date}
const lot: Batch = {
  id: 1, closed: false, lot_code: 'TEST', created_at: date, updated_at: date,
  vintage: 2026, winery_name: '', wine_name: '', tank_code: 'T01', style: 'white',
  grape_variety: '', vessel_type: 'steel', has_cap: false, has_maceration: false,
  cap_management: 'none', sugar_unit: 'babo', initial_sugar: 18.5,
  usual_instrument: 'mustimeter', start_type: 'spontaneous', start_details: '',
  must_notes: 'Prova', measurements: [{...event, measured_at: date, updated_at: date,
    sugar_value: 17.2, instrument: 'mustimeter', refractometer_correction: 'not_applicable',
    measured_after_homogenization: true, sensory_notes: 'Nota', temperature_mass: 19.3}],
  interventions: [{...event, occurred_at: date, intervention_type: 'analysis',
    description: 'Prova', quantity: '', author: ''}],
  diagnoses: [{id: 1, batch_id: 1, generated_at: date, rule_registry_version: 'test',
    status: 'test', confidence: 'low', data_used: {}, messages: [], data_missing: []}],
}
const sample = {...emptyArchive(), batches: [lot, {...lot, id: 2, closed: true,
  lot_code: 'CHIUSO', measurements: [], interventions: [], diagnoses: []}]}

test('reopen and transfer to an independent store, repeat without duplicates', async () => {
  const db = await openCellar('first')
  await save(db, {archive: sample, revision: 0})
  db.close()
  const reopened = await openCellar('first')
  const json = encode((await load(reopened)).archive)
  const preview = await inspectBackup(new Blob([json]))
  expect(preview).toMatchObject({lots: 2, closed: 1, readings: 1, actions: 1, observations: 1})
  const second = await openCellar('second')
  expect((await load(second)).archive).toEqual(emptyArchive())
  for (const revision of [0,1]) {
    await save(second, {revision, archive: preview.archive})
    expect((await load(second)).archive).toEqual(sample)
  }
  reopened.close()
  second.close()
})

test('invalid input, cancellation and stale writes preserve the committed revision', async () => {
  const db = await openCellar('protected')
  await save(db, {archive: sample, revision: 0})
  const bad = [
    {...sample, version: 2}, {...sample, token: 'test'},
    {...sample, batches: [lot, lot]},
    {...sample, batches: [{...lot, measurements: [{...lot.measurements[0], batch_id: 99}]}]},
    {...sample, batches: [{...lot, created_at: 'yesterday'}]},
  ]
  for (const obj of bad) {
    await expect(inspectBackup(new Blob([JSON.stringify(obj)]))).rejects.toThrow()
    await expect(save(db, {archive: JSON.parse(JSON.stringify(obj)), revision: 1})).rejects.toThrow()
  }
  await expect(inspectBackup(new Blob(['{']))).rejects.toThrow()
  await expect(inspectBackup({size: maxBytes+1} as Blob)).rejects.toThrow(/32 MiB/)
  await inspectBackup(new Blob([encode(emptyArchive())]))
  await expect(save(db, {archive: emptyArchive(), revision: 0})).rejects.toThrow(/scheda/)
  expect(await load(db)).toEqual({revision: 1, archive: sample})
  db.close()
})

test('historical observations and messages must reference measurements of their own lot', async () => {
  const valid = {batch_id:1, latest_measurement_id:1, latest_sugar:18, trend_measurement_ids:[1]}
  const message = {rule_id:'test',version:'1',observation:'',next_check:'',message:'',
    confidence:'low',severity:'info',data_used:valid,hypotheses:[],missing_data:[]}
  const inspect = (data:object, nested:object) => {
    const diagnosis = {...lot.diagnoses[0],data_used:data,messages:[{...message,data_used:nested}]}
    const other = {...sample.batches[1],measurements:[{...lot.measurements[0],id:2,batch_id:2}]}
    return inspectBackup(new Blob([JSON.stringify({...sample,batches:[{...lot,diagnoses:[diagnosis]},other]})]))
  }
  const restored = await inspect(valid,{latest_measurement_id:null,ignored_measurement_ids:[1]})
  expect(restored.archive.batches[0].diagnoses[0].data_used).toEqual(valid)
  for (const bad of [{batch_id:2},{latest_measurement_id:2},{trend_measurement_ids:[1,2]},
    {ignored_measurement_ids:[99]},{outlier_ids:[2]}]) {
    await expect(inspect(bad,valid)).rejects.toThrow(/osservazioni/)
    await expect(inspect(valid,bad)).rejects.toThrow(/osservazioni/)
  }
})

test('reject corrupt UTF-8 but preserve valid Unicode including a literal replacement character', async () => {
  const json = encode(sample)
  const bytes = new TextEncoder().encode(json)
  const start = json.indexOf('Nota')
  expect(start).toBeGreaterThan(0)
  bytes[new TextEncoder().encode(json.slice(0,start)).length] = 0xff
  await expect(inspectBackup(new Blob([bytes]))).rejects.toThrow()
  const valid = json.replace('Nota','Densità 🍇 �')
  expect(encode((await inspectBackup(new Blob(['\uFEFF',valid]))).archive)).toBe(valid)
})

test.each(['+24:00','-02:60'])('reject unreadable diary offset %s before restore', async offset => {
  const copy = structuredClone(sample)
  copy.batches[0].interventions[0].occurred_at = date.replace('+02:00',offset)
  await expect(inspectBackup(new Blob([JSON.stringify(copy)]))).rejects.toThrow()
  expect(()=>encode(copy)).toThrow()
})

import {lotFile} from './tables'
import {unzipSync,strFromU8} from 'fflate'

test.each(['=1','+1','-1','@test','\t123','\n1',' \r=3','\u200b＝1',' ＋1'])('CSV protects text %j',async code=>{
  const csv = await lotFile({...lot,lot_code:code},'csv').text()
  expect(csv).toContain('\r\n"\''+code+'",2026,')
})

test('lot tables retain units, offset, precision, nulls and zero without resorting the archive',async()=>{
  const first = {...lot.measurements[0],measured_at:'2026-09-10T08:00:00.000001Z',
    sugar_value:-1.23456789,temperature_mass:0,sensory_notes:'=1<&'}
  const b:Batch = {...lot,sugar_unit:'brix',measurements:[first,{...lot.measurements[0],id:2}]}
  const csv = await lotFile(b,'csv').text()
  expect(csv).toContain('Zuccheri (°Bx)')
  expect(csv.indexOf(date)).toBeLessThan(csv.indexOf(first.measured_at))
  expect(csv).toContain(',-1.23456789,"Mostimetro",0,,,')
  const xml = strFromU8(unzipSync(new Uint8Array(await lotFile(b,'xlsx').arrayBuffer()))['xl/worksheets/sheet1.xml'])
  expect(xml).toContain('=1&lt;&amp;</t>')
  expect(xml).toContain('<v>-1.23456789</v>')
  expect(xml).toContain(first.measured_at)
  expect(b.measurements[0]).toBe(first)
})

test('empty closed lot has a header and no unrelated readings',async()=>{
  const csv = await lotFile(sample.batches[1],'csv').text()
  expect(csv.trim().split('\r\n')).toHaveLength(1)
  expect(csv).not.toContain('TEST')
})

test('migration preserves history, rejects stale writers and rolls back a failed readback', async()=>{
  const {migrate,recovery} = await import('./storage')
  const db = await openCellar('migration')
  const legacy = {revision:1,archive:sample,legacy:true as const}
  db.transaction('cellar','readwrite').objectStore('cellar').put({revision:1,json:encode(sample)},'current')
  expect(await load(db)).toEqual(legacy)
  const put = IDBObjectStore.prototype.put
  IDBObjectStore.prototype.put = function(value,key) {
    return put.call(this,key==='current'?{...value,bytes:0}:value,key)
  }
  try {
    await expect(migrate(db,legacy)).rejects.toThrow()
  } finally { IDBObjectStore.prototype.put = put }
  expect(await recovery(db)).toBeUndefined()
  expect(await load(db)).toEqual(legacy)
  await migrate(db,legacy)
  expect(await recovery(db)).toEqual(legacy)
  expect(await load(db)).toEqual({revision:2,archive:sample})
  await expect(migrate(db,legacy)).rejects.toThrow(/scheda/)
  await expect(save(db,legacy)).rejects.toThrow(/scheda/)
  await save(db,{revision:2,archive:emptyArchive()})
  expect(await recovery(db)).toEqual(legacy)
  db.close()
})
