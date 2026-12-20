import { build } from 'vite'
import { zipSync } from 'fflate'
import { createHash } from 'node:crypto'
import { readFileSync as read, writeFileSync as write, readdirSync, lstatSync } from 'node:fs'

const hash = data => createHash('sha256').update(data).digest('hex')
const stem = process.env.SOURCE_NAME ?? 'sorgenti'
if (!/^[a-z0-9-]{1,48}$/.test(stem)) throw Error('Nome sorgenti non valido')
function archive(root, paths) {
  const entries = Object.create(null)
  for (const path of paths.sort()) {
    if (!/^(?:(?:src(?:\/(?:ui|fonts|design-system(?:\/components\/brand)?))?|public|assets)\/)?[a-zA-Z0-9][\w.-]*$/.test(path) ||
        Object.hasOwn(entries,path) || !lstatSync(root+path).isFile()) throw Error('File inatteso')
    entries[path] = read(root+path)
  }
  return zipSync(entries, {mtime:new Date(2000,0,1),level:9})
}
const source = archive('',JSON.parse(read('files.json','utf8')))
const name = stem+'-'+hash(source)+'.zip'
await build({base:'./',envDir:false,build:{modulePreload:false}})
write('dist/'+name,source)
for (const path of ['LICENSE','NOTICE.txt']) write('dist/'+path,read(path))
const { packages } = JSON.parse(read('package-lock.json','utf8'))
const notices = []
for (const [dir, pkg] of Object.entries(packages)) {
  if (!dir || pkg.dev) continue
  const file = readdirSync(dir).find(f=>/^licen[cs]e(\.txt|\.md)?$/i.test(f))
  if (!file) throw Error('Licenza mancante per '+dir)
  notices.push(dir.slice('node_modules/'.length)+' '+pkg.version+' · '+pkg.license+'\n'+read(dir+'/'+file,'utf8').trim())
}
write('dist/THIRD-PARTY.txt',notices.join('\n\n')+'\n')
const html = read('dist/index.html','utf8')
if (html.split('SOURCE_ARCHIVE').length !== 2) throw Error('Controllare collegamento ai sorgenti')
write('dist/index.html',html.replace('SOURCE_ARCHIVE',name))
await import('./offline.mjs')
const paths = readdirSync('dist').filter(p=>p!=='assets')
paths.push(...readdirSync('dist/assets').map(p=>'assets/'+p))
const bundle = archive('dist/',paths)
write('bubbler-wine.zip',bundle)
write('SHA256SUMS',hash(bundle)+'  bubbler-wine.zip\n')
