const digests = ["34857a90f75094f88c8b5f9db259fea88e111c1719fb9c58c366dac82c3adb3b","ab6db1ccc22ac9a2b05eda6420aa70778393a9ca4c3c76cc671eb756355decfc","616e2c68e81e0f9c79c078214c6ac793acb5ae3282a2d7244533a7b4d383a2aa","5cbdf909a6779fa531f057ecb291a365768dc1b537a821848480490c8e81543d","84a47fcf394146dcd7fe84fe8e3322d814d75780af3930d84ca5ec22308d025d","8d91284988f304dcd3f31f972c16636dcd10067fe312479eea800dd059ca9f5c","0489c44d54a07af4c2e3155f3219c6725541a0c422ea843dfd595f63b69b81f7","a756882d8a7802ebd4663b4544a62ebedafc7227c1c159ab95eea61393af3f8e","7ced53420784c93cecccb7c27237594f0e41e5a7990581565f0aef8eda9e9d2f","6e618344335cc436ffd25deba4f4cb5a60ca6c3a4832e67f236ca43922f74eea","cecb8f0bc58b996a828bc0a23e2814e4acec33f0f531adf565c0248e242061e1","3b646991d30055a93a4ecc499713d4347953a74a947ecab435ab72070cbdab0e","0717336fb31fcdcde4b8deb3675bb4a0f7f6d484864afcd6751ac29975962203","8960851d691c054ed38e259bdcf1a6190d157b4203ed5bb32c632a863fb8ec2f","42e7b0c143c19df9d99fd896e76b48f846edf0902d200bc29796b34d12c33aa7","14e16cf93c2d5faf203d4dacb8eaa98eced261453cfa50e27978ed401ce6fc75","204fcb0c1a5e88747e602bcd14873fe1f120ba13c5f042f090b2d5067bf36c88"];
const version = "fb5bb12f18c23a7c6fc2c91837296e2db40fededdb3b3cbb8c63a924891e4a2a", files = ["index.html","favicon.svg","manifest.webmanifest","apple-touch-icon-180.png","icon-192.png","icon-512.png","icon-maskable-512.png","assets/bricolage-grotesque-latin-standard-normal-C5Lc8Qmc.woff2","assets/ibm-plex-mono-latin-400-normal-B6RhGwqP.woff2","assets/ibm-plex-mono-latin-500-normal-DCk7SIos.woff2","assets/ibm-plex-mono-latin-600-normal-BIgdCK9e.woff2","assets/ibm-plex-sans-latin-400-normal-CDDApCn2.woff2","assets/ibm-plex-sans-latin-500-normal-6ng42L7E.woff2","assets/ibm-plex-sans-latin-600-normal-CuJfVYMP.woff2","assets/ibm-plex-sans-latin-700-normal-Bxkt5Cjx.woff2","assets/index-BS4fS-9K.js","assets/index-CYZrd6ER.css"];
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
