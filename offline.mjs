import {createHash} from 'node:crypto'
import {readFileSync, readdirSync, writeFileSync} from 'node:fs'

const files = ['index.html','favicon.svg', 'manifest.webmanifest','apple-touch-icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png', ...readdirSync('dist/assets').sort().map(f=>'assets/'+f)]
const template = readFileSync('worker.js', 'utf8')
const hash = createHash('sha256').update(template)
for (const path of files) hash.update(path).update(readFileSync('dist/'+path))
const digests = files.map(file=>createHash('sha256').update(readFileSync('dist/'+file)).digest('hex'))
const prefix = 'const digests = '+JSON.stringify(digests)+';\n'+ 'const version = "'+hash.digest('hex')+'", files = '+JSON.stringify(files)+';\n'
writeFileSync('dist/sw.js', prefix + template)
