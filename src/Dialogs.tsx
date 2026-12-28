import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, MapPin, Search, X } from 'lucide-react'
import { examples } from './demo.ts'
import { searchPlaces, type Place } from './weather.ts'
import type { Run } from './ranking.ts'

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      aria-labelledby="dialog-title"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <div className="row">
          <h2 id="dialog-title">{title}</h2>
          <button className="close" aria-label="Закрыть" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}

export function Locations({
  isDemo,
  choose,
  close,
}: {
  isDemo: boolean
  choose: (place: Place, demo: boolean) => void
  close: () => void
}) {
  const [online, setOnline] = useState(!isDemo)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [status, setStatus] = useState('')
  const [retry, setRetry] = useState(0)
  const searching = online && query.trim().length >= 2

  useEffect(() => {
    if (!searching) return
    const controller = new AbortController()
    setStatus('Ищем…')
    const timer = setTimeout(async () => {
      try {
        const cities = await searchPlaces(query, controller.signal)
        if (controller.signal.aborted) return
        setResults(cities)
        setStatus(cities.length ? '' : 'Ничего не нашли. Проверьте название.')
      } catch {
        if (!controller.signal.aborted) setStatus('Поиск недоступен. Проверьте подключение.')
      }
    }, 350)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, searching, retry])

  return (
    <Dialog close={close} title="Выберите город">
      {online ? (
        <label className="search">
          <Search size={20} />
          <input
            placeholder="Город или посёлок"
            aria-label="Город или посёлок"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={100}
          />
        </label>
      ) : (
        <p>В деморежиме есть три города с вымышленной погодой. Для поиска других мест нужен интернет.</p>
      )}
      {online && !searching && <p>{query ? 'Введите хотя бы две буквы.' : 'Например'}</p>}
      {searching && status ? (
        <p role="status">
          {status}
          {status.startsWith('Поиск') && (
            <button className="link" onClick={() => setRetry(retry + 1)}>
              Повторить
            </button>
          )}
        </p>
      ) : (
        (searching ? results : examples).map((place, index) => (
          <button key={index} className="location" onClick={() => choose(place, !online)}>
            <MapPin size={19} />
            <span>
              {place.name}
              <small>{place.region}</small>
            </span>
            <ChevronRight size={18} />
          </button>
        ))
      )}
      <button className="secondary" onClick={() => setOnline(!online)}>
        {online ? 'Выбрать город в деморежиме' : 'Найти город для прогноза'}
      </button>
    </Dialog>
  )
}

export function Scoring({ run, close }: { run: Run; close: () => void }) {
  const { penalties } = run
  return (
    <Dialog title="Как считаем баллы" close={close}>
      <p>
        Начинаем со 100 баллов. Чем ближе условия к прохладной, сухой и безветренной погоде, тем выше
        оценка.
      </p>
      <dl>
        {[
          [
            'Температура',
            '3 балла за каждый градус отклонения от +14 °C по ощущениям',
            penalties.temperature,
          ],
          ['Осадки', 'Половина вероятности в процентах', penalties.rain],
          ['Ветер', '2 балла за каждый м/с', penalties.wind],
          ['Темнота', '12 баллов, если хотя бы один час начинается в темноте', penalties.darkness],
        ].map(([label, hint, value]) => (
          <div key={label}>
            <dt>
              {label}
              <small>{hint}</small>
            </dt>
            <dd>{value ? '−' + value : 0}</dd>
          </div>
        ))}
        <div>
          <dt>Выбранное окно</dt>
          <dd>{run.score} / 100</dd>
        </div>
      </dl>
      <p>
        Берём худшее значение каждого фактора за все затронутые часы. Округляем штрафы до целого, нижняя
        граница оценки — 0. При равенстве баллов выше стоит ранний старт.
      </p>
      <p>
        Исключаем окна с грозой, ледяными осадками и пропусками в данных. Оценка субъективна. Перед
        выходом проверьте местные предупреждения.
      </p>
    </Dialog>
  )
}
