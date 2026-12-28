import { HOUR, type Hour } from './ranking.ts'

export type Place = { name: string; region: string; lat: number; lon: number; zone: string }
type Row = Record<string, unknown>
const record = (obj: unknown): obj is Row => typeof obj === 'object' && obj !== null
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

async function get(url: string, params: Record<string, string>, signal: AbortSignal) {
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, 12000)
  try {
    const response = await fetch(url + '?' + new URLSearchParams(params), { signal: controller.signal })
    if (!response.ok) throw new Error('HTTP ' + response.status)
    return (await response.json()) as unknown
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}

export async function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const data = await get(
    'https://geocoding-api.open-meteo.com/v1/search',
    { name: query.trim(), language: 'ru', count: '8' },
    signal,
  )
  if (!record(data)) throw new Error('Invalid search data')
  if (data.results === undefined) return []
  if (!Array.isArray(data.results)) throw new Error('Invalid search results')
  return data.results.flatMap((p) => {
    if (
      !record(p) ||
      !finite(p.latitude) ||
      !finite(p.longitude) ||
      typeof p.timezone !== 'string' ||
      typeof p.name !== 'string'
    )
      return []
    try {
      new Intl.DateTimeFormat('ru', { timeZone: p.timezone })
    } catch {
      return []
    }
    const region = [p.admin1, p.country].filter((x) => typeof x === 'string' && x !== p.name).join(', ')
    return [{ name: p.name, lat: p.latitude, lon: p.longitude, zone: p.timezone, region }]
  })
}

const variables = [
  'apparent_temperature',
  'precipitation_probability',
  'wind_speed_10m',
  'weather_code',
  'is_day',
]

export function parseForecast(data: unknown): Hour[] {
  if (!record(data) || !record(data.hourly)) throw new Error('No hourly data')
  const h = data.hourly
  const columns = ['time', ...variables].map((name) => {
    const column = h[name]
    if (!Array.isArray(column)) throw new Error('Missing ' + name)
    return column as unknown[]
  })
  const [times, temps, probabilities, winds, codes, days] = columns
  const hours: Hour[] = []
  for (let i = 0; i < times.length - 1; i++) {
    // Open-Meteo precipitation probability describes the preceding hour.
    const t = times[i],
      feels = temps[i],
      rain = probabilities[i + 1]
    const wind = winds[i],
      code = codes[i],
      light = days[i]
    if (
      !finite(t) ||
      times[i + 1] !== t + HOUR / 1000 ||
      !finite(feels) ||
      !finite(rain) ||
      rain < 0 ||
      rain > 100 ||
      !finite(wind) ||
      wind < 0 ||
      !finite(code) ||
      (light !== 0 && light !== 1)
    )
      continue
    hours.push({ start: t * 1000, feels, rain, wind, code, daylight: light === 1 })
  }
  if (!hours.length) throw new Error('No usable forecast')
  return hours
}

export async function forecast(place: Place, signal: AbortSignal) {
  // UTC hours and a buffer on both sides cover the local dates even at UTC+14.
  return parseForecast(
    await get(
      'https://api.open-meteo.com/v1/forecast',
      {
        latitude: String(place.lat),
        longitude: String(place.lon),
        hourly: variables.join(','),
        forecast_days: '6',
        past_days: '1',
        wind_speed_unit: 'ms',
        timeformat: 'unixtime',
        timezone: 'GMT',
      },
      signal,
    ),
  )
}
