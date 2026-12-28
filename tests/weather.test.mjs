import test from 'node:test'
import assert from 'node:assert/strict'
import { parseForecast } from '../src/weather.ts'

const hourly = {
  time: [0, 3600, 7200],
  apparent_temperature: [14, 12, 10],
  precipitation_probability: [100, 0, 20],
  wind_speed_10m: [2, 3, 4],
  weather_code: [0, 1, 2],
  is_day: [0, 1, 1],
}

test('осадки привязаны к концу часа, температура и ветер — к началу', () => {
  assert.deepEqual(parseForecast({ hourly }), [
    { start: 0, feels: 14, rain: 0, wind: 2, code: 0, daylight: false },
    { start: 3600000, feels: 12, rain: 20, wind: 3, code: 1, daylight: true },
  ])
})

test('пропуск данных не заменяется хорошей погодой', () => {
  const rows = parseForecast({ hourly: { ...hourly, precipitation_probability: [50, null, 10] } })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].start, 3600000)
  assert.throws(() => parseForecast({ hourly: { ...hourly, wind_speed_10m: [null, null] } }))
  assert.throws(() => parseForecast({ error: true }))
})
