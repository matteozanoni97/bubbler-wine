import { type Archive, emptyArchive, encode, maxBytes, schema } from './archive'

type Snapshot = {revision: number; archive: Archive; legacy?: true}
const store = 'cellar'
const key = 'current'

export function openCellar(name = 'bubbler-wine'): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(store)
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => db.close()
      resolve(db)
    }
  })
}

type Row = {revision:number; json:string; layout?:number; bytes?:number}
const size = (json:string)=>new TextEncoder().encode(json).length
const modern = (revision:number,json:string)=>({revision,json,layout:2,bytes:size(json)})

function decode(row:Row):Snapshot {
  if (!Number.isSafeInteger(row.revision) || row.revision<1 || typeof row.json!=='string')
    throw Error('Archivio non valido')
  const bytes = size(row.json)
  if (bytes>maxBytes || (row.layout!==undefined && (row.layout!==2 || row.bytes!==bytes)))
    throw Error('Formato locale non valido')
  const archive = schema.parse(JSON.parse(row.json))
  return row.layout===undefined ? {revision:row.revision,archive,legacy:true} : {revision:row.revision,archive}
}

export function recovery(db:IDBDatabase) {
  return read(db,'before-upgrade')
}

export async function load(db:IDBDatabase):Promise<Snapshot> {
  return await read(db,key) ?? {revision:0, archive:emptyArchive()}
}

function read(db:IDBDatabase,id:string):Promise<Snapshot|undefined> {
  return new Promise((resolve, reject) => {
    const req = db.transaction(store).objectStore(store).get(id)
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      try {
        const row = req.result
        resolve(row === undefined ? undefined :
          decode(row))
      } catch (e) { reject(e) }
    }
  })
}

// Compare and replace within a single transaction, including during restore.
export function save(db:IDBDatabase,snapshot:Snapshot) {
  return write(db,snapshot,false)
}

export function migrate(db:IDBDatabase,snapshot:Snapshot) {
  return write(db,snapshot,true)
}

const stale = ()=>new Error('Archivio modificato in un’altra scheda. Ricarica prima di salvare.')

async function write(db:IDBDatabase,snapshot:Snapshot,migration:boolean):Promise<number> {
  const json = encode(snapshot.archive)
  const revision = snapshot.revision + 1
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    const table = tx.objectStore(store)
    let failure: unknown
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('Scrittura interrotta'))
    tx.oncomplete = () => resolve(revision)
    const req = table.get(key)
    req.onsuccess = () => {
      try {
        const row:Row|undefined = req.result
        if ((row?.revision ?? 0)!==snapshot.revision || !Number.isSafeInteger(revision)) throw stale()
        const previous = row && decode(row)
        if (previous?.legacy!==snapshot.legacy) throw stale()
        if (!migration) {
          table.put(snapshot.legacy ? {revision,json} : modern(revision,json),key)
          if (db.name==='bubbler-example' && !snapshot.archive.batches.length) table.delete('before-upgrade')
          return
        }
        if (!row || !previous?.legacy || encode(previous.archive)!==json) throw stale()
        table.put(row,'before-upgrade')
        table.put(modern(revision,row.json),key)
        // Read both writes inside the same transaction so verification can still abort it.
        for (const id of ['before-upgrade',key]) {
          const check = table.get(id)
          check.onsuccess = ()=>{
            try {
              const result = decode(check.result)
              const legacy = id!==key
              if (!!result.legacy!==legacy || result.revision!==(legacy?row.revision:revision)
                || check.result.json!==row.json || encode(result.archive)!==json)
                throw Error('Verifica della conversione fallita')
            } catch (e) { failure = e; tx.abort() }
          }
        }
      } catch (e) {
        failure = e
        tx.abort()
      }
    }
  })
}
