import React, { useCallback, useEffect, useState } from 'react'
import { ApiClient } from 'adminjs'

// «Настройки → Справочник КБЖУ → Импортировать» (spec 025). Status comes from the
// `import` action handler; the file goes to POST /admin/api/nutrition/import.

const api = new ApiClient()
const ROOT = '/admin'
const RESOURCE = 'nutrition_documents'

type Stats = Record<string, any>
interface Status {
  current: {
    id: string; title: string; date: string; items: number; incomplete: number
    importedAt: string | null; fileHash: string
  } | null
  lastJob: {
    status: string; startedAt: string | null; finishedAt: string | null
    error: string | null; stats: Stats | null
  } | null
  running: boolean
  maxBytes: number
}

const CSS = `
.smn{padding:28px 32px 48px;max-width:1100px;font:15px/1.5 Roboto,system-ui,sans-serif;color:#1c1c38}
.smn *{box-sizing:border-box;min-width:0}
.smn h2{font-size:30px;font-weight:300;margin:0 0 6px}
.smn p.sub{margin:0 0 20px;color:#6c6c8a;font-size:14px}
.smn-card{background:#fff;border:1px solid #eeeeef;border-radius:4px;box-shadow:0 1px 6px rgba(56,56,120,.06);margin-bottom:20px}
.smn-card>h3{font-size:16px;font-weight:500;margin:0;padding:14px 20px;border-bottom:1px solid #eeeeef}
.smn-body{padding:16px 20px}
.smn-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px 20px}
.smn-grid .l{font-size:13px;color:#6c6c8a}
.smn-grid .v{font-size:20px;font-weight:300;overflow-wrap:anywhere}
.smn-form{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
.smn-form label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:#6c6c8a}
.smn input[type=date],.smn input[type=file]{font:inherit;font-size:14px;height:40px;border:1px solid #e1e1ea;border-radius:4px;padding:6px 10px;background:#fff;color:#1c1c38}
.smn button{font:inherit;font-size:14px;height:40px;border:1px solid #3040d6;background:#3040d6;color:#fff;border-radius:4px;padding:0 18px;cursor:pointer}
.smn button:disabled{opacity:.6;cursor:default}
.smn button:focus-visible,.smn input:focus-visible{outline:2px solid #3040d6;outline-offset:2px}
.smn-note{font-size:13px;color:#6c6c8a;margin-top:10px}
.smn-alert{padding:12px 16px;border-radius:4px;margin-bottom:16px;font-size:14px;overflow-wrap:anywhere}
.smn-alert.bad{background:#fde8ea;border:1px solid #f3b5bc;color:#8a0010}
.smn-alert.ok{background:#e4f6ec;border:1px solid #a9dcbf;color:#0b5c35}
.smn-alert.info{background:#eceefd;border:1px solid #c3c8f5;color:#1d2a9c}
.smn details{border-top:1px solid #eeeeef;padding:10px 20px}
.smn summary{cursor:pointer;font-size:14px}
.smn ul{margin:8px 0 0;padding-left:20px;font-size:13px;max-height:320px;overflow:auto}
.smn li{margin:2px 0}
.smn .mute{color:#6c6c8a}
@media(max-width:700px){.smn{padding:20px 16px 40px}}
`

const dt = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('ru-RU', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      })
    : '—'
const ruDate = (d: string | null | undefined) => (d ? d.split('-').reverse().join('.') : '—')

/** "… 17.01.2024.pdf" or "2024-01-17.pdf" → "2024-01-17". */
function dateFromName(name: string): string {
  const m = name.match(/(\d{2})\.(\d{2})\.(\d{4})/)
  if (m) return `${m[3]}-${m[2]}-${m[1]}`
  const iso = name.match(/(\d{4})-(\d{2})-(\d{2})/)
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : ''
}

