import { HOUR, type Hour } from './ranking.ts'
import type { Place } from './weather.ts'

export const examples: Place[] = [
  { name: 'Алматы', region: 'Казахстан', lat: 43.25, lon: 76.95, zone: 'Asia/Almaty' },
  { name: 'Казань', region: 'Татарстан, Россия', lat: 55.79, lon: 49.12, zone: 'Europe/Moscow' },
  { name: 'Москва', region: 'Россия', lat: 55.75, lon: 37.62, zone: 'Europe/Moscow' },
]

export function demo(place: Place) {
  const city = examples.indexOf(place)
  const midnight = Date.UTC(2026, 5, 12, city === 0 ? -5 : -3)
  const now = midnight + 5 * HOUR + 40 * 60000
  const hours: Hour[] = Array.from({ length: 73 }, (_, i) => {
    const hour = i % 24
    const pattern = (Math.floor(i / 24) + city) % 3
    const slot = Math.min(16, Math.max(0, hour - 6))
    const feels = [9, 12, 14, 17, 19, 22, 24, 25, 26, 25, 23, 21, 19, 17, 15, 13, 12][slot] - pattern * 2
    const rain = [
      [15, 10, 6, 8, 10, 15, 25, 45, 65, 70, 55, 30, 15, 10, 12, 15, 15],
      [75, 85, 70, 60, 30, 25, 20, 15, 10, 5, 5, 5, 5, 5, 8, 15, 20],
      [15, 10, 5, 5, 5, 15, 35, 50, 65, 70, 80, 90, 60, 40, 35, 30, 20],
    ][pattern][slot]
    const wind = [2, 2, 1.5, 2, 2, 3, 4, 4, 5, 6, 5, 4, 3, 2, 2, 3, 3][slot] + pattern
    const code = rain >= 55 ? 61 : rain >= 30 ? 3 : rain >= 12 ? 2 : 0
    return { start: midnight + i * HOUR, feels, rain, wind, code, daylight: hour >= 6 && hour < 21 }
  })
  return { now, hours }
}
