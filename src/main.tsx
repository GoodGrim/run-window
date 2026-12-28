import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ChevronDown, Clock3, MapPin, RefreshCw, Timer, WifiOff } from 'lucide-react'
import '@fontsource-variable/manrope'
import './style.css'
import { addDays, clock, dayLabel, type Hour } from './ranking.ts'
import { forecast, type Place } from './weather.ts'
import { demo, examples } from './demo.ts'
import { Locations } from './Dialogs.tsx'
import { Forecast } from './Forecast.tsx'

const durations = [30, 60, 90, 120]
const days = ['Сегодня', 'Завтра', 'Послезавтра']
type Weather = { status: 'loading' | 'error' } | { status: 'ready'; hours: Hour[]; updated: number }

function App() {
  const [place, setPlace] = useState(examples[0])
  const [isDemo, setDemo] = useState(true)
  const [locations, showLocations] = useState(false)
  const [weather, setWeather] = useState<Weather>({ status: 'loading' })
  const [refresh, setRefresh] = useState(0)
  const [dateIndex, setDate] = useState(0)
  const [minutes, setMinutes] = useState(60)
  const [current, setCurrent] = useState(Date.now)
  const sample = isDemo ? demo(place) : null
  const now = sample?.now ?? current
  const local = clock(place.zone)
  const day = addDays(local.day(now), dateIndex)

  useEffect(() => {
    if (isDemo) return
    const controller = new AbortController()
    const timer = setInterval(() => setCurrent(Date.now()), 15000)
    setWeather({ status: 'loading' })
    forecast(place, controller.signal)
      .then((hours) => {
        if (controller.signal.aborted) return
        setCurrent(Date.now())
        setWeather({ status: 'ready', hours, updated: Date.now() })
      })
      .catch(() => {
        if (!controller.signal.aborted) setWeather({ status: 'error' })
      })
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [place, isDemo, refresh])

  function choose(nextPlace: Place, useDemo: boolean) {
    if (place !== nextPlace || isDemo !== useDemo) {
      setDate(0)
      setCurrent(Date.now())
      setWeather({ status: 'loading' })
      setDemo(useDemo)
      setPlace(nextPlace)
    }
    showLocations(false)
  }

  const hours = sample?.hours ?? (weather.status === 'ready' ? weather.hours : null)
  return (
    <>
      <header>
        <div className="wrap row">
          <div className="brand">
            <svg width="37" height="37" viewBox="0 0 40 40" aria-hidden="true">
              <rect width="40" height="40" fill="#f65b26" rx="12" />
              <path d="M5 28L16 11H23L12 28M15 28L26 11H33L22 28" fill="white" />
            </svg>
            Run Window
          </div>
          <div className="actions">
            <button
              className="city"
              aria-label={'Выбрать город, ' + place.name}
              onClick={() => showLocations(true)}
            >
              <MapPin size={19} />
              <span>{place.name}</span>
              <ChevronDown size={16} />
            </button>
            <button
              className="toggle"
              role="switch"
              aria-checked={isDemo}
              onClick={() => choose(!isDemo && !examples.includes(place) ? examples[0] : place, !isDemo)}
            >
              Демо
              <i />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="intro row">
          <div>
            <h1>Когда бежать?</h1>
            <div className="date">
              <Clock3 size={16} /> <span>{dayLabel(day)}</span> · сейчас {local.time(now)} (
              {local.offset(now)})
            </div>
          </div>
          <div className="controls">
            <div className="days" role="group" aria-label="Дата пробежки">
              {days.map((label, i) => (
                <button key={label} aria-pressed={i === dateIndex} onClick={() => setDate(i)}>
                  {label}
                </button>
              ))}
            </div>
            <label className="duration">
              <Timer size={19} />
              <select
                aria-label="Длительность пробежки"
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
              >
                {durations.map((n) => (
                  <option key={n} value={n}>
                    {n} мин
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </label>
          </div>
        </div>
        {hours ? (
          <Forecast
            key={[place.lat, place.lon, isDemo, day, minutes].join('/')}
            hours={hours}
            now={now}
            day={day}
            zone={place.zone}
            minutes={minutes}
            nextDay={dateIndex < 2 ? () => setDate(dateIndex + 1) : undefined}
          />
        ) : weather.status === 'error' ? (
          <section className="notice" role="alert">
            <WifiOff />
            <h2>Не удалось получить прогноз</h2>
            <p>Проверьте подключение или откройте пример с вымышленными данными.</p>
            <button className="primary" onClick={() => setRefresh(refresh + 1)}>
              Повторить
            </button>
            <button className="secondary" onClick={() => choose(examples[0], true)}>
              Открыть демо
            </button>
          </section>
        ) : (
          <section className="notice" role="status">
            Загружаем прогноз…
          </section>
        )}
        <footer>
          {isDemo ? (
            <>
              <span>Демонстрационные данные · Погода и время вымышлены</span>
              <button className="link" onClick={() => choose(place, false)}>
                Загрузить прогноз <RefreshCw size={14} />
              </button>
            </>
          ) : (
            <>
              <span>
                Погода —{' '}
                <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                  Open-Meteo
                </a>
                {' · '}Города —{' '}
                <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
                  GeoNames
                </a>
                {weather.status === 'ready' && ' · Обновлено в ' + local.time(weather.updated)}
              </span>
              <button
                className="link"
                disabled={weather.status === 'loading'}
                onClick={() => setRefresh(refresh + 1)}
              >
                Обновить <RefreshCw size={14} />
              </button>
            </>
          )}
        </footer>
      </main>
      {locations && <Locations isDemo={isDemo} close={() => showLocations(false)} choose={choose} />}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
