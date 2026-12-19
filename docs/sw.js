const digests = ["c8906c0563b1853c5c0f6dc613d300ceb3dfa63e1e1855e0518c2703fa2431b4","616e2c68e81e0f9c79c078214c6ac793acb5ae3282a2d7244533a7b4d383a2aa","b0d7680cd46a7a56d7748601e7b2029b755ca0840b74a16a3fdacda5d8654867","c1095f6310ccdf6812e5f7825b1185b14aacfee6275f62f461ae5f47b231f014","8ca481b89e4855bf1287e63c11fc7bbe0414418e27183382df5b914472286ba6","8ca481b89e4855bf1287e63c11fc7bbe0414418e27183382df5b914472286ba6","6beaae35b89c1a52473e578a5cdfd70cb106792aa895429ffbc834ba2f56b89d","c91d1bb6adcb8ab7ed8b8d8a1956343d86890e731e7ed90b25bee15a0a35afcf"];
const version = "502a025647b5006b487e7abd90fa92057e823bec2a787acca8cc4eefba38f17c", files = ["index.html","manifest.webmanifest","apple-touch-icon-180.png","icon-192.png","icon-512.png","icon-maskable-512.png","assets/index-BzJ8LGJF.js","assets/index-CV8rJGJt.css"];
// The build supplies version, digests and files.
const scope = self.registration.scope
const cacheName = 'bubbler:' + scope + version
const urls = files.map(file => new URL(file, scope).href)
async function verified() {
  const cache = await caches.open(cacheName)
  for (const [i,url] of urls.entries()) {
    const response = await cache.match(url)
    if (!response?.ok) return false
    const bytes = await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
    if (Array.from(new Uint8Array(bytes), x=>x.toString(16).padStart(2,'0')).join('') !== digests[i]) return false
  }
  return true
}
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache = await caches.open(cacheName)
    await cache.addAll(urls.map(url => new Request(url, {cache:'reload', redirect:'error'})))
    if (!await verified()) throw Error('Incomplete build')
  })())
})
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = request.url === scope ? urls[0] : request.url
  if (urls.includes(url)) event.respondWith(caches.open(cacheName).then(async cache =>
    (await cache.match(url)) ?? fetch(request)))
})

async function tabs() {
  const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true})
  return windows.filter(w=>w.url.startsWith(scope))
}
function prepare(tab,id) {
  return new Promise(resolve=>{
    const channel = new MessageChannel()
    const timer = setTimeout(()=>resolve(false),3000)
    channel.port1.onmessage = e=>{
      clearTimeout(timer)
      resolve(e.data===true)
    }
    tab.postMessage({prepare:id},[channel.port2])
  })
}
let applying = false
async function apply() {
  if (applying) return false
  applying = true
  const id = crypto.randomUUID()
  let group = [], activated = false
  try {
    if (!await verified()) return false
    group = await tabs()
    const votes = await Promise.all(group.map(tab=>prepare(tab,id)))
    if (!votes.every(Boolean) || (await tabs()).some(t=>!group.some(g=>g.id===t.id))) return false
    await self.skipWaiting()
    activated = true
    return true
  } finally {
    if (!activated) {
      for (const tab of group) tab.postMessage({release:id})
      applying = false
    }
  }
}
self.addEventListener('message', event => {
  if (event.data !== 'check' && event.data !== 'apply') return
  event.waitUntil((event.data==='check'?verified():apply()).catch(()=>false)
    .then(ok=>event.ports[0].postMessage(ok)))
})

// Recompute on demand, even if the worker has been stopped since activation.
// Skip cleanup while another build may own a pending cache.
self.addEventListener('message', event => {
  if (event.data!=='archive-ready') return
  event.waitUntil((async()=>{
    if (!await verified() || self.registration.installing || self.registration.waiting) return
    const prefix = 'bubbler:' + scope
    for (const name of await caches.keys()) {
      if (name===cacheName || !name.startsWith(prefix) || !/^[a-f0-9]{64}$/.test(name.slice(prefix.length))) continue
      if (self.registration.installing || self.registration.waiting) return
      await caches.delete(name)
    }
  })())
})
