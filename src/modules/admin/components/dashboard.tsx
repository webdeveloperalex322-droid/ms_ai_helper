import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiClient } from 'adminjs'

// Home page of the admin panel (spec 023). Data comes from AdminDashboardService
// through the AdminJS dashboard handler; shapes are in dashboard/dashboard.types.ts.

const api = new ApiClient()
const ROOT = '/admin'

const STATUS: Record<string, string> = {
  success: 'Успешно',
  failed: 'Ошибка',
  partial_failed: 'Частично',
  running: 'Выполняется',
  stale: 'Нет ответа',
}
const TONE: Record<string, string> = {
  ok: '#0f8a4f', warn: '#a86400', bad: '#c20012', info: '#3040d6', muted: '#9a9bb3',
}
const STATUS_TONE: Record<string, string> = {
  success: 'ok', failed: 'bad', partial_failed: 'warn', running: 'info', stale: 'bad',
}

const CSS = `
.smd{padding:28px 32px 48px;max-width:1400px;font:15px/1.5 Roboto,system-ui,sans-serif;color:#1c1c38}
.smd *{box-sizing:border-box;min-width:0}
.smd-head{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end;justify-content:space-between;margin-bottom:20px}
.smd-head h2{font-size:30px;font-weight:300;margin:0;line-height:1.15}
.smd-head p{margin:6px 0 0;color:#6c6c8a;font-size:14px}
.smd-ctl{display:flex;gap:10px;flex-wrap:wrap}
.smd select,.smd button{font:inherit;font-size:14px;height:40px;border:1px solid #e1e1ea;background:#fff;color:#1c1c38;border-radius:4px;padding:0 12px}
.smd button{background:#3040d6;color:#fff;border-color:#3040d6;cursor:pointer}
.smd button:disabled{opacity:.6;cursor:default}
.smd select:focus-visible,.smd button:focus-visible{outline:2px solid #3040d6;outline-offset:2px}
.smd-alert{background:#fde8ea;border:1px solid #f3b5bc;padding:12px 16px;border-radius:4px;margin-bottom:12px;font-size:14px}
.smd-alert b{color:#c20012}
.smd-kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px;margin:20px 0 24px}
.smd-card{background:#fff;border:1px solid #eeeeef;border-radius:4px;box-shadow:0 1px 6px rgba(56,56,120,.06)}
.smd-k{padding:16px 18px}
.smd-k .l{font-size:13px;color:#6c6c8a}
.smd-k .v{font-size:30px;font-weight:300;line-height:1.2;margin:4px 0}
.smd-k .s{font-size:13px;color:#6c6c8a}
.smd-bar{height:6px;border-radius:3px;background:#eeeeef;overflow:hidden;margin-top:8px;display:flex}
.smd-row{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:16px;margin-bottom:24px}
.smd-card>h3{font-size:16px;font-weight:500;margin:0;padding:14px 20px;border-bottom:1px solid #eeeeef;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.smd-card>h3 small{font-weight:400;color:#6c6c8a;font-size:13px}
.smd-scroll{overflow-x:auto}
.smd table{width:100%;border-collapse:collapse;font-size:14px}
.smd th{text-align:left;font-weight:500;color:#6c6c8a;font-size:13px;padding:10px 12px;border-bottom:1px solid #eeeeef;white-space:nowrap}
.smd td{padding:10px 12px;border-bottom:1px solid #eeeeef;vertical-align:top}
.smd tr:last-child td{border-bottom:0}
.smd .n{text-align:right;font-variant-numeric:tabular-nums}
.smd-tag{display:inline-block;font-size:12px;font-weight:500;padding:2px 8px;border-radius:10px;white-space:nowrap}
.smd-fresh{margin:0;padding:0;list-style:none}
.smd-fresh li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:11px 20px;border-bottom:1px solid #eeeeef}
.smd-fresh li:last-child{border-bottom:0}
.smd-mute{font-size:13px;color:#6c6c8a}
.smd-dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:1px}
.smd-chart{display:flex;align-items:flex-end;gap:6px;height:120px;padding:16px 20px 4px}
.smd-chart>div{flex:1;display:flex;flex-direction:column-reverse;gap:2px;height:100%}
.smd-chart span{display:block;border-radius:2px 2px 0 0}
.smd-days{display:flex;gap:6px;padding:0 20px 12px;font-size:11px;color:#6c6c8a}
.smd-days span{flex:1;text-align:center}
.smd-leg{display:flex;gap:14px;font-size:13px;color:#6c6c8a;font-weight:400}
.smd-filters{display:flex;gap:8px;flex-wrap:wrap}
.smd-filters select{height:34px;font-size:13px}
.smd-err{color:#c20012;font-size:13px;margin-top:4px;overflow-wrap:anywhere}
.smd-foot{padding:12px 20px;border-top:1px solid #eeeeef;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:13px;color:#6c6c8a}
.smd a{color:#3040d6}
@media(max-width:1000px){.smd-row{grid-template-columns:minmax(0,1fr)}}
@media(max-width:700px){.smd{padding:20px 16px 40px}}
`

