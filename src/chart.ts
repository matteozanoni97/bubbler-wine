import { compareTime } from './time'
import type {Batch} from './archive'

export function chart(batch:Batch) {
  const rows = [...batch.measurements].sort((a,b)=>compareTime(a.measured_at,b.measured_at))
  if (!rows.length) return ''
  const times = rows.map(r=>compareTime(r.measured_at,rows[0].measured_at))
  const first = times[0], last = times[times.length-1]
  const date = (t:number)=>new Date(Date.parse(rows[0].measured_at)+t/1000).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})
  const x = (t:number)=>first===last ? 185 : 48+274*(t-first)/(last-first)
  function plot(field:'sugar_value'|'temperature_mass'|'temperature_cap',label:string) {
    const values = rows.map(r=>r[field]).filter(v=>v!=null)
    if (!values.length) return ''
    const min = values.reduce((a,b)=>Math.min(a,b))
    const max = values.reduce((a,b)=>Math.max(a,b))
    let low = Math.floor(min)
    let high = Math.ceil(max)
    if (low===high) {low--; high++}
    const y = (v:number)=>106-94*(v-low)/(high-low)
    const ticks = [high,(high+low)/2,low].map(n=>
      `<path d="M44 ${y(n)}H326"/><text x="39" y="${y(n)+4}" text-anchor="end">${n}</text>`).join('')
    const points:string[] = [], lines:string[] = []
    let move = true
    rows.forEach((row,i)=>{
      const value = row[field]
      if (value==null) { move = true; return }
      const cx = x(times[i]), cy = y(value)
      lines.push((move?'M':'L')+cx+' '+cy)
      move = false
      points.push(`<circle cx="${cx}" cy="${cy}" r="3"><title>${date(times[i])} · ${value}</title></circle>`)
    })
    const summary = `${label}. ${values.length} valori. Minimo ${min}, massimo ${max}. Valori e date nel diario.`
    return `<figure><figcaption>${label}</figcaption>
      <svg viewBox="0 0 336 138" role="img" aria-label="${summary}">
        <g class="axis">${ticks}</g><path class="series" d="${lines.join('')}"/>${points.join('')}
        ${first===last ? `<text x="185" text-anchor="middle" y="130">${date(first)}</text>` :
          `<text x="44" y="130">${date(first)}</text><text x="326" text-anchor="end" y="130">${date(last)}</text>`}
      </svg></figure>`
  }
  return `<details><summary>Andamento nel tempo</summary>
    ${plot('sugar_value',batch.sugar_unit==='babo'?'Zuccheri (°Babo)':'Zuccheri (°Bx)')}
    ${plot('temperature_mass','Massa (°C)')}${plot('temperature_cap','Cappello (°C)')}
    <a href="#events">Leggi i valori nel diario</a></details>`
}
