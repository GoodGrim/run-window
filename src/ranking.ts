export type Hour = {
  start: number // Unix time in milliseconds
  feels: number
  rain: number
  wind: number
  code: number
  daylight: boolean
}

export type Run = {
  start: number
  end: number
  feels: number
  rain: number
  wind: number
  code: number
  daylight: boolean
  penalties: { temperature: number; rain: number; wind: number; darkness: number }
  score: number
}

export const HOUR = 3_600_000

export function clock(zone: string) {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const time = new Intl.DateTimeFormat('ru-RU', {
    timeZone: zone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  })
  const offset = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset' })
  return {
    day: (ms: number) => {
      const parts = Object.fromEntries(date.formatToParts(ms).map((p) => [p.type, p.value]))
      return [parts.year, parts.month, parts.day].join('-')
    },
    time: (ms: number) => time.format(ms),
    offset: (ms: number) =>
      offset
        .formatToParts(ms)
        .find((p) => p.type === 'timeZoneName')!
        .value.replace('GMT', 'UTC')
        .replace(/:00$/, ''),
  }
}

// Calendar math uses a synthetic UTC date so an offset change cannot skip a local day.
export function addDays(key: string, count: number) {
  const date = new Date(key + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

export function dayLabel(key: string) {
  return new Date(key + 'T12:00:00Z').toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
    timeZone: 'UTC',
  })
}

function evaluate(block: Hour[], minutes: number): Run {
  const start = block[0].start
  const feels = block
    .map((h) => Math.round(h.feels))
    .reduce((a, b) => (Math.abs(a - 14) >= Math.abs(b - 14) ? a : b))
  const rain = Math.max(...block.map((h) => h.rain))
  const wind = Math.max(...block.map((h) => h.wind))
  const daylight = block.every((h) => h.daylight)
  const penalties = {
    temperature: Math.abs(feels - 14) * 3,
    rain: Math.round(rain / 2),
    wind: Math.round(wind * 2),
    darkness: daylight ? 0 : 12,
  }
  const score = Math.max(0, 100 - Object.values(penalties).reduce((a, b) => a + b))
  return {
    start,
    end: start + minutes * 60_000,
    feels,
    rain,
    wind,
    daylight,
    code: Math.max(...block.map((h) => h.code)),
    penalties,
    score,
  }
}

export function schedule(hours: Hour[], zone: string, day: string, now: number, minutes: number) {
  const local = clock(zone)
  const runs: Run[] = []
  const skipped = { missing: 0, severe: 0 }
  const length = Math.ceil(minutes / 60)
  for (const [index, hour] of hours.entries()) {
    if (hour.start < now || local.day(hour.start) !== day) continue
    const localTime = local.time(hour.start)
    if (localTime < '06:00' || localTime >= '22:00') continue
    const block = hours.slice(index, index + length)
    if (block.length < length || block.some((h, i) => h.start !== hour.start + i * HOUR)) {
      skipped.missing++
      continue
    }
    if (block.some((h) => h.code >= 95 || [56, 57, 66, 67].includes(h.code))) {
      skipped.severe++
      continue
    }
    runs.push(evaluate(block, minutes))
  }
  const ranked = [...runs].sort((a, b) => b.score - a.score || a.start - b.start)
  return { runs, ranked, skipped }
}

export function quality(score: number) {
  if (score >= 80) return 'Отлично'
  if (score >= 60) return 'Хорошо'
  if (score >= 40) return 'Средне'
  return 'Неудобно'
}

export function explain(run: Run) {
  const temp =
    run.feels < 6 ? 'Холодно' : run.feels <= 17 ? 'Прохладно' : run.feels <= 24 ? 'Тепло' : 'Жарко'
  const rain =
    run.rain < 20 ? 'осадки маловероятны' : run.rain < 60 ? 'возможны осадки' : 'вероятны осадки'
  const wind =
    run.wind < 1
      ? 'почти штиль'
      : run.wind < 4
        ? 'слабый ветер'
        : run.wind < 8
          ? 'умеренный ветер'
          : 'сильный ветер'
  return [temp, wind, rain].join(', ') + '.' + (run.daylight ? '' : ' Будет темно.')
}