const REASONS: Record<string, string> = {
  no_name: 'нет названия',
  no_numbers: 'нет цифр',
  no_composition: 'нет состава',
  composition_cut: 'состав обрезан',
  macros_over_100g: 'БЖУ больше 100 г',
  kcal_over_900: 'больше 900 ккал',
  kcal_mismatch: 'ккал не сходятся с БЖУ',
}

function Fig({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="l">{label}</div>
      <div className="v">{value ?? '—'}</div>
    </div>
  )
}

function List({ title, items, render }: { title: string; items?: any[]; render: (x: any) => React.ReactNode }) {
  if (!items?.length) return null
  return (
    <details>
      <summary>{title} ({items.length})</summary>
      <ul>{items.map((x, i) => <li key={i}>{render(x)}</li>)}</ul>
    </details>
  )
}

function Result({ stats }: { stats: Stats }) {
  return (
    <>
      <div className="smn-body">
        <div className="smn-grid">
          <Fig label="Загружено позиций" value={stats.imported} />
          <Fig label="Пропущено строк" value={stats.skipped} />
          <Fig label="Подозрительных" value={stats.suspicious} />
          <Fig label="Товаров каталога" value={stats.products} />
          <Fig label="Совпало точно" value={stats.exact} />
          <Fig label="По похожему названию" value={stats.fuzzy} />
          <Fig label="Без пары" value={stats.unmatched} />
        </div>
        {stats.fileName ? (
          <div className="smn-note">
            Файл: {stats.fileName}, документ на {ruDate(stats.documentDate)}
            {stats.source === 'cli' ? ' (загружен командой)' : ''}
          </div>
        ) : null}
      </div>
      <List
        title="Пропущенные строки"
        items={stats.skippedRows}
        render={(s) => <>стр. {s.page}, {REASONS[s.reason] ?? s.reason}: <span className="mute">«{s.raw}»</span></>}
      />
      <List
        title="Подозрительные позиции"
        items={stats.suspiciousRows}
        render={(s) => <>стр. {s.page}, {REASONS[s.reason] ?? s.reason}: <span className="mute">«{s.raw}»</span></>}
      />
      <List
        title="Совпали по похожему названию — проверьте"
        items={stats.fuzzyPairs}
        render={(p) => <>«{p.product}» → «{p.item}»</>}
      />
      <List title="Товары каталога без пары" items={stats.unmatchedNames} render={(n) => n} />
    </>
  )
}

