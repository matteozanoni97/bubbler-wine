import {strToU8,zipSync} from 'fflate'
import type {Batch} from './archive'
import {actionLabels,methods,methodOf} from './labels'
import {compareTime} from './time'

type Cell = string | number | null | undefined
const yes = (b:boolean)=>b?'Sì':'No'

function measurements(b:Batch):Cell[][] {
  const unit = b.sugar_unit==='brix'?'°Bx':'°Babo'
  return [
    ['Lotto','Vendemmia','Data misura','Zuccheri ('+unit+')','Metodo','Massa (°C)','Cappello (°C)',
      'Ambiente (°C)','Dopo omogeneizzazione','pH','YAN/APA (mg N/L)','SO₂ libera (mg/L)',
      'Residui (g/L)','Acidità volatile (g/L)','Alcol (% vol)','Note sensoriali',
      'Zuccheri iniziali ('+unit+')','Brix iniziali (°Bx)','Densità iniziale (SG)'],
    ...[...b.measurements].sort((a,b)=>compareTime(a.measured_at,b.measured_at)).map(r=>[
      b.lot_code,b.vintage,r.measured_at,r.sugar_value,methods[methodOf(r)],r.temperature_mass,
      r.temperature_cap,r.temperature_ambient,yes(r.measured_after_homogenization),r.ph,r.yan_apa,
      r.free_so2,r.residual_sugar,r.volatile_acidity,r.alcohol_abv,r.sensory_notes,
      b.initial_sugar,b.initial_brix,b.initial_specific_gravity])
  ]
}

function csvCell(value:Cell) {
  if (typeof value!=='string') return String(value??'')
  // Quoting handles delimiters. Guard formulas separately, including invisible prefixes.
  const guard = /^[\p{Z}\p{C}]*[=+@\-＝＋＠－\t\r\n]/u.test(value) ? "'" : ''
  return '"'+guard+value.replaceAll('"','""')+'"'
}

const sheetNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageNS = 'http://schemas.openxmlformats.org/package/2006'
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml'

// Only static sheet names and paths enter markup. User strings are always inline text.
function cell(value:Cell) {
  if (value==null) return '<c/>'
  if (typeof value==='number') return '<c><v>'+value+'</v></c>'
  const text = value.replace(/_(?=x[\da-f]{4}_)/gi,'_x005F_')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,c=>'_x'+c.charCodeAt(0).toString(16).padStart(4,'0')+'_')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\r','&#13;')
  return '<c t="inlineStr"><is><t xml:space="preserve">'+text+'</t></is></c>'
}

function workbook(sheets:Record<string,Cell[][]>) {
  const files:Record<string,Uint8Array> = {}
  let types = '', refs = '', links = ''
  Object.entries(sheets).forEach(([name,rows],i)=>{
    const id = i+1
    const path = 'worksheets/sheet'+id+'.xml'
    types += `<Override PartName="/xl/${path}" ContentType="${mime}.worksheet+xml"/>`
    refs += `<sheet name="${name}" sheetId="${id}" r:id="rId${id}"/>`
    links += `<Relationship Id="rId${id}" Type="${relNS}/worksheet" Target="${path}"/>`
    const cols = rows[0].map((_,j)=>`<col min="${j+1}" max="${j+1}" width="${j===2||j===15?38:24}" customWidth="1"/>`).join('')
    const data = rows.map(row=>'<row>'+row.map(cell).join('')+'</row>').join('')
    files['xl/'+path] = strToU8(`<worksheet xmlns="${sheetNS}"><cols>${cols}</cols><sheetData>${data}</sheetData></worksheet>`)
  })
  files['[Content_Types].xml'] = strToU8(`<Types xmlns="${packageNS}/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Override PartName="/xl/workbook.xml" ContentType="${mime}.sheet.main+xml"/>${types}</Types>`)
  files['_rels/.rels'] = strToU8(`<Relationships xmlns="${packageNS}/relationships"><Relationship Id="rId1" Type="${relNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`)
  files['xl/workbook.xml'] = strToU8(`<workbook xmlns="${sheetNS}" xmlns:r="${relNS}"><sheets>${refs}</sheets></workbook>`)
  files['xl/_rels/workbook.xml.rels'] = strToU8(`<Relationships xmlns="${packageNS}/relationships">${links}</Relationships>`)
  return new Blob([new Uint8Array(zipSync(files,{level:1}))],{type:mime+'.sheet'})
}

export function lotFile(b:Batch,format:'csv'|'xlsx') {
  const rows = measurements(b)
  if (format==='csv') return new Blob(['\ufeff',rows.map(row=>row.map(csvCell).join(',')+'\r\n').join('')],
    {type:'text/csv;charset=utf-8'})
  return workbook({
    Misure:rows,
    Interventi:[['Data intervento','Tipo','Descrizione','Quantità','Autore'],
      ...[...b.interventions].sort((a,b)=>compareTime(a.occurred_at,b.occurred_at)).map(i=>
        [i.occurred_at,actionLabels[i.intervention_type],i.description,i.quantity,i.author])],
    Lotto:[['Campo','Valore'],['Codice',b.lot_code],['Vendemmia',b.vintage],['Chiuso',yes(b.closed)],
      ['Cantina',b.winery_name],['Vino',b.wine_name],['Vitigno',b.grape_variety],['Vasca',b.tank_code],
      ['Volume (hL)',b.volume_hl],['Cappello',yes(b.has_cap)],['Macerazione',yes(b.has_maceration)],
      ['Gestione cappello',b.cap_management],['Dettagli avvio',b.start_details],
      [rows[0][16],b.initial_sugar],[rows[0][17],b.initial_brix],[rows[0][18],b.initial_specific_gravity],
      ['pH iniziale',b.initial_ph],['YAN/APA iniziale (mg N/L)',b.initial_yan_apa],
      ['SO₂ libera iniziale (mg/L)',b.initial_free_so2],['SO₂ totale iniziale (mg/L)',b.initial_total_so2],
      ['Acidità iniziale (g/L)',b.initial_acidity],['Note mosto',b.must_notes]]
  })
}
