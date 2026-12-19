// Match datetime.fromisoformat, including truncation after six decimal places.
function parts(value:string) {
  const zone = value.endsWith('Z') ? '+00:00' : value.slice(-6)
  const [stamp, fraction = ''] = value.slice(0,value.endsWith('Z') ? -1 : -6).split('.')
  return {stamp,
    micros:fraction.slice(0,6).padEnd(6,'0'), zone:zone==='-00:00'?'+00:00':zone}
}

export function pythonDate(value:string) {
  const {stamp,micros,zone} = parts(value)
  return stamp + (Number(micros) ? '.'+micros : '') + zone
}

export function instant(value:string) {
  const {stamp,micros,zone} = parts(value)
  return BigInt(Date.parse(stamp+zone))*1000n + BigInt(micros)
}

export const compareTime = (a:string,b:string) => Number(instant(a)-instant(b))