const NutritionImport = () => {
  const [status, setStatus] = useState<Status | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [date, setDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'ok' | 'bad' | 'info'; text: string } | null>(null)
  const [result, setResult] = useState<Stats | null>(null)
  // A new key clears the file input after a successful import.
  const [inputKey, setInputKey] = useState(0)

  const load = useCallback(async () => {
    try {
      const res: any = await api.resourceAction({ resourceId: RESOURCE, actionName: 'import' })
      setStatus(res.data.status)
      setLoadError(null)
    } catch (e: any) {
      setLoadError(e?.message ?? String(e))
    }
  }, [])

  useEffect(() => { load() }, [load])

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    setFile(f)
    setMessage(null)
    if (f) setDate(dateFromName(f.name))
  }

  const today = new Date().toISOString().slice(0, 10)
  const tooBig = !!(file && status && file.size > status.maxBytes)
  const canSubmit = !!file && !!date && !busy && !tooBig

  const submit = async () => {
    if (!file || !date) return
    if (status?.current && !window.confirm(
      `Действующий справочник на ${ruDate(status.current.date)} (${status.current.items} позиций) будет удалён и заменён новым. Продолжить?`,
    )) return
    setBusy(true)
    setResult(null)
    setMessage({ tone: 'info', text: 'Импорт идёт: разбор PDF занимает до минуты…' })
    try {
      const qs = new URLSearchParams({ date, name: file.name })
      const res = await fetch(`${ROOT}/api/nutrition/import?${qs}`, {
        method: 'POST',
        headers: { 'content-type': 'application/pdf' },
        body: file,
        credentials: 'same-origin',
      })
      const body = await res.json().catch(() => null)
      if (res.ok && body?.ok) {
        setResult(body.result)
        setMessage({ tone: 'ok', text: `Готово: загружено ${body.result.imported} позиций, старый справочник заменён.` })
        setFile(null)
        setDate('')
        setInputKey((k) => k + 1)
      } else if (res.status === 413) {
        setMessage({ tone: 'bad', text: 'Файл слишком большой' })
      } else {
        setMessage({ tone: 'bad', text: body?.error ?? `Ошибка ${res.status}. Возможно, сессия истекла — войдите снова.` })
      }
    } catch (e: any) {
      setMessage({ tone: 'bad', text: `Сеть: ${e?.message ?? e}` })
    } finally {
      setBusy(false)
      load()
    }
  }

  const current = status?.current
  const last = status?.lastJob
  const shownStats = result ?? (last?.status === 'success' ? last.stats : null)

  return (
    <div className="smn">
      <style>{CSS}</style>
      <h2>Справочник КБЖУ</h2>
      <p className="sub">
        Калорийность, БЖУ и состав блюд из документа сети «Информация для потребителя».
        Импорт полностью заменяет действующий справочник.
      </p>

      {loadError ? <div className="smn-alert bad">Не удалось загрузить состояние: {loadError}</div> : null}

      <div className="smn-card">
        <h3>Действующий справочник</h3>
        <div className="smn-body">
          {current ? (
            <div className="smn-grid">
              <Fig label="Документ на" value={ruDate(current.date)} />
              <Fig label="Позиций" value={current.items} />
              <Fig label="С неполным составом" value={current.incomplete} />
              <Fig label="Загружен" value={dt(current.importedAt)} />
              <div style={{ gridColumn: '1 / -1' }}>
                <div className="l">Файл</div>
                <div className="mute" style={{ overflowWrap: 'anywhere' }}>{current.title}</div>
              </div>
            </div>
          ) : (
            <div className="mute">{status ? 'Справочник не загружен.' : 'Загрузка…'}</div>
          )}
        </div>
      </div>

      <div className="smn-card">
        <h3>Импорт нового файла</h3>
        <div className="smn-body">
          {message ? <div className={`smn-alert ${message.tone}`}>{message.text}</div> : null}
          <div className="smn-form">
            <label>
              Файл PDF
              <input key={inputKey} type="file" accept="application/pdf,.pdf" onChange={onFile} disabled={busy} />
            </label>
            <label>
              Дата документа
              <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} disabled={busy} />
            </label>
            <button type="button" onClick={submit} disabled={!canSubmit}>
              {busy ? 'Импорт идёт…' : 'Импортировать'}
            </button>
          </div>
          <div className="smn-note">
            {tooBig
              ? `Файл больше ${Math.round((status?.maxBytes ?? 0) / 1024 / 1024)} МБ.`
              : file && !date
                ? 'В имени файла нет даты: укажите дату документа.'
                : `PDF до ${Math.round((status?.maxBytes ?? 10485760) / 1024 / 1024)} МБ. Если файл не разберётся, действующий справочник останется.`}
          </div>
        </div>
      </div>

      <div className="smn-card">
        <h3>
          Последний импорт{last ? `: ${dt(last.finishedAt ?? last.startedAt)}` : ''}
          {last?.status === 'failed' ? ' — ошибка' : ''}
          {last?.status === 'running' ? ' — выполняется' : ''}
        </h3>
        {last?.status === 'failed' && !result ? (
          <div className="smn-body"><div className="smn-alert bad">{last.error}</div></div>
        ) : null}
        {shownStats ? <Result stats={shownStats} /> : null}
        {!last && !result ? <div className="smn-body mute">Импортов ещё не было.</div> : null}
      </div>
    </div>
  )
}

export default NutritionImport