const dt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('ru-RU', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      })
    : '—'

const dtShort = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('ru-RU', {
        day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
      })
    : '—'

const CITY_ROWS = 10

function ago(iso: string | null): string {
  if (!iso) return 'не запускалось'
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return 'только что'
  if (min < 60) return `${min} мин назад`
  const h = Math.round(min / 60)
  if (h < 48) return `${h} ч назад`
  return `${Math.round(h / 24)} дн назад`
}

function duration(ms: number | null): string {
  if (ms === null) return '—'
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s} с`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} мин ${String(s % 60).padStart(2, '0')} с`
  return `${Math.floor(m / 60)} ч ${String(m % 60).padStart(2, '0')} мин`
}

const Tag = ({ status }: { status: string }) => {
  const c = TONE[STATUS_TONE[status] ?? 'muted']
  return (
    <span className="smd-tag" style={{ color: c, background: `${c}1a` }}>
      {STATUS[status] ?? status}
    </span>
  )
}

const jobLink = (id: string) => `${ROOT}/resources/import_jobs/records/${id}/show`

const Dashboard = () => {
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [br, setBr] = useState('')
  const [target, setTarget] = useState('')
  const [fType, setFType] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [allCities, setAllCities] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    api
      .getDashboard({ params: { ...(br ? { br } : {}), ...(target ? { target } : {}) } })
      .then((res: any) => setData(res.data))
      .catch((e: any) => setError(e?.message ?? 'Не удалось загрузить данные'))
      .finally(() => setLoading(false))
  }, [br, target])

  useEffect(load, [load])

  const history = useMemo(
    () =>
      (data?.history ?? []).filter(
        (h: any) =>
          (!fType || h.jobType === fType) &&
          (!fStatus || (fStatus === 'stale' ? h.stale : h.status === fStatus && !h.stale)),
      ),
    [data, fType, fStatus],
  )

  if (!data) {
    return (
      <div className="smd">
        <style>{CSS}</style>
        <p className="smd-mute">{error ? `Ошибка: ${error}` : 'Загружаю данные…'}</p>
        {error && <button type="button" onClick={load}>Повторить</button>}
      </div>
    )
  }

  const chartMax = Math.max(1, ...data.chart.map((c: any) => c.success + c.partial + c.failed + c.running))

  return (
    <div className="smd">
      <style>{CSS}</style>

      <div className="smd-head">
        <div>
          <h2>{data.headline}</h2>
          <p>Состояние на {dt(data.generatedAt)}{error ? ` · не удалось обновить: ${error}` : ''}</p>
        </div>
        <div className="smd-ctl">
          <select id="smd-city" aria-label="Город" value={br} onChange={(e) => setBr(e.target.value)}>
            <option value="">Все города ({data.cityOptions.length})</option>
            {data.cityOptions.map((c: any) => (
              <option key={c.br} value={c.br}>{c.name}</option>
            ))}
          </select>
          <select id="smd-target" aria-label="Площадка" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">WEB + APP</option>
            <option value="WEB">WEB</option>
            <option value="APP">APP</option>
          </select>
          <button type="button" onClick={load} disabled={loading}>{loading ? 'Обновляю…' : 'Обновить'}</button>
        </div>
      </div>

      {data.alerts.map((a: any) => (
        <div className="smd-alert" role="status" key={a.jobId}>
          <b>{a.label}: {a.status === 'stale' ? 'запуск завис' : a.status === 'failed' ? 'последний запуск с ошибкой' : 'последний запуск завершился частично'}</b>
          {' '}{dt(a.startedAt)}{a.error ? ` — ${a.error}` : ''}. <a href={jobLink(a.jobId)}>Подробнее</a>
        </div>
      ))}

      <section className="smd-kpis">
        {data.kpis.map((k: any) => (
          <div className="smd-card smd-k" key={k.key}>
            <div className="l">{k.label}</div>
            <div className="v" style={k.tone && k.tone !== 'muted' ? { color: TONE[k.tone] } : undefined}>{k.value}</div>
            <div className="s">{k.note}</div>
            {k.bar && (
              <div className="smd-bar">
                {k.bar.map((b: any, i: number) => (
                  <span key={i} style={{ width: `${b.pct}%`, background: TONE[b.tone] }} />
                ))}
              </div>
            )}
          </div>
        ))}
      </section>

      <div className="smd-row">
        <div className="smd-card">
          <h3>Данные по городам <small>позиции {target || 'WEB + APP'}</small></h3>
          <div className="smd-scroll">
            <table>
              <thead>
                <tr>
                  <th>Город</th><th className="n">Позиций</th><th className="n">Невалидных</th>
                  <th className="n">Нет в наличии</th><th className="n">RAG, %</th>
                  <th className="n">Страниц сайта</th><th>Загружено</th>
                </tr>
              </thead>
              <tbody>
                {data.cities.length === 0 && (
                  <tr><td colSpan={7} className="smd-mute">Городов нет — запустите импорт городов</td></tr>
                )}
                {(allCities ? data.cities : data.cities.slice(0, CITY_ROWS)).map((c: any) => (
                  <tr key={c.br}>
                    <td>{c.name}{!c.isActive && <span className="smd-mute"> (отключён)</span>}</td>
                    <td className="n">{c.positions.toLocaleString('ru-RU')}</td>
                    <td className="n" style={c.invalid ? { color: TONE.bad } : undefined}>{c.invalid}</td>
                    <td className="n">{c.unavailable}</td>
                    <td className="n" style={{ color: c.ragPct === null ? undefined : TONE[c.ragPct >= 100 ? 'ok' : c.ragPct >= 90 ? 'warn' : 'bad'] }}>
                      {c.ragPct === null ? '—' : c.ragPct.toLocaleString('ru-RU')}
                    </td>
                    <td className="n" style={c.sitePages ? undefined : { color: TONE.warn }}>{c.sitePages || 'нет'}</td>
                    <td className="smd-mute" style={{ whiteSpace: 'nowrap' }}>{dtShort(c.lastImported)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.cities.length > CITY_ROWS && (
            <div className="smd-foot">
              <span>{allCities ? `Все ${data.cities.length}` : `Первые ${CITY_ROWS} из ${data.cities.length}`}, проблемные сверху</span>
              <a href="#" onClick={(e) => { e.preventDefault(); setAllCities(!allCities) }}>
                {allCities ? 'Свернуть' : 'Показать все'}
              </a>
            </div>
          )}
        </div>

        <div className="smd-card">
          <h3>Свежесть данных <small>последний запуск</small></h3>
          <ul className="smd-fresh">
            {data.freshness.map((f: any) => (
              <li key={f.jobType}>
                <span><span className="smd-dot" style={{ background: TONE[f.tone] }} />{f.label}</span>
                <span className="smd-mute" style={{ textAlign: 'right' }}>{ago(f.lastRunAt)}</span>
                <span className="smd-mute">
                  {f.lastStatus ? STATUS[f.lastStatus] ?? f.lastStatus : 'записей нет'}
                  {f.lastSuccessAt && f.lastStatus !== 'success' ? ` · успешно ${ago(f.lastSuccessAt)}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="smd-card" style={{ marginBottom: 24 }}>
        <h3>
          Запуски за 14 дней
          <span className="smd-leg">
            <span><span className="smd-dot" style={{ background: TONE.ok }} />успешно</span>
            <span><span className="smd-dot" style={{ background: TONE.warn }} />частично</span>
            <span><span className="smd-dot" style={{ background: TONE.bad }} />ошибка</span>
            <span><span className="smd-dot" style={{ background: TONE.info }} />выполняется</span>
          </span>
        </h3>
        <div className="smd-chart">
          {data.chart.map((c: any) => (
            <div key={c.day} title={`${c.day}: ${c.success} успешно, ${c.partial} частично, ${c.failed} ошибок`}>
              {[[c.success, TONE.ok], [c.partial, TONE.warn], [c.failed, TONE.bad], [c.running, TONE.info]].map(
                ([v, color]: any, i: number) =>
                  v ? <span key={i} style={{ height: `${(v / chartMax) * 100}%`, background: color }} /> : null,
              )}
            </div>
          ))}
        </div>
        <div className="smd-days">{data.chart.map((c: any) => <span key={c.day}>{c.label}</span>)}</div>
      </div>

      <div className="smd-card">
        <h3>
          История обновлений
          <span className="smd-filters">
            <select id="smd-ftype" aria-label="Тип" value={fType} onChange={(e) => setFType(e.target.value)}>
              <option value="">Все типы</option>
              {data.jobTypes.map((t: any) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <select id="smd-fstatus" aria-label="Статус" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
              <option value="">Все статусы</option>
              {Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </span>
        </h3>
        <div className="smd-scroll">
          <table>
            <thead>
              <tr>
                <th>Начало</th><th>Тип</th><th>Город</th><th>Площадка</th>
                <th>Статус</th><th className="n">Длительность</th><th>Результат</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 && (
                <tr><td colSpan={7} className="smd-mute">Нет запусков{fType || fStatus ? ' по фильтру' : ''}</td></tr>
              )}
              {history.map((h: any) => (
                <tr key={h.id}>
                  <td style={{ whiteSpace: 'nowrap' }}><a href={jobLink(h.id)}>{dt(h.startedAt)}</a></td>
                  <td>{h.label}</td>
                  <td>{h.city}</td>
                  <td>{h.target}</td>
                  <td><Tag status={h.stale ? 'stale' : h.status} /></td>
                  <td className="n" style={{ whiteSpace: 'nowrap' }}>{duration(h.durationMs)}</td>
                  <td>
                    <span className="smd-mute">{h.summary || '—'}</span>
                    {h.error && <div className="smd-err">{h.error.length > 300 ? `${h.error.slice(0, 300)}…` : h.error}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="smd-foot">
          <span>Показано {history.length} из {data.historyTotal} запусков</span>
          <a href={`${ROOT}/resources/import_jobs`}>Все записи в Import Jobs →</a>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
