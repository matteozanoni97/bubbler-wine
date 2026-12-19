const key = 'bubbler-resume:'+location.pathname
export function resume() {
  try {
    const value = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    if (value) return JSON.parse(value) as {demo:boolean,current?:number}
  } catch {}
}

function request(worker:ServiceWorker,command:string):Promise<boolean> {
  return new Promise<boolean>(resolve=>{
    const channel = new MessageChannel()
    const timer = setTimeout(()=>resolve(false),7000)
    channel.port1.onmessage = ({data})=>{
      clearTimeout(timer)
      resolve(data===true)
    }
    worker.postMessage(command,[channel.port2])
  }).catch(()=>false)
}

export async function updates(state:()=>{blocked:boolean,demo:boolean,current?:number}) {
  const panel = document.getElementById('update')!
  const label = document.getElementById('offline')!
  const reason = document.getElementById('reason')!
  const button = document.querySelector<HTMLButtonElement>('#now')!
  const main = document.querySelector('main')!
  const sw = navigator.serviceWorker
  let lock = '', deferred = false
  function release(id:string) {
    if (lock!==id) return
    lock = ''
    main.inert = false
    panel.inert = false
    resume()
  }
  try {
    const registration = await sw.register('./sw.js',{updateViaCache:'none'})
    sw.addEventListener('message',e=>{
      const id = e.data?.prepare
      if (e.data?.release) release(e.data.release)
      if (!id || e.source!==registration.waiting) return
      const {blocked,demo,current} = state()
      let ok = !blocked && !lock
      if (ok) {
        try { sessionStorage.setItem(key,JSON.stringify({demo,current})) }
        catch { ok = false }
      }
      if (ok) {
        lock = id
        main.inert = panel.inert = true
        setTimeout(()=>release(id),10000)
      }
      e.ports[0].postMessage(ok)
    })
    sw.addEventListener('controllerchange',()=>{
      panel.hidden = true
      if (lock) location.reload()
    })
    async function offer() {
      const worker = registration.waiting
      if (!worker || !registration.active || deferred) return
      const ready = await request(worker,'check')
      if (worker===registration.waiting && !deferred) panel.hidden = !ready
    }
    function watch() {
      const worker = registration.installing
      worker?.addEventListener('statechange',()=>{
        if (worker.state==='installed') void offer()
      })
    }
    registration.onupdatefound = watch
    watch()
    void offer()
    document.getElementById('later')!.onclick = ()=>{ deferred = panel.hidden = true }
    button.onclick = async()=>{
      const worker = registration.waiting
      if (!worker) { panel.hidden = true; return }
      button.disabled = true
      reason.textContent = 'Verifica delle schede aperte…'
      if (!await request(worker,'apply')) {
        reason.textContent = 'Salva o annulla le modifiche e termina le importazioni in tutte le schede. Se il problema continua, controlla lo spazio e riapri le schede.'
        void offer()
      }
      button.disabled = false
    }
    const check = ()=>{ if (navigator.onLine) void registration.update().catch(()=>{}) }
    window.addEventListener('online',check)
    if (registration.active && !registration.installing) check()
    await sw.ready
    const ready = await request(registration.active!,'check')
    label.textContent = ready ? 'Pronta offline' : 'Copia offline incompleta'
    label.classList.toggle('ready',ready)
  } catch { label.textContent = 'Uso offline non disponibile' }
}
