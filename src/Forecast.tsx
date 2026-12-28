import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  CircleHelp,
  Cloud,
  CloudRain,
  CloudSun,
  CloudFog,
  Droplet,
  Moon,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
  Trophy,
} from 'lucide-react'
import { clock, explain, quality, schedule, type Hour, type Run } from './ranking.ts'
import { Scoring } from './Dialogs.tsx'

function Conditions({ run }: { run: Run }) {
  const { code } = run
  if ((code >= 71 && code <= 77) || code >= 85) return <Snowflake className="blue" />
  if (code >= 51) return <CloudRain className="blue" />
  if (code >= 45) return <CloudFog className="gray" />
  if (code === 3) return <Cloud className="gray" />
  if (!run.daylight) return <Moon className="gray" />
  if (code > 0) return <CloudSun className="yellow" />
  return <Sun className="yellow" />
}

function Score({ run }: { run: Run }) {
  return (
    <div className={run.score < 60 ? 'score poor' : 'score'} aria-label={run.score + ' из 100'}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="29" stroke="#27392f20" />
        <circle
          cx="32"
          cy="32"
          r="29"
          stroke="currentColor"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={run.score + ' 100'}
        />
      </svg>
      <b>{run.score}</b>
      <small>из 100</small>
    </div>
  )
}

function Summary({
  run,
  best,
  time,
  reset,
}: {
  run: Run
  best: Run
  time: (ms: number) => string
  reset: () => void
}) {
  return (
    <section className="hero" aria-live="polite">
      <div className="eyebrow">
        {best === run ? (
          <>
            <Trophy size={17} /> {best.score < 60 ? 'Лучшее из доступных' : 'Лучшее окно'}
          </>
        ) : (
          <button onClick={reset}>
            К лучшему окну <ArrowUpRight size={17} />
          </button>
        )}
      </div>
      <div className="start">
        <h2>
          {time(run.start)}
          <span>–</span>
          {time(run.end)}
        </h2>
        <Score run={run} />
      </div>
      <p>
        <strong>{quality(run.score)}.</strong> {explain(run)}
      </p>
      <div className="metrics">
        <div>
          <Thermometer />
          <b>
            {run.feels > 0 && '+'}
            {run.feels}°
          </b>
          <small>Ощущается</small>
        </div>
        <div>
          <Droplet />
          <b>{run.rain}%</b>
          <small>Осадки</small>
        </div>
        <div>
          <Wind />
          <b>{run.wind.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} м/с</b>
          <small>Ветер</small>
        </div>
      </div>
    </section>
  )
}

export function Forecast({
  hours,
  zone,
  now,
  day,
  minutes,
  nextDay,
}: {
  hours: Hour[]
  zone: string
  now: number
  day: string
  minutes: number
  nextDay?: () => void
}) {
  const { runs, ranked, skipped } = schedule(hours, zone, day, now, minutes)
  const [selection, select] = useState<number>()
  const [info, setInfo] = useState(false)
  const best = ranked[0]
  const chosen = runs.find((run) => run.start === selection) ?? best
  const { time } = clock(zone)
  const chart = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const track = chart.current
    const bar = track?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!track || !bar) return
    if (
      bar.offsetLeft < track.scrollLeft ||
      bar.offsetLeft + bar.offsetWidth > track.scrollLeft + track.clientWidth
    ) {
      track.scrollLeft = bar.offsetLeft - (track.clientWidth - bar.offsetWidth) / 2
    }
  }, [chosen?.start])
  if (!best)
    return (
      <section className="notice">
        <h2>Нет доступных окон</h2>
        <p>
          {skipped.severe
            ? 'Есть предупреждения о грозе или ледяных осадках.'
            : day === clock(zone).day(now) && time(now) > '21:00'
              ? 'На сегодня старты закончились.'
              : 'Для выбранной даты и длительности не хватает данных.'}
        </p>
        {nextDay && (
          <button className="primary" onClick={nextDay}>
            Следующий день
          </button>
        )}
      </section>
    )

  const pick = (start: number) => {
    select(start)
    if (window.matchMedia('(max-width: 760px)').matches) {
      document.querySelector('.hero')?.scrollIntoView({ block: 'nearest' })
    }
  }
  const others = ranked.filter((run) => run !== chosen).slice(0, 3)
  return (
    <>
      <Summary run={chosen} best={best} time={time} reset={() => select(best.start)} />
      <div className="panels">
        <section className="panel">
          <div className="row">
            <h2>Комфорт по часам</h2>
            <button className="help" onClick={() => setInfo(true)}>
              <CircleHelp size={16} />
              Как считаем
            </button>
          </div>
          <div
            className="chart"
            ref={chart}
            style={{ gridTemplateColumns: 'repeat(' + runs.length + ', minmax(39px, 1fr))' }}
          >
            {runs.map((run) => (
              <button
                className="hour"
                key={run.start}
                onClick={() => pick(run.start)}
                aria-label={time(run.start) + ', ' + run.score + ' из 100, ' + explain(run)}
                aria-pressed={chosen === run}
              >
                <span className="bar-space">
                  <span className="bar" style={{ height: Math.max(4, run.score) + '%' }}>
                    <b>{run.score}</b>
                  </span>
                </span>
                <Conditions run={run} />
                <span className="hour-label">{time(run.start).replace(/:00$/, '')}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="panel alternatives">
          <h2>Другие окна</h2>
          {others.length ? (
            others.map((run) => (
              <button key={run.start} onClick={() => pick(run.start)}>
                <Conditions run={run} />
                <b>
                  {time(run.start)}–{time(run.end)}
                </b>
                <span>
                  {run.feels > 0 && '+'}
                  {run.feels}°
                </span>
                <strong className={run.score < 60 ? 'low' : ''}>{run.score}</strong>
                <ChevronRight size={17} />
              </button>
            ))
          ) : (
            <p>Больше стартов на этот день нет.</p>
          )}
        </section>
      </div>
      {!!skipped.severe && (
        <p role="status">Скрыты окна с грозой или ледяными осадками ({skipped.severe}).</p>
      )}
      {info && <Scoring run={chosen} close={() => setInfo(false)} />}
    </>
  )
}
