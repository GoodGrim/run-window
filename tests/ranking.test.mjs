import test from 'node:test'
import assert from 'node:assert/strict'
import { HOUR, schedule, clock, addDays } from '../src/ranking.ts'
import { demo, examples } from '../src/demo.ts'

const day = '2026-06-12'
const now = Date.parse(day + 'T00:00Z')
const hour = (n, changes = {}) => ({
  start: now + n * HOUR,
  feels: 14,
  wind: 0,
  rain: 0,
  daylight: true,
  code: 0,
  ...changes,
})
const plan = (hours, minutes = 60) => schedule(hours, 'UTC', day, now, minutes)

test('идеальные часы получают 100 баллов, при равенстве выигрывает ранний старт', () => {
  const { ranked } = plan([hour(7, { wind: 4 }), hour(8), hour(9)])
  assert.deepEqual(
    ranked.map((r) => r.score),
    [100, 100, 92],
  )
  assert.equal(ranked[0].start, hour(8).start)
})

test('90 минут охватывают два часа, каждый штраф берётся по худшему часу', () => {
  const { runs } = plan([hour(7, { feels: 20, wind: 3 }), hour(8, { rain: 51, daylight: false })], 90)
  assert.equal(runs.length, 1)
  assert.deepEqual(runs[0].penalties, { temperature: 18, wind: 6, rain: 26, darkness: 12 })
  assert.equal(runs[0].score, 38)
  assert.equal(runs[0].end, now + 8.5 * HOUR)
})

test('30 минут не требуют следующего часа, баллы не уходят в минус', () => {
  const { runs } = plan([hour(16, { feels: -20, rain: 100 })], 30)
  assert.equal(runs[0].score, 0)
  assert.equal(runs[0].end, now + 16.5 * HOUR)
})

test('пропуск часа, гроза и ледяной дождь исключают окно целиком', () => {
  for (const code of [95, 96, 99, 56, 57, 66, 67]) {
    const { runs, skipped } = plan([hour(7), hour(9), hour(10, { code })], 120)
    assert.equal(runs.length, 0)
    assert.deepEqual(skipped, { missing: 2, severe: 1 })
  }
})

test('учитываем местную дату, текущий момент и диапазон стартов', () => {
  const hours = [hour(-9), hour(-8), hour(-7), hour(7), hour(8), hour(17)]
  const { runs } = schedule(hours, 'Pacific/Kiritimati', day, hour(-8).start + 1, 60)
  assert.deepEqual(
    runs.map((r) => r.start),
    [hour(-7).start, hour(7).start],
  )
})

test('дробный часовой пояс сохраняет минуты старта и финиша', () => {
  const local = clock('Asia/Kathmandu')
  const { runs } = schedule([hour(0), hour(1)], 'Asia/Kathmandu', day, now, 30)
  assert.equal(runs.length, 1)
  assert.equal(local.time(runs[0].start), '06:45')
  assert.equal(local.time(runs[0].end), '07:15')
})

test('при переходе на летнее время смещение меняется, календарный день сохраняется', () => {
  const berlin = clock('Europe/Berlin')
  const start = Date.parse('2026-03-29T00:30:00Z')
  assert.equal(berlin.time(start), '01:30')
  assert.equal(berlin.time(start + HOUR), '03:30')
  assert.equal(berlin.day(start), berlin.day(start + HOUR))
  assert.equal(addDays(berlin.day(start), 1), '2026-03-30')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
})

test('во всех демогородах доступны три полных дня и все длительности', () => {
  for (const place of examples) {
    const data = demo(place)
    const local = clock(place.zone)
    assert.equal(local.time(data.now), '05:40')
    for (const date of [0, 1, 2]) {
      for (const minutes of [30, 60, 90, 120]) {
        const result = schedule(data.hours, place.zone, addDays(day, date), data.now, minutes)
        assert.equal(result.runs.length, 16)
        assert.ok(result.ranked[0].score > 0)
      }
    }
  }
})
