(function (React, adminjs) {
  'use strict';

  function _interopDefault (e) { return e && e.__esModule ? e : { default: e }; }

  var React__default = /*#__PURE__*/_interopDefault(React);

  const ImagePreview = ({
    record,
    property
  }) => {
    const url = record?.params?.[property.path];
    if (!url) return /*#__PURE__*/React__default.default.createElement("span", null, "\u2014");
    return /*#__PURE__*/React__default.default.createElement("img", {
      src: url,
      alt: "product",
      style: {
        maxWidth: '300px',
        maxHeight: '300px',
        objectFit: 'contain',
        display: 'block',
        border: '1px solid #e0e0e0',
        borderRadius: '4px',
        marginTop: '4px'
      }
    });
  };

  const AttributesShow = ({
    record,
    property
  }) => {
    const params = record?.params ?? {};
    const prefix = `${property.path}.`;

    // params are flat: attributes.0.id, attributes.0.name, attributes.1.name, etc.
    const indices = new Set();
    Object.keys(params).forEach(key => {
      if (key.startsWith(prefix)) {
        const idx = parseInt(key.slice(prefix.length).split('.')[0], 10);
        if (!isNaN(idx)) indices.add(idx);
      }
    });
    const attrs = Array.from(indices).sort((a, b) => a - b).map(i => ({
      id: params[`${prefix}${i}.id`],
      name: params[`${prefix}${i}.name`]
    })).filter(a => a.name);
    if (attrs.length === 0) {
      return /*#__PURE__*/React__default.default.createElement("span", {
        style: {
          color: '#999'
        }
      }, "\u2014");
    }
    return /*#__PURE__*/React__default.default.createElement("div", {
      style: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '6px',
        marginTop: '4px'
      }
    }, attrs.map((attr, i) => /*#__PURE__*/React__default.default.createElement("span", {
      key: attr.id ?? i,
      style: {
        display: 'inline-block',
        padding: '2px 10px',
        background: '#f0f4ff',
        border: '1px solid #c7d4f0',
        borderRadius: '12px',
        fontSize: '13px',
        color: '#2d4a8a'
      }
    }, attr.name)));
  };

  const IngredientsShow = ({
    record,
    property
  }) => {
    const raw = record?.params?.[property.path];
    let items = [];
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(parsed)) {
        items = parsed.filter(v => typeof v === 'string');
      }
    } catch {
      return /*#__PURE__*/React__default.default.createElement("span", {
        style: {
          color: '#999'
        }
      }, "\u2014");
    }
    if (items.length === 0) {
      return /*#__PURE__*/React__default.default.createElement("span", {
        style: {
          color: '#999'
        }
      }, "\u2014");
    }
    return /*#__PURE__*/React__default.default.createElement("span", null, items.join(', '));
  };

  // Home page of the admin panel (spec 023). Data comes from AdminDashboardService
  // through the AdminJS dashboard handler; shapes are in dashboard/dashboard.types.ts.

  const api = new adminjs.ApiClient();
  const ROOT = '/admin';
  const STATUS = {
    success: 'Успешно',
    failed: 'Ошибка',
    partial_failed: 'Частично',
    running: 'Выполняется',
    stale: 'Нет ответа'
  };
  const TONE = {
    ok: '#0f8a4f',
    warn: '#a86400',
    bad: '#c20012',
    info: '#3040d6',
    muted: '#9a9bb3'
  };
  const STATUS_TONE = {
    success: 'ok',
    failed: 'bad',
    partial_failed: 'warn',
    running: 'info',
    stale: 'bad'
  };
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
`;
  const dt = iso => iso ? new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }) : '—';
  const dtShort = iso => iso ? new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }) : '—';
  const CITY_ROWS = 10;
  function ago(iso) {
    if (!iso) return 'не запускалось';
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (min < 1) return 'только что';
    if (min < 60) return `${min} мин назад`;
    const h = Math.round(min / 60);
    if (h < 48) return `${h} ч назад`;
    return `${Math.round(h / 24)} дн назад`;
  }
  function duration(ms) {
    if (ms === null) return '—';
    const s = Math.round(ms / 1000);
    if (s < 60) return `${s} с`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m} мин ${String(s % 60).padStart(2, '0')} с`;
    return `${Math.floor(m / 60)} ч ${String(m % 60).padStart(2, '0')} мин`;
  }
  const Tag = ({
    status
  }) => {
    const c = TONE[STATUS_TONE[status] ?? 'muted'];
    return /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-tag",
      style: {
        color: c,
        background: `${c}1a`
      }
    }, STATUS[status] ?? status);
  };
  const jobLink = id => `${ROOT}/resources/import_jobs/records/${id}/show`;
  const Dashboard = () => {
    const [data, setData] = React.useState(null);
    const [error, setError] = React.useState(null);
    const [loading, setLoading] = React.useState(false);
    const [br, setBr] = React.useState('');
    const [target, setTarget] = React.useState('');
    const [fType, setFType] = React.useState('');
    const [fStatus, setFStatus] = React.useState('');
    const [allCities, setAllCities] = React.useState(false);
    const load = React.useCallback(() => {
      setLoading(true);
      setError(null);
      api.getDashboard({
        params: {
          ...(br ? {
            br
          } : {}),
          ...(target ? {
            target
          } : {})
        }
      }).then(res => setData(res.data)).catch(e => setError(e?.message ?? 'Не удалось загрузить данные')).finally(() => setLoading(false));
    }, [br, target]);
    React.useEffect(load, [load]);
    const history = React.useMemo(() => (data?.history ?? []).filter(h => (!fType || h.jobType === fType) && (!fStatus || (fStatus === 'stale' ? h.stale : h.status === fStatus && !h.stale))), [data, fType, fStatus]);
    if (!data) {
      return /*#__PURE__*/React__default.default.createElement("div", {
        className: "smd"
      }, /*#__PURE__*/React__default.default.createElement("style", null, CSS), /*#__PURE__*/React__default.default.createElement("p", {
        className: "smd-mute"
      }, error ? `Ошибка: ${error}` : 'Загружаю данные…'), error && /*#__PURE__*/React__default.default.createElement("button", {
        type: "button",
        onClick: load
      }, "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C"));
    }
    const chartMax = Math.max(1, ...data.chart.map(c => c.success + c.partial + c.failed + c.running));
    return /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd"
    }, /*#__PURE__*/React__default.default.createElement("style", null, CSS), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-head"
    }, /*#__PURE__*/React__default.default.createElement("div", null, /*#__PURE__*/React__default.default.createElement("h2", null, data.headline), /*#__PURE__*/React__default.default.createElement("p", null, "\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043D\u0430 ", dt(data.generatedAt), error ? ` · не удалось обновить: ${error}` : '')), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-ctl"
    }, /*#__PURE__*/React__default.default.createElement("select", {
      id: "smd-city",
      "aria-label": "\u0413\u043E\u0440\u043E\u0434",
      value: br,
      onChange: e => setBr(e.target.value)
    }, /*#__PURE__*/React__default.default.createElement("option", {
      value: ""
    }, "\u0412\u0441\u0435 \u0433\u043E\u0440\u043E\u0434\u0430 (", data.cityOptions.length, ")"), data.cityOptions.map(c => /*#__PURE__*/React__default.default.createElement("option", {
      key: c.br,
      value: c.br
    }, c.name))), /*#__PURE__*/React__default.default.createElement("select", {
      id: "smd-target",
      "aria-label": "\u041F\u043B\u043E\u0449\u0430\u0434\u043A\u0430",
      value: target,
      onChange: e => setTarget(e.target.value)
    }, /*#__PURE__*/React__default.default.createElement("option", {
      value: ""
    }, "WEB + APP"), /*#__PURE__*/React__default.default.createElement("option", {
      value: "WEB"
    }, "WEB"), /*#__PURE__*/React__default.default.createElement("option", {
      value: "APP"
    }, "APP")), /*#__PURE__*/React__default.default.createElement("button", {
      type: "button",
      onClick: load,
      disabled: loading
    }, loading ? 'Обновляю…' : 'Обновить'))), data.alerts.map(a => /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-alert",
      role: "status",
      key: a.jobId
    }, /*#__PURE__*/React__default.default.createElement("b", null, a.label, ": ", a.status === 'stale' ? 'запуск завис' : a.status === 'failed' ? 'последний запуск с ошибкой' : 'последний запуск завершился частично'), ' ', dt(a.startedAt), a.error ? ` — ${a.error}` : '', ". ", /*#__PURE__*/React__default.default.createElement("a", {
      href: jobLink(a.jobId)
    }, "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u0435\u0435"))), /*#__PURE__*/React__default.default.createElement("section", {
      className: "smd-kpis"
    }, data.kpis.map(k => /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-card smd-k",
      key: k.key
    }, /*#__PURE__*/React__default.default.createElement("div", {
      className: "l"
    }, k.label), /*#__PURE__*/React__default.default.createElement("div", {
      className: "v",
      style: k.tone && k.tone !== 'muted' ? {
        color: TONE[k.tone]
      } : undefined
    }, k.value), /*#__PURE__*/React__default.default.createElement("div", {
      className: "s"
    }, k.note), k.bar && /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-bar"
    }, k.bar.map((b, i) => /*#__PURE__*/React__default.default.createElement("span", {
      key: i,
      style: {
        width: `${b.pct}%`,
        background: TONE[b.tone]
      }
    })))))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-row"
    }, /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-card"
    }, /*#__PURE__*/React__default.default.createElement("h3", null, "\u0414\u0430\u043D\u043D\u044B\u0435 \u043F\u043E \u0433\u043E\u0440\u043E\u0434\u0430\u043C ", /*#__PURE__*/React__default.default.createElement("small", null, "\u043F\u043E\u0437\u0438\u0446\u0438\u0438 ", target || 'WEB + APP')), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-scroll"
    }, /*#__PURE__*/React__default.default.createElement("table", null, /*#__PURE__*/React__default.default.createElement("thead", null, /*#__PURE__*/React__default.default.createElement("tr", null, /*#__PURE__*/React__default.default.createElement("th", null, "\u0413\u043E\u0440\u043E\u0434"), /*#__PURE__*/React__default.default.createElement("th", {
      className: "n"
    }, "\u041F\u043E\u0437\u0438\u0446\u0438\u0439"), /*#__PURE__*/React__default.default.createElement("th", {
      className: "n"
    }, "\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u043D\u044B\u0445"), /*#__PURE__*/React__default.default.createElement("th", {
      className: "n"
    }, "\u041D\u0435\u0442 \u0432 \u043D\u0430\u043B\u0438\u0447\u0438\u0438"), /*#__PURE__*/React__default.default.createElement("th", {
      className: "n"
    }, "RAG, %"), /*#__PURE__*/React__default.default.createElement("th", {
      className: "n"
    }, "\u0421\u0442\u0440\u0430\u043D\u0438\u0446 \u0441\u0430\u0439\u0442\u0430"), /*#__PURE__*/React__default.default.createElement("th", null, "\u0417\u0430\u0433\u0440\u0443\u0436\u0435\u043D\u043E"))), /*#__PURE__*/React__default.default.createElement("tbody", null, data.cities.length === 0 && /*#__PURE__*/React__default.default.createElement("tr", null, /*#__PURE__*/React__default.default.createElement("td", {
      colSpan: 7,
      className: "smd-mute"
    }, "\u0413\u043E\u0440\u043E\u0434\u043E\u0432 \u043D\u0435\u0442 \u2014 \u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u0435 \u0438\u043C\u043F\u043E\u0440\u0442 \u0433\u043E\u0440\u043E\u0434\u043E\u0432")), (allCities ? data.cities : data.cities.slice(0, CITY_ROWS)).map(c => /*#__PURE__*/React__default.default.createElement("tr", {
      key: c.br
    }, /*#__PURE__*/React__default.default.createElement("td", null, c.name, !c.isActive && /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-mute"
    }, " (\u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D)")), /*#__PURE__*/React__default.default.createElement("td", {
      className: "n"
    }, c.positions.toLocaleString('ru-RU')), /*#__PURE__*/React__default.default.createElement("td", {
      className: "n",
      style: c.invalid ? {
        color: TONE.bad
      } : undefined
    }, c.invalid), /*#__PURE__*/React__default.default.createElement("td", {
      className: "n"
    }, c.unavailable), /*#__PURE__*/React__default.default.createElement("td", {
      className: "n",
      style: {
        color: c.ragPct === null ? undefined : TONE[c.ragPct >= 100 ? 'ok' : c.ragPct >= 90 ? 'warn' : 'bad']
      }
    }, c.ragPct === null ? '—' : c.ragPct.toLocaleString('ru-RU')), /*#__PURE__*/React__default.default.createElement("td", {
      className: "n",
      style: c.sitePages ? undefined : {
        color: TONE.warn
      }
    }, c.sitePages || 'нет'), /*#__PURE__*/React__default.default.createElement("td", {
      className: "smd-mute",
      style: {
        whiteSpace: 'nowrap'
      }
    }, dtShort(c.lastImported))))))), data.cities.length > CITY_ROWS && /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-foot"
    }, /*#__PURE__*/React__default.default.createElement("span", null, allCities ? `Все ${data.cities.length}` : `Первые ${CITY_ROWS} из ${data.cities.length}`, ", \u043F\u0440\u043E\u0431\u043B\u0435\u043C\u043D\u044B\u0435 \u0441\u0432\u0435\u0440\u0445\u0443"), /*#__PURE__*/React__default.default.createElement("a", {
      href: "#",
      onClick: e => {
        e.preventDefault();
        setAllCities(!allCities);
      }
    }, allCities ? 'Свернуть' : 'Показать все'))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-card"
    }, /*#__PURE__*/React__default.default.createElement("h3", null, "\u0421\u0432\u0435\u0436\u0435\u0441\u0442\u044C \u0434\u0430\u043D\u043D\u044B\u0445 ", /*#__PURE__*/React__default.default.createElement("small", null, "\u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0439 \u0437\u0430\u043F\u0443\u0441\u043A")), /*#__PURE__*/React__default.default.createElement("ul", {
      className: "smd-fresh"
    }, data.freshness.map(f => /*#__PURE__*/React__default.default.createElement("li", {
      key: f.jobType
    }, /*#__PURE__*/React__default.default.createElement("span", null, /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-dot",
      style: {
        background: TONE[f.tone]
      }
    }), f.label), /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-mute",
      style: {
        textAlign: 'right'
      }
    }, ago(f.lastRunAt)), /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-mute"
    }, f.lastStatus ? STATUS[f.lastStatus] ?? f.lastStatus : 'записей нет', f.lastSuccessAt && f.lastStatus !== 'success' ? ` · успешно ${ago(f.lastSuccessAt)}` : '')))))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-card",
      style: {
        marginBottom: 24
      }
    }, /*#__PURE__*/React__default.default.createElement("h3", null, "\u0417\u0430\u043F\u0443\u0441\u043A\u0438 \u0437\u0430 14 \u0434\u043D\u0435\u0439", /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-leg"
    }, /*#__PURE__*/React__default.default.createElement("span", null, /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-dot",
      style: {
        background: TONE.ok
      }
    }), "\u0443\u0441\u043F\u0435\u0448\u043D\u043E"), /*#__PURE__*/React__default.default.createElement("span", null, /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-dot",
      style: {
        background: TONE.warn
      }
    }), "\u0447\u0430\u0441\u0442\u0438\u0447\u043D\u043E"), /*#__PURE__*/React__default.default.createElement("span", null, /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-dot",
      style: {
        background: TONE.bad
      }
    }), "\u043E\u0448\u0438\u0431\u043A\u0430"), /*#__PURE__*/React__default.default.createElement("span", null, /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-dot",
      style: {
        background: TONE.info
      }
    }), "\u0432\u044B\u043F\u043E\u043B\u043D\u044F\u0435\u0442\u0441\u044F"))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-chart"
    }, data.chart.map(c => /*#__PURE__*/React__default.default.createElement("div", {
      key: c.day,
      title: `${c.day}: ${c.success} успешно, ${c.partial} частично, ${c.failed} ошибок`
    }, [[c.success, TONE.ok], [c.partial, TONE.warn], [c.failed, TONE.bad], [c.running, TONE.info]].map(([v, color], i) => v ? /*#__PURE__*/React__default.default.createElement("span", {
      key: i,
      style: {
        height: `${v / chartMax * 100}%`,
        background: color
      }
    }) : null)))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-days"
    }, data.chart.map(c => /*#__PURE__*/React__default.default.createElement("span", {
      key: c.day
    }, c.label)))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-card"
    }, /*#__PURE__*/React__default.default.createElement("h3", null, "\u0418\u0441\u0442\u043E\u0440\u0438\u044F \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0439", /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-filters"
    }, /*#__PURE__*/React__default.default.createElement("select", {
      id: "smd-ftype",
      "aria-label": "\u0422\u0438\u043F",
      value: fType,
      onChange: e => setFType(e.target.value)
    }, /*#__PURE__*/React__default.default.createElement("option", {
      value: ""
    }, "\u0412\u0441\u0435 \u0442\u0438\u043F\u044B"), data.jobTypes.map(t => /*#__PURE__*/React__default.default.createElement("option", {
      key: t.value,
      value: t.value
    }, t.label))), /*#__PURE__*/React__default.default.createElement("select", {
      id: "smd-fstatus",
      "aria-label": "\u0421\u0442\u0430\u0442\u0443\u0441",
      value: fStatus,
      onChange: e => setFStatus(e.target.value)
    }, /*#__PURE__*/React__default.default.createElement("option", {
      value: ""
    }, "\u0412\u0441\u0435 \u0441\u0442\u0430\u0442\u0443\u0441\u044B"), Object.entries(STATUS).map(([v, l]) => /*#__PURE__*/React__default.default.createElement("option", {
      key: v,
      value: v
    }, l))))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-scroll"
    }, /*#__PURE__*/React__default.default.createElement("table", null, /*#__PURE__*/React__default.default.createElement("thead", null, /*#__PURE__*/React__default.default.createElement("tr", null, /*#__PURE__*/React__default.default.createElement("th", null, "\u041D\u0430\u0447\u0430\u043B\u043E"), /*#__PURE__*/React__default.default.createElement("th", null, "\u0422\u0438\u043F"), /*#__PURE__*/React__default.default.createElement("th", null, "\u0413\u043E\u0440\u043E\u0434"), /*#__PURE__*/React__default.default.createElement("th", null, "\u041F\u043B\u043E\u0449\u0430\u0434\u043A\u0430"), /*#__PURE__*/React__default.default.createElement("th", null, "\u0421\u0442\u0430\u0442\u0443\u0441"), /*#__PURE__*/React__default.default.createElement("th", {
      className: "n"
    }, "\u0414\u043B\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C"), /*#__PURE__*/React__default.default.createElement("th", null, "\u0420\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442"))), /*#__PURE__*/React__default.default.createElement("tbody", null, history.length === 0 && /*#__PURE__*/React__default.default.createElement("tr", null, /*#__PURE__*/React__default.default.createElement("td", {
      colSpan: 7,
      className: "smd-mute"
    }, "\u041D\u0435\u0442 \u0437\u0430\u043F\u0443\u0441\u043A\u043E\u0432", fType || fStatus ? ' по фильтру' : '')), history.map(h => /*#__PURE__*/React__default.default.createElement("tr", {
      key: h.id
    }, /*#__PURE__*/React__default.default.createElement("td", {
      style: {
        whiteSpace: 'nowrap'
      }
    }, /*#__PURE__*/React__default.default.createElement("a", {
      href: jobLink(h.id)
    }, dt(h.startedAt))), /*#__PURE__*/React__default.default.createElement("td", null, h.label), /*#__PURE__*/React__default.default.createElement("td", null, h.city), /*#__PURE__*/React__default.default.createElement("td", null, h.target), /*#__PURE__*/React__default.default.createElement("td", null, /*#__PURE__*/React__default.default.createElement(Tag, {
      status: h.stale ? 'stale' : h.status
    })), /*#__PURE__*/React__default.default.createElement("td", {
      className: "n",
      style: {
        whiteSpace: 'nowrap'
      }
    }, duration(h.durationMs)), /*#__PURE__*/React__default.default.createElement("td", null, /*#__PURE__*/React__default.default.createElement("span", {
      className: "smd-mute"
    }, h.summary || '—'), h.error && /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-err"
    }, h.error.length > 300 ? `${h.error.slice(0, 300)}…` : h.error))))))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-foot"
    }, /*#__PURE__*/React__default.default.createElement("span", null, "\u041F\u043E\u043A\u0430\u0437\u0430\u043D\u043E ", history.length, " \u0438\u0437 ", data.historyTotal, " \u0437\u0430\u043F\u0443\u0441\u043A\u043E\u0432"), /*#__PURE__*/React__default.default.createElement("a", {
      href: `${ROOT}/resources/import_jobs`
    }, "\u0412\u0441\u0435 \u0437\u0430\u043F\u0438\u0441\u0438 \u0432 Import Jobs \u2192"))));
  };

  AdminJS.UserComponents = {};
  AdminJS.UserComponents.ImagePreview = ImagePreview;
  AdminJS.UserComponents.AttributesShow = AttributesShow;
  AdminJS.UserComponents.IngredientsShow = IngredientsShow;
  AdminJS.UserComponents.Dashboard = Dashboard;

})(React, AdminJS);
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiYnVuZGxlLmpzIiwic291cmNlcyI6WyIuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2ltYWdlLXByZXZpZXcudHN4IiwiLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9hdHRyaWJ1dGVzLXNob3cudHN4IiwiLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9pbmdyZWRpZW50cy1zaG93LnRzeCIsIi4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvZGFzaGJvYXJkLnRzeCIsImVudHJ5LmpzIl0sInNvdXJjZXNDb250ZW50IjpbImltcG9ydCBSZWFjdCBmcm9tICdyZWFjdCdcblxuY29uc3QgSW1hZ2VQcmV2aWV3ID0gKHsgcmVjb3JkLCBwcm9wZXJ0eSB9OiBhbnkpID0+IHtcbiAgY29uc3QgdXJsID0gcmVjb3JkPy5wYXJhbXM/Lltwcm9wZXJ0eS5wYXRoXVxuICBpZiAoIXVybCkgcmV0dXJuIDxzcGFuPuKAlDwvc3Bhbj5cbiAgcmV0dXJuIChcbiAgICA8aW1nXG4gICAgICBzcmM9e3VybH1cbiAgICAgIGFsdD1cInByb2R1Y3RcIlxuICAgICAgc3R5bGU9e3tcbiAgICAgICAgbWF4V2lkdGg6ICczMDBweCcsXG4gICAgICAgIG1heEhlaWdodDogJzMwMHB4JyxcbiAgICAgICAgb2JqZWN0Rml0OiAnY29udGFpbicsXG4gICAgICAgIGRpc3BsYXk6ICdibG9jaycsXG4gICAgICAgIGJvcmRlcjogJzFweCBzb2xpZCAjZTBlMGUwJyxcbiAgICAgICAgYm9yZGVyUmFkaXVzOiAnNHB4JyxcbiAgICAgICAgbWFyZ2luVG9wOiAnNHB4JyxcbiAgICAgIH19XG4gICAgLz5cbiAgKVxufVxuXG5leHBvcnQgZGVmYXVsdCBJbWFnZVByZXZpZXdcbiIsImltcG9ydCBSZWFjdCBmcm9tICdyZWFjdCdcblxuY29uc3QgQXR0cmlidXRlc1Nob3cgPSAoeyByZWNvcmQsIHByb3BlcnR5IH06IGFueSkgPT4ge1xuICBjb25zdCBwYXJhbXM6IFJlY29yZDxzdHJpbmcsIGFueT4gPSByZWNvcmQ/LnBhcmFtcyA/PyB7fVxuICBjb25zdCBwcmVmaXggPSBgJHtwcm9wZXJ0eS5wYXRofS5gXG5cbiAgLy8gcGFyYW1zIGFyZSBmbGF0OiBhdHRyaWJ1dGVzLjAuaWQsIGF0dHJpYnV0ZXMuMC5uYW1lLCBhdHRyaWJ1dGVzLjEubmFtZSwgZXRjLlxuICBjb25zdCBpbmRpY2VzID0gbmV3IFNldDxudW1iZXI+KClcbiAgT2JqZWN0LmtleXMocGFyYW1zKS5mb3JFYWNoKChrZXkpID0+IHtcbiAgICBpZiAoa2V5LnN0YXJ0c1dpdGgocHJlZml4KSkge1xuICAgICAgY29uc3QgaWR4ID0gcGFyc2VJbnQoa2V5LnNsaWNlKHByZWZpeC5sZW5ndGgpLnNwbGl0KCcuJylbMF0sIDEwKVxuICAgICAgaWYgKCFpc05hTihpZHgpKSBpbmRpY2VzLmFkZChpZHgpXG4gICAgfVxuICB9KVxuXG4gIGNvbnN0IGF0dHJzID0gQXJyYXkuZnJvbShpbmRpY2VzKVxuICAgIC5zb3J0KChhLCBiKSA9PiBhIC0gYilcbiAgICAubWFwKChpKSA9PiAoe1xuICAgICAgaWQ6IHBhcmFtc1tgJHtwcmVmaXh9JHtpfS5pZGBdIGFzIHN0cmluZyxcbiAgICAgIG5hbWU6IHBhcmFtc1tgJHtwcmVmaXh9JHtpfS5uYW1lYF0gYXMgc3RyaW5nLFxuICAgIH0pKVxuICAgIC5maWx0ZXIoKGEpID0+IGEubmFtZSlcblxuICBpZiAoYXR0cnMubGVuZ3RoID09PSAwKSB7XG4gICAgcmV0dXJuIDxzcGFuIHN0eWxlPXt7IGNvbG9yOiAnIzk5OScgfX0+4oCUPC9zcGFuPlxuICB9XG5cbiAgcmV0dXJuIChcbiAgICA8ZGl2IHN0eWxlPXt7IGRpc3BsYXk6ICdmbGV4JywgZmxleFdyYXA6ICd3cmFwJywgZ2FwOiAnNnB4JywgbWFyZ2luVG9wOiAnNHB4JyB9fT5cbiAgICAgIHthdHRycy5tYXAoKGF0dHIsIGkpID0+IChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICBrZXk9e2F0dHIuaWQgPz8gaX1cbiAgICAgICAgICBzdHlsZT17e1xuICAgICAgICAgICAgZGlzcGxheTogJ2lubGluZS1ibG9jaycsXG4gICAgICAgICAgICBwYWRkaW5nOiAnMnB4IDEwcHgnLFxuICAgICAgICAgICAgYmFja2dyb3VuZDogJyNmMGY0ZmYnLFxuICAgICAgICAgICAgYm9yZGVyOiAnMXB4IHNvbGlkICNjN2Q0ZjAnLFxuICAgICAgICAgICAgYm9yZGVyUmFkaXVzOiAnMTJweCcsXG4gICAgICAgICAgICBmb250U2l6ZTogJzEzcHgnLFxuICAgICAgICAgICAgY29sb3I6ICcjMmQ0YThhJyxcbiAgICAgICAgICB9fVxuICAgICAgICA+XG4gICAgICAgICAge2F0dHIubmFtZX1cbiAgICAgICAgPC9zcGFuPlxuICAgICAgKSl9XG4gICAgPC9kaXY+XG4gIClcbn1cblxuZXhwb3J0IGRlZmF1bHQgQXR0cmlidXRlc1Nob3dcbiIsImltcG9ydCBSZWFjdCBmcm9tICdyZWFjdCdcblxuY29uc3QgSW5ncmVkaWVudHNTaG93ID0gKHsgcmVjb3JkLCBwcm9wZXJ0eSB9OiBhbnkpID0+IHtcbiAgY29uc3QgcmF3ID0gcmVjb3JkPy5wYXJhbXM/Lltwcm9wZXJ0eS5wYXRoXVxuXG4gIGxldCBpdGVtczogc3RyaW5nW10gPSBbXVxuICB0cnkge1xuICAgIGNvbnN0IHBhcnNlZCA9IHR5cGVvZiByYXcgPT09ICdzdHJpbmcnID8gSlNPTi5wYXJzZShyYXcpIDogcmF3XG4gICAgaWYgKEFycmF5LmlzQXJyYXkocGFyc2VkKSkge1xuICAgICAgaXRlbXMgPSBwYXJzZWQuZmlsdGVyKCh2OiBhbnkpID0+IHR5cGVvZiB2ID09PSAnc3RyaW5nJylcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiA8c3BhbiBzdHlsZT17eyBjb2xvcjogJyM5OTknIH19PuKAlDwvc3Bhbj5cbiAgfVxuXG4gIGlmIChpdGVtcy5sZW5ndGggPT09IDApIHtcbiAgICByZXR1cm4gPHNwYW4gc3R5bGU9e3sgY29sb3I6ICcjOTk5JyB9fT7igJQ8L3NwYW4+XG4gIH1cblxuICByZXR1cm4gPHNwYW4+e2l0ZW1zLmpvaW4oJywgJyl9PC9zcGFuPlxufVxuXG5leHBvcnQgZGVmYXVsdCBJbmdyZWRpZW50c1Nob3dcbiIsImltcG9ydCBSZWFjdCwgeyB1c2VDYWxsYmFjaywgdXNlRWZmZWN0LCB1c2VNZW1vLCB1c2VTdGF0ZSB9IGZyb20gJ3JlYWN0J1xuaW1wb3J0IHsgQXBpQ2xpZW50IH0gZnJvbSAnYWRtaW5qcydcblxuLy8gSG9tZSBwYWdlIG9mIHRoZSBhZG1pbiBwYW5lbCAoc3BlYyAwMjMpLiBEYXRhIGNvbWVzIGZyb20gQWRtaW5EYXNoYm9hcmRTZXJ2aWNlXG4vLyB0aHJvdWdoIHRoZSBBZG1pbkpTIGRhc2hib2FyZCBoYW5kbGVyOyBzaGFwZXMgYXJlIGluIGRhc2hib2FyZC9kYXNoYm9hcmQudHlwZXMudHMuXG5cbmNvbnN0IGFwaSA9IG5ldyBBcGlDbGllbnQoKVxuY29uc3QgUk9PVCA9ICcvYWRtaW4nXG5cbmNvbnN0IFNUQVRVUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgc3VjY2VzczogJ9Cj0YHQv9C10YjQvdC+JyxcbiAgZmFpbGVkOiAn0J7RiNC40LHQutCwJyxcbiAgcGFydGlhbF9mYWlsZWQ6ICfQp9Cw0YHRgtC40YfQvdC+JyxcbiAgcnVubmluZzogJ9CS0YvQv9C+0LvQvdGP0LXRgtGB0Y8nLFxuICBzdGFsZTogJ9Cd0LXRgiDQvtGC0LLQtdGC0LAnLFxufVxuY29uc3QgVE9ORTogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgb2s6ICcjMGY4YTRmJywgd2FybjogJyNhODY0MDAnLCBiYWQ6ICcjYzIwMDEyJywgaW5mbzogJyMzMDQwZDYnLCBtdXRlZDogJyM5YTliYjMnLFxufVxuY29uc3QgU1RBVFVTX1RPTkU6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIHN1Y2Nlc3M6ICdvaycsIGZhaWxlZDogJ2JhZCcsIHBhcnRpYWxfZmFpbGVkOiAnd2FybicsIHJ1bm5pbmc6ICdpbmZvJywgc3RhbGU6ICdiYWQnLFxufVxuXG5jb25zdCBDU1MgPSBgXG4uc21ke3BhZGRpbmc6MjhweCAzMnB4IDQ4cHg7bWF4LXdpZHRoOjE0MDBweDtmb250OjE1cHgvMS41IFJvYm90byxzeXN0ZW0tdWksc2Fucy1zZXJpZjtjb2xvcjojMWMxYzM4fVxuLnNtZCAqe2JveC1zaXppbmc6Ym9yZGVyLWJveDttaW4td2lkdGg6MH1cbi5zbWQtaGVhZHtkaXNwbGF5OmZsZXg7ZmxleC13cmFwOndyYXA7Z2FwOjE2cHg7YWxpZ24taXRlbXM6ZmxleC1lbmQ7anVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47bWFyZ2luLWJvdHRvbToyMHB4fVxuLnNtZC1oZWFkIGgye2ZvbnQtc2l6ZTozMHB4O2ZvbnQtd2VpZ2h0OjMwMDttYXJnaW46MDtsaW5lLWhlaWdodDoxLjE1fVxuLnNtZC1oZWFkIHB7bWFyZ2luOjZweCAwIDA7Y29sb3I6IzZjNmM4YTtmb250LXNpemU6MTRweH1cbi5zbWQtY3Rse2Rpc3BsYXk6ZmxleDtnYXA6MTBweDtmbGV4LXdyYXA6d3JhcH1cbi5zbWQgc2VsZWN0LC5zbWQgYnV0dG9ue2ZvbnQ6aW5oZXJpdDtmb250LXNpemU6MTRweDtoZWlnaHQ6NDBweDtib3JkZXI6MXB4IHNvbGlkICNlMWUxZWE7YmFja2dyb3VuZDojZmZmO2NvbG9yOiMxYzFjMzg7Ym9yZGVyLXJhZGl1czo0cHg7cGFkZGluZzowIDEycHh9XG4uc21kIGJ1dHRvbntiYWNrZ3JvdW5kOiMzMDQwZDY7Y29sb3I6I2ZmZjtib3JkZXItY29sb3I6IzMwNDBkNjtjdXJzb3I6cG9pbnRlcn1cbi5zbWQgYnV0dG9uOmRpc2FibGVke29wYWNpdHk6LjY7Y3Vyc29yOmRlZmF1bHR9XG4uc21kIHNlbGVjdDpmb2N1cy12aXNpYmxlLC5zbWQgYnV0dG9uOmZvY3VzLXZpc2libGV7b3V0bGluZToycHggc29saWQgIzMwNDBkNjtvdXRsaW5lLW9mZnNldDoycHh9XG4uc21kLWFsZXJ0e2JhY2tncm91bmQ6I2ZkZThlYTtib3JkZXI6MXB4IHNvbGlkICNmM2I1YmM7cGFkZGluZzoxMnB4IDE2cHg7Ym9yZGVyLXJhZGl1czo0cHg7bWFyZ2luLWJvdHRvbToxMnB4O2ZvbnQtc2l6ZToxNHB4fVxuLnNtZC1hbGVydCBie2NvbG9yOiNjMjAwMTJ9XG4uc21kLWtwaXN7ZGlzcGxheTpncmlkO2dyaWQtdGVtcGxhdGUtY29sdW1uczpyZXBlYXQoYXV0by1maWxsLG1pbm1heCgyMTBweCwxZnIpKTtnYXA6MTZweDttYXJnaW46MjBweCAwIDI0cHh9XG4uc21kLWNhcmR7YmFja2dyb3VuZDojZmZmO2JvcmRlcjoxcHggc29saWQgI2VlZWVlZjtib3JkZXItcmFkaXVzOjRweDtib3gtc2hhZG93OjAgMXB4IDZweCByZ2JhKDU2LDU2LDEyMCwuMDYpfVxuLnNtZC1re3BhZGRpbmc6MTZweCAxOHB4fVxuLnNtZC1rIC5se2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGF9XG4uc21kLWsgLnZ7Zm9udC1zaXplOjMwcHg7Zm9udC13ZWlnaHQ6MzAwO2xpbmUtaGVpZ2h0OjEuMjttYXJnaW46NHB4IDB9XG4uc21kLWsgLnN7Zm9udC1zaXplOjEzcHg7Y29sb3I6IzZjNmM4YX1cbi5zbWQtYmFye2hlaWdodDo2cHg7Ym9yZGVyLXJhZGl1czozcHg7YmFja2dyb3VuZDojZWVlZWVmO292ZXJmbG93OmhpZGRlbjttYXJnaW4tdG9wOjhweDtkaXNwbGF5OmZsZXh9XG4uc21kLXJvd3tkaXNwbGF5OmdyaWQ7Z3JpZC10ZW1wbGF0ZS1jb2x1bW5zOm1pbm1heCgwLDEuN2ZyKSBtaW5tYXgoMCwxZnIpO2dhcDoxNnB4O21hcmdpbi1ib3R0b206MjRweH1cbi5zbWQtY2FyZD5oM3tmb250LXNpemU6MTZweDtmb250LXdlaWdodDo1MDA7bWFyZ2luOjA7cGFkZGluZzoxNHB4IDIwcHg7Ym9yZGVyLWJvdHRvbToxcHggc29saWQgI2VlZWVlZjtkaXNwbGF5OmZsZXg7anVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47YWxpZ24taXRlbXM6Y2VudGVyO2dhcDoxMnB4O2ZsZXgtd3JhcDp3cmFwfVxuLnNtZC1jYXJkPmgzIHNtYWxse2ZvbnQtd2VpZ2h0OjQwMDtjb2xvcjojNmM2YzhhO2ZvbnQtc2l6ZToxM3B4fVxuLnNtZC1zY3JvbGx7b3ZlcmZsb3cteDphdXRvfVxuLnNtZCB0YWJsZXt3aWR0aDoxMDAlO2JvcmRlci1jb2xsYXBzZTpjb2xsYXBzZTtmb250LXNpemU6MTRweH1cbi5zbWQgdGh7dGV4dC1hbGlnbjpsZWZ0O2ZvbnQtd2VpZ2h0OjUwMDtjb2xvcjojNmM2YzhhO2ZvbnQtc2l6ZToxM3B4O3BhZGRpbmc6MTBweCAxMnB4O2JvcmRlci1ib3R0b206MXB4IHNvbGlkICNlZWVlZWY7d2hpdGUtc3BhY2U6bm93cmFwfVxuLnNtZCB0ZHtwYWRkaW5nOjEwcHggMTJweDtib3JkZXItYm90dG9tOjFweCBzb2xpZCAjZWVlZWVmO3ZlcnRpY2FsLWFsaWduOnRvcH1cbi5zbWQgdHI6bGFzdC1jaGlsZCB0ZHtib3JkZXItYm90dG9tOjB9XG4uc21kIC5ue3RleHQtYWxpZ246cmlnaHQ7Zm9udC12YXJpYW50LW51bWVyaWM6dGFidWxhci1udW1zfVxuLnNtZC10YWd7ZGlzcGxheTppbmxpbmUtYmxvY2s7Zm9udC1zaXplOjEycHg7Zm9udC13ZWlnaHQ6NTAwO3BhZGRpbmc6MnB4IDhweDtib3JkZXItcmFkaXVzOjEwcHg7d2hpdGUtc3BhY2U6bm93cmFwfVxuLnNtZC1mcmVzaHttYXJnaW46MDtwYWRkaW5nOjA7bGlzdC1zdHlsZTpub25lfVxuLnNtZC1mcmVzaCBsaXtkaXNwbGF5OmdyaWQ7Z3JpZC10ZW1wbGF0ZS1jb2x1bW5zOm1pbm1heCgwLDFmcikgYXV0bztnYXA6MnB4IDEycHg7cGFkZGluZzoxMXB4IDIwcHg7Ym9yZGVyLWJvdHRvbToxcHggc29saWQgI2VlZWVlZn1cbi5zbWQtZnJlc2ggbGk6bGFzdC1jaGlsZHtib3JkZXItYm90dG9tOjB9XG4uc21kLW11dGV7Zm9udC1zaXplOjEzcHg7Y29sb3I6IzZjNmM4YX1cbi5zbWQtZG90e2Rpc3BsYXk6aW5saW5lLWJsb2NrO3dpZHRoOjhweDtoZWlnaHQ6OHB4O2JvcmRlci1yYWRpdXM6NTAlO21hcmdpbi1yaWdodDo2cHg7dmVydGljYWwtYWxpZ246MXB4fVxuLnNtZC1jaGFydHtkaXNwbGF5OmZsZXg7YWxpZ24taXRlbXM6ZmxleC1lbmQ7Z2FwOjZweDtoZWlnaHQ6MTIwcHg7cGFkZGluZzoxNnB4IDIwcHggNHB4fVxuLnNtZC1jaGFydD5kaXZ7ZmxleDoxO2Rpc3BsYXk6ZmxleDtmbGV4LWRpcmVjdGlvbjpjb2x1bW4tcmV2ZXJzZTtnYXA6MnB4O2hlaWdodDoxMDAlfVxuLnNtZC1jaGFydCBzcGFue2Rpc3BsYXk6YmxvY2s7Ym9yZGVyLXJhZGl1czoycHggMnB4IDAgMH1cbi5zbWQtZGF5c3tkaXNwbGF5OmZsZXg7Z2FwOjZweDtwYWRkaW5nOjAgMjBweCAxMnB4O2ZvbnQtc2l6ZToxMXB4O2NvbG9yOiM2YzZjOGF9XG4uc21kLWRheXMgc3BhbntmbGV4OjE7dGV4dC1hbGlnbjpjZW50ZXJ9XG4uc21kLWxlZ3tkaXNwbGF5OmZsZXg7Z2FwOjE0cHg7Zm9udC1zaXplOjEzcHg7Y29sb3I6IzZjNmM4YTtmb250LXdlaWdodDo0MDB9XG4uc21kLWZpbHRlcnN7ZGlzcGxheTpmbGV4O2dhcDo4cHg7ZmxleC13cmFwOndyYXB9XG4uc21kLWZpbHRlcnMgc2VsZWN0e2hlaWdodDozNHB4O2ZvbnQtc2l6ZToxM3B4fVxuLnNtZC1lcnJ7Y29sb3I6I2MyMDAxMjtmb250LXNpemU6MTNweDttYXJnaW4tdG9wOjRweDtvdmVyZmxvdy13cmFwOmFueXdoZXJlfVxuLnNtZC1mb290e3BhZGRpbmc6MTJweCAyMHB4O2JvcmRlci10b3A6MXB4IHNvbGlkICNlZWVlZWY7ZGlzcGxheTpmbGV4O2p1c3RpZnktY29udGVudDpzcGFjZS1iZXR3ZWVuO2ZsZXgtd3JhcDp3cmFwO2dhcDo4cHg7Zm9udC1zaXplOjEzcHg7Y29sb3I6IzZjNmM4YX1cbi5zbWQgYXtjb2xvcjojMzA0MGQ2fVxuQG1lZGlhKG1heC13aWR0aDoxMDAwcHgpey5zbWQtcm93e2dyaWQtdGVtcGxhdGUtY29sdW1uczptaW5tYXgoMCwxZnIpfX1cbkBtZWRpYShtYXgtd2lkdGg6NzAwcHgpey5zbWR7cGFkZGluZzoyMHB4IDE2cHggNDBweH19XG5gXG5cbmNvbnN0IGR0ID0gKGlzbzogc3RyaW5nIHwgbnVsbCkgPT5cbiAgaXNvXG4gICAgPyBuZXcgRGF0ZShpc28pLnRvTG9jYWxlU3RyaW5nKCdydS1SVScsIHtcbiAgICAgICAgZGF5OiAnMi1kaWdpdCcsIG1vbnRoOiAnMi1kaWdpdCcsIHllYXI6ICdudW1lcmljJywgaG91cjogJzItZGlnaXQnLCBtaW51dGU6ICcyLWRpZ2l0JyxcbiAgICAgIH0pXG4gICAgOiAn4oCUJ1xuXG5jb25zdCBkdFNob3J0ID0gKGlzbzogc3RyaW5nIHwgbnVsbCkgPT5cbiAgaXNvXG4gICAgPyBuZXcgRGF0ZShpc28pLnRvTG9jYWxlU3RyaW5nKCdydS1SVScsIHtcbiAgICAgICAgZGF5OiAnMi1kaWdpdCcsIG1vbnRoOiAnMi1kaWdpdCcsIHllYXI6ICcyLWRpZ2l0JywgaG91cjogJzItZGlnaXQnLCBtaW51dGU6ICcyLWRpZ2l0JyxcbiAgICAgIH0pXG4gICAgOiAn4oCUJ1xuXG5jb25zdCBDSVRZX1JPV1MgPSAxMFxuXG5mdW5jdGlvbiBhZ28oaXNvOiBzdHJpbmcgfCBudWxsKTogc3RyaW5nIHtcbiAgaWYgKCFpc28pIHJldHVybiAn0L3QtSDQt9Cw0L/Rg9GB0LrQsNC70L7RgdGMJ1xuICBjb25zdCBtaW4gPSBNYXRoLnJvdW5kKChEYXRlLm5vdygpIC0gbmV3IERhdGUoaXNvKS5nZXRUaW1lKCkpIC8gNjAwMDApXG4gIGlmIChtaW4gPCAxKSByZXR1cm4gJ9GC0L7Qu9GM0LrQviDRh9GC0L4nXG4gIGlmIChtaW4gPCA2MCkgcmV0dXJuIGAke21pbn0g0LzQuNC9INC90LDQt9Cw0LRgXG4gIGNvbnN0IGggPSBNYXRoLnJvdW5kKG1pbiAvIDYwKVxuICBpZiAoaCA8IDQ4KSByZXR1cm4gYCR7aH0g0Ycg0L3QsNC30LDQtGBcbiAgcmV0dXJuIGAke01hdGgucm91bmQoaCAvIDI0KX0g0LTQvSDQvdCw0LfQsNC0YFxufVxuXG5mdW5jdGlvbiBkdXJhdGlvbihtczogbnVtYmVyIHwgbnVsbCk6IHN0cmluZyB7XG4gIGlmIChtcyA9PT0gbnVsbCkgcmV0dXJuICfigJQnXG4gIGNvbnN0IHMgPSBNYXRoLnJvdW5kKG1zIC8gMTAwMClcbiAgaWYgKHMgPCA2MCkgcmV0dXJuIGAke3N9INGBYFxuICBjb25zdCBtID0gTWF0aC5mbG9vcihzIC8gNjApXG4gIGlmIChtIDwgNjApIHJldHVybiBgJHttfSDQvNC40L0gJHtTdHJpbmcocyAlIDYwKS5wYWRTdGFydCgyLCAnMCcpfSDRgWBcbiAgcmV0dXJuIGAke01hdGguZmxvb3IobSAvIDYwKX0g0YcgJHtTdHJpbmcobSAlIDYwKS5wYWRTdGFydCgyLCAnMCcpfSDQvNC40L1gXG59XG5cbmNvbnN0IFRhZyA9ICh7IHN0YXR1cyB9OiB7IHN0YXR1czogc3RyaW5nIH0pID0+IHtcbiAgY29uc3QgYyA9IFRPTkVbU1RBVFVTX1RPTkVbc3RhdHVzXSA/PyAnbXV0ZWQnXVxuICByZXR1cm4gKFxuICAgIDxzcGFuIGNsYXNzTmFtZT1cInNtZC10YWdcIiBzdHlsZT17eyBjb2xvcjogYywgYmFja2dyb3VuZDogYCR7Y30xYWAgfX0+XG4gICAgICB7U1RBVFVTW3N0YXR1c10gPz8gc3RhdHVzfVxuICAgIDwvc3Bhbj5cbiAgKVxufVxuXG5jb25zdCBqb2JMaW5rID0gKGlkOiBzdHJpbmcpID0+IGAke1JPT1R9L3Jlc291cmNlcy9pbXBvcnRfam9icy9yZWNvcmRzLyR7aWR9L3Nob3dgXG5cbmNvbnN0IERhc2hib2FyZCA9ICgpID0+IHtcbiAgY29uc3QgW2RhdGEsIHNldERhdGFdID0gdXNlU3RhdGU8YW55PihudWxsKVxuICBjb25zdCBbZXJyb3IsIHNldEVycm9yXSA9IHVzZVN0YXRlPHN0cmluZyB8IG51bGw+KG51bGwpXG4gIGNvbnN0IFtsb2FkaW5nLCBzZXRMb2FkaW5nXSA9IHVzZVN0YXRlKGZhbHNlKVxuICBjb25zdCBbYnIsIHNldEJyXSA9IHVzZVN0YXRlKCcnKVxuICBjb25zdCBbdGFyZ2V0LCBzZXRUYXJnZXRdID0gdXNlU3RhdGUoJycpXG4gIGNvbnN0IFtmVHlwZSwgc2V0RlR5cGVdID0gdXNlU3RhdGUoJycpXG4gIGNvbnN0IFtmU3RhdHVzLCBzZXRGU3RhdHVzXSA9IHVzZVN0YXRlKCcnKVxuICBjb25zdCBbYWxsQ2l0aWVzLCBzZXRBbGxDaXRpZXNdID0gdXNlU3RhdGUoZmFsc2UpXG5cbiAgY29uc3QgbG9hZCA9IHVzZUNhbGxiYWNrKCgpID0+IHtcbiAgICBzZXRMb2FkaW5nKHRydWUpXG4gICAgc2V0RXJyb3IobnVsbClcbiAgICBhcGlcbiAgICAgIC5nZXREYXNoYm9hcmQoeyBwYXJhbXM6IHsgLi4uKGJyID8geyBiciB9IDoge30pLCAuLi4odGFyZ2V0ID8geyB0YXJnZXQgfSA6IHt9KSB9IH0pXG4gICAgICAudGhlbigocmVzOiBhbnkpID0+IHNldERhdGEocmVzLmRhdGEpKVxuICAgICAgLmNhdGNoKChlOiBhbnkpID0+IHNldEVycm9yKGU/Lm1lc3NhZ2UgPz8gJ9Cd0LUg0YPQtNCw0LvQvtGB0Ywg0LfQsNCz0YDRg9C30LjRgtGMINC00LDQvdC90YvQtScpKVxuICAgICAgLmZpbmFsbHkoKCkgPT4gc2V0TG9hZGluZyhmYWxzZSkpXG4gIH0sIFticiwgdGFyZ2V0XSlcblxuICB1c2VFZmZlY3QobG9hZCwgW2xvYWRdKVxuXG4gIGNvbnN0IGhpc3RvcnkgPSB1c2VNZW1vKFxuICAgICgpID0+XG4gICAgICAoZGF0YT8uaGlzdG9yeSA/PyBbXSkuZmlsdGVyKFxuICAgICAgICAoaDogYW55KSA9PlxuICAgICAgICAgICghZlR5cGUgfHwgaC5qb2JUeXBlID09PSBmVHlwZSkgJiZcbiAgICAgICAgICAoIWZTdGF0dXMgfHwgKGZTdGF0dXMgPT09ICdzdGFsZScgPyBoLnN0YWxlIDogaC5zdGF0dXMgPT09IGZTdGF0dXMgJiYgIWguc3RhbGUpKSxcbiAgICAgICksXG4gICAgW2RhdGEsIGZUeXBlLCBmU3RhdHVzXSxcbiAgKVxuXG4gIGlmICghZGF0YSkge1xuICAgIHJldHVybiAoXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZFwiPlxuICAgICAgICA8c3R5bGU+e0NTU308L3N0eWxlPlxuICAgICAgICA8cCBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPntlcnJvciA/IGDQntGI0LjQsdC60LA6ICR7ZXJyb3J9YCA6ICfQl9Cw0LPRgNGD0LbQsNGOINC00LDQvdC90YvQteKApid9PC9wPlxuICAgICAgICB7ZXJyb3IgJiYgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgb25DbGljaz17bG9hZH0+0J/QvtCy0YLQvtGA0LjRgtGMPC9idXR0b24+fVxuICAgICAgPC9kaXY+XG4gICAgKVxuICB9XG5cbiAgY29uc3QgY2hhcnRNYXggPSBNYXRoLm1heCgxLCAuLi5kYXRhLmNoYXJ0Lm1hcCgoYzogYW55KSA9PiBjLnN1Y2Nlc3MgKyBjLnBhcnRpYWwgKyBjLmZhaWxlZCArIGMucnVubmluZykpXG5cbiAgcmV0dXJuIChcbiAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZFwiPlxuICAgICAgPHN0eWxlPntDU1N9PC9zdHlsZT5cblxuICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtaGVhZFwiPlxuICAgICAgICA8ZGl2PlxuICAgICAgICAgIDxoMj57ZGF0YS5oZWFkbGluZX08L2gyPlxuICAgICAgICAgIDxwPtCh0L7RgdGC0L7Rj9C90LjQtSDQvdCwIHtkdChkYXRhLmdlbmVyYXRlZEF0KX17ZXJyb3IgPyBgIMK3INC90LUg0YPQtNCw0LvQvtGB0Ywg0L7QsdC90L7QstC40YLRjDogJHtlcnJvcn1gIDogJyd9PC9wPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtY3RsXCI+XG4gICAgICAgICAgPHNlbGVjdCBpZD1cInNtZC1jaXR5XCIgYXJpYS1sYWJlbD1cItCT0L7RgNC+0LRcIiB2YWx1ZT17YnJ9IG9uQ2hhbmdlPXsoZSkgPT4gc2V0QnIoZS50YXJnZXQudmFsdWUpfT5cbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJcIj7QktGB0LUg0LPQvtGA0L7QtNCwICh7ZGF0YS5jaXR5T3B0aW9ucy5sZW5ndGh9KTwvb3B0aW9uPlxuICAgICAgICAgICAge2RhdGEuY2l0eU9wdGlvbnMubWFwKChjOiBhbnkpID0+IChcbiAgICAgICAgICAgICAgPG9wdGlvbiBrZXk9e2MuYnJ9IHZhbHVlPXtjLmJyfT57Yy5uYW1lfTwvb3B0aW9uPlxuICAgICAgICAgICAgKSl9XG4gICAgICAgICAgPC9zZWxlY3Q+XG4gICAgICAgICAgPHNlbGVjdCBpZD1cInNtZC10YXJnZXRcIiBhcmlhLWxhYmVsPVwi0J/Qu9C+0YnQsNC00LrQsFwiIHZhbHVlPXt0YXJnZXR9IG9uQ2hhbmdlPXsoZSkgPT4gc2V0VGFyZ2V0KGUudGFyZ2V0LnZhbHVlKX0+XG4gICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwiXCI+V0VCICsgQVBQPC9vcHRpb24+XG4gICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwiV0VCXCI+V0VCPC9vcHRpb24+XG4gICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwiQVBQXCI+QVBQPC9vcHRpb24+XG4gICAgICAgICAgPC9zZWxlY3Q+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgb25DbGljaz17bG9hZH0gZGlzYWJsZWQ9e2xvYWRpbmd9Pntsb2FkaW5nID8gJ9Ce0LHQvdC+0LLQu9GP0Y7igKYnIDogJ9Ce0LHQvdC+0LLQuNGC0YwnfTwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuXG4gICAgICB7ZGF0YS5hbGVydHMubWFwKChhOiBhbnkpID0+IChcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtYWxlcnRcIiByb2xlPVwic3RhdHVzXCIga2V5PXthLmpvYklkfT5cbiAgICAgICAgICA8Yj57YS5sYWJlbH06IHthLnN0YXR1cyA9PT0gJ3N0YWxlJyA/ICfQt9Cw0L/Rg9GB0Log0LfQsNCy0LjRgScgOiBhLnN0YXR1cyA9PT0gJ2ZhaWxlZCcgPyAn0L/QvtGB0LvQtdC00L3QuNC5INC30LDQv9GD0YHQuiDRgSDQvtGI0LjQsdC60L7QuScgOiAn0L/QvtGB0LvQtdC00L3QuNC5INC30LDQv9GD0YHQuiDQt9Cw0LLQtdGA0YjQuNC70YHRjyDRh9Cw0YHRgtC40YfQvdC+J308L2I+XG4gICAgICAgICAgeycgJ317ZHQoYS5zdGFydGVkQXQpfXthLmVycm9yID8gYCDigJQgJHthLmVycm9yfWAgOiAnJ30uIDxhIGhyZWY9e2pvYkxpbmsoYS5qb2JJZCl9PtCf0L7QtNGA0L7QsdC90LXQtTwvYT5cbiAgICAgICAgPC9kaXY+XG4gICAgICApKX1cblxuICAgICAgPHNlY3Rpb24gY2xhc3NOYW1lPVwic21kLWtwaXNcIj5cbiAgICAgICAge2RhdGEua3Bpcy5tYXAoKGs6IGFueSkgPT4gKFxuICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWNhcmQgc21kLWtcIiBrZXk9e2sua2V5fT5cbiAgICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwibFwiPntrLmxhYmVsfTwvZGl2PlxuICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJ2XCIgc3R5bGU9e2sudG9uZSAmJiBrLnRvbmUgIT09ICdtdXRlZCcgPyB7IGNvbG9yOiBUT05FW2sudG9uZV0gfSA6IHVuZGVmaW5lZH0+e2sudmFsdWV9PC9kaXY+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNcIj57ay5ub3RlfTwvZGl2PlxuICAgICAgICAgICAge2suYmFyICYmIChcbiAgICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtYmFyXCI+XG4gICAgICAgICAgICAgICAge2suYmFyLm1hcCgoYjogYW55LCBpOiBudW1iZXIpID0+IChcbiAgICAgICAgICAgICAgICAgIDxzcGFuIGtleT17aX0gc3R5bGU9e3sgd2lkdGg6IGAke2IucGN0fSVgLCBiYWNrZ3JvdW5kOiBUT05FW2IudG9uZV0gfX0gLz5cbiAgICAgICAgICAgICAgICApKX1cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICApfVxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICApKX1cbiAgICAgIDwvc2VjdGlvbj5cblxuICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtcm93XCI+XG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWNhcmRcIj5cbiAgICAgICAgICA8aDM+0JTQsNC90L3Ri9C1INC/0L4g0LPQvtGA0L7QtNCw0LwgPHNtYWxsPtC/0L7Qt9C40YbQuNC4IHt0YXJnZXQgfHwgJ1dFQiArIEFQUCd9PC9zbWFsbD48L2gzPlxuICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLXNjcm9sbFwiPlxuICAgICAgICAgICAgPHRhYmxlPlxuICAgICAgICAgICAgICA8dGhlYWQ+XG4gICAgICAgICAgICAgICAgPHRyPlxuICAgICAgICAgICAgICAgICAgPHRoPtCT0L7RgNC+0LQ8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+0J/QvtC30LjRhtC40Lk8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+0J3QtdCy0LDQu9C40LTQvdGL0YU8L3RoPlxuICAgICAgICAgICAgICAgICAgPHRoIGNsYXNzTmFtZT1cIm5cIj7QndC10YIg0LIg0L3QsNC70LjRh9C40Lg8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+UkFHLCAlPC90aD5cbiAgICAgICAgICAgICAgICAgIDx0aCBjbGFzc05hbWU9XCJuXCI+0KHRgtGA0LDQvdC40YYg0YHQsNC50YLQsDwvdGg+PHRoPtCX0LDQs9GA0YPQttC10L3QvjwvdGg+XG4gICAgICAgICAgICAgICAgPC90cj5cbiAgICAgICAgICAgICAgPC90aGVhZD5cbiAgICAgICAgICAgICAgPHRib2R5PlxuICAgICAgICAgICAgICAgIHtkYXRhLmNpdGllcy5sZW5ndGggPT09IDAgJiYgKFxuICAgICAgICAgICAgICAgICAgPHRyPjx0ZCBjb2xTcGFuPXs3fSBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPtCT0L7RgNC+0LTQvtCyINC90LXRgiDigJQg0LfQsNC/0YPRgdGC0LjRgtC1INC40LzQv9C+0YDRgiDQs9C+0YDQvtC00L7QsjwvdGQ+PC90cj5cbiAgICAgICAgICAgICAgICApfVxuICAgICAgICAgICAgICAgIHsoYWxsQ2l0aWVzID8gZGF0YS5jaXRpZXMgOiBkYXRhLmNpdGllcy5zbGljZSgwLCBDSVRZX1JPV1MpKS5tYXAoKGM6IGFueSkgPT4gKFxuICAgICAgICAgICAgICAgICAgPHRyIGtleT17Yy5icn0+XG4gICAgICAgICAgICAgICAgICAgIDx0ZD57Yy5uYW1lfXshYy5pc0FjdGl2ZSAmJiA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPiAo0L7RgtC60LvRjtGH0ZHQvSk8L3NwYW4+fTwvdGQ+XG4gICAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCI+e2MucG9zaXRpb25zLnRvTG9jYWxlU3RyaW5nKCdydS1SVScpfTwvdGQ+XG4gICAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCIgc3R5bGU9e2MuaW52YWxpZCA/IHsgY29sb3I6IFRPTkUuYmFkIH0gOiB1bmRlZmluZWR9PntjLmludmFsaWR9PC90ZD5cbiAgICAgICAgICAgICAgICAgICAgPHRkIGNsYXNzTmFtZT1cIm5cIj57Yy51bmF2YWlsYWJsZX08L3RkPlxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiIHN0eWxlPXt7IGNvbG9yOiBjLnJhZ1BjdCA9PT0gbnVsbCA/IHVuZGVmaW5lZCA6IFRPTkVbYy5yYWdQY3QgPj0gMTAwID8gJ29rJyA6IGMucmFnUGN0ID49IDkwID8gJ3dhcm4nIDogJ2JhZCddIH19PlxuICAgICAgICAgICAgICAgICAgICAgIHtjLnJhZ1BjdCA9PT0gbnVsbCA/ICfigJQnIDogYy5yYWdQY3QudG9Mb2NhbGVTdHJpbmcoJ3J1LVJVJyl9XG4gICAgICAgICAgICAgICAgICAgIDwvdGQ+XG4gICAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCIgc3R5bGU9e2Muc2l0ZVBhZ2VzID8gdW5kZWZpbmVkIDogeyBjb2xvcjogVE9ORS53YXJuIH19PntjLnNpdGVQYWdlcyB8fCAn0L3QtdGCJ308L3RkPlxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwic21kLW11dGVcIiBzdHlsZT17eyB3aGl0ZVNwYWNlOiAnbm93cmFwJyB9fT57ZHRTaG9ydChjLmxhc3RJbXBvcnRlZCl9PC90ZD5cbiAgICAgICAgICAgICAgICAgIDwvdHI+XG4gICAgICAgICAgICAgICAgKSl9XG4gICAgICAgICAgICAgIDwvdGJvZHk+XG4gICAgICAgICAgICA8L3RhYmxlPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICAgIHtkYXRhLmNpdGllcy5sZW5ndGggPiBDSVRZX1JPV1MgJiYgKFxuICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtZm9vdFwiPlxuICAgICAgICAgICAgICA8c3Bhbj57YWxsQ2l0aWVzID8gYNCS0YHQtSAke2RhdGEuY2l0aWVzLmxlbmd0aH1gIDogYNCf0LXRgNCy0YvQtSAke0NJVFlfUk9XU30g0LjQtyAke2RhdGEuY2l0aWVzLmxlbmd0aH1gfSwg0L/RgNC+0LHQu9C10LzQvdGL0LUg0YHQstC10YDRhdGDPC9zcGFuPlxuICAgICAgICAgICAgICA8YSBocmVmPVwiI1wiIG9uQ2xpY2s9eyhlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgc2V0QWxsQ2l0aWVzKCFhbGxDaXRpZXMpIH19PlxuICAgICAgICAgICAgICAgIHthbGxDaXRpZXMgPyAn0KHQstC10YDQvdGD0YLRjCcgOiAn0J/QvtC60LDQt9Cw0YLRjCDQstGB0LUnfVxuICAgICAgICAgICAgICA8L2E+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICApfVxuICAgICAgICA8L2Rpdj5cblxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jYXJkXCI+XG4gICAgICAgICAgPGgzPtCh0LLQtdC20LXRgdGC0Ywg0LTQsNC90L3Ri9GFIDxzbWFsbD7Qv9C+0YHQu9C10LTQvdC40Lkg0LfQsNC/0YPRgdC6PC9zbWFsbD48L2gzPlxuICAgICAgICAgIDx1bCBjbGFzc05hbWU9XCJzbWQtZnJlc2hcIj5cbiAgICAgICAgICAgIHtkYXRhLmZyZXNobmVzcy5tYXAoKGY6IGFueSkgPT4gKFxuICAgICAgICAgICAgICA8bGkga2V5PXtmLmpvYlR5cGV9PlxuICAgICAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FW2YudG9uZV0gfX0gLz57Zi5sYWJlbH08L3NwYW4+XG4gICAgICAgICAgICAgICAgPHNwYW4gY2xhc3NOYW1lPVwic21kLW11dGVcIiBzdHlsZT17eyB0ZXh0QWxpZ246ICdyaWdodCcgfX0+e2FnbyhmLmxhc3RSdW5BdCl9PC9zcGFuPlxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzTmFtZT1cInNtZC1tdXRlXCI+XG4gICAgICAgICAgICAgICAgICB7Zi5sYXN0U3RhdHVzID8gU1RBVFVTW2YubGFzdFN0YXR1c10gPz8gZi5sYXN0U3RhdHVzIDogJ9C30LDQv9C40YHQtdC5INC90LXRgid9XG4gICAgICAgICAgICAgICAgICB7Zi5sYXN0U3VjY2Vzc0F0ICYmIGYubGFzdFN0YXR1cyAhPT0gJ3N1Y2Nlc3MnID8gYCDCtyDRg9GB0L/QtdGI0L3QviAke2FnbyhmLmxhc3RTdWNjZXNzQXQpfWAgOiAnJ31cbiAgICAgICAgICAgICAgICA8L3NwYW4+XG4gICAgICAgICAgICAgIDwvbGk+XG4gICAgICAgICAgICApKX1cbiAgICAgICAgICA8L3VsPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jYXJkXCIgc3R5bGU9e3sgbWFyZ2luQm90dG9tOiAyNCB9fT5cbiAgICAgICAgPGgzPlxuICAgICAgICAgINCX0LDQv9GD0YHQutC4INC30LAgMTQg0LTQvdC10LlcbiAgICAgICAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbGVnXCI+XG4gICAgICAgICAgICA8c3Bhbj48c3BhbiBjbGFzc05hbWU9XCJzbWQtZG90XCIgc3R5bGU9e3sgYmFja2dyb3VuZDogVE9ORS5vayB9fSAvPtGD0YHQv9C10YjQvdC+PC9zcGFuPlxuICAgICAgICAgICAgPHNwYW4+PHNwYW4gY2xhc3NOYW1lPVwic21kLWRvdFwiIHN0eWxlPXt7IGJhY2tncm91bmQ6IFRPTkUud2FybiB9fSAvPtGH0LDRgdGC0LjRh9C90L48L3NwYW4+XG4gICAgICAgICAgICA8c3Bhbj48c3BhbiBjbGFzc05hbWU9XCJzbWQtZG90XCIgc3R5bGU9e3sgYmFja2dyb3VuZDogVE9ORS5iYWQgfX0gLz7QvtGI0LjQsdC60LA8L3NwYW4+XG4gICAgICAgICAgICA8c3Bhbj48c3BhbiBjbGFzc05hbWU9XCJzbWQtZG90XCIgc3R5bGU9e3sgYmFja2dyb3VuZDogVE9ORS5pbmZvIH19IC8+0LLRi9C/0L7Qu9C90Y/QtdGC0YHRjzwvc3Bhbj5cbiAgICAgICAgICA8L3NwYW4+XG4gICAgICAgIDwvaDM+XG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWNoYXJ0XCI+XG4gICAgICAgICAge2RhdGEuY2hhcnQubWFwKChjOiBhbnkpID0+IChcbiAgICAgICAgICAgIDxkaXYga2V5PXtjLmRheX0gdGl0bGU9e2Ake2MuZGF5fTogJHtjLnN1Y2Nlc3N9INGD0YHQv9C10YjQvdC+LCAke2MucGFydGlhbH0g0YfQsNGB0YLQuNGH0L3QviwgJHtjLmZhaWxlZH0g0L7RiNC40LHQvtC6YH0+XG4gICAgICAgICAgICAgIHtbW2Muc3VjY2VzcywgVE9ORS5va10sIFtjLnBhcnRpYWwsIFRPTkUud2Fybl0sIFtjLmZhaWxlZCwgVE9ORS5iYWRdLCBbYy5ydW5uaW5nLCBUT05FLmluZm9dXS5tYXAoXG4gICAgICAgICAgICAgICAgKFt2LCBjb2xvcl06IGFueSwgaTogbnVtYmVyKSA9PlxuICAgICAgICAgICAgICAgICAgdiA/IDxzcGFuIGtleT17aX0gc3R5bGU9e3sgaGVpZ2h0OiBgJHsodiAvIGNoYXJ0TWF4KSAqIDEwMH0lYCwgYmFja2dyb3VuZDogY29sb3IgfX0gLz4gOiBudWxsLFxuICAgICAgICAgICAgICApfVxuICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgKSl9XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1kYXlzXCI+e2RhdGEuY2hhcnQubWFwKChjOiBhbnkpID0+IDxzcGFuIGtleT17Yy5kYXl9PntjLmxhYmVsfTwvc3Bhbj4pfTwvZGl2PlxuICAgICAgPC9kaXY+XG5cbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWNhcmRcIj5cbiAgICAgICAgPGgzPlxuICAgICAgICAgINCY0YHRgtC+0YDQuNGPINC+0LHQvdC+0LLQu9C10L3QuNC5XG4gICAgICAgICAgPHNwYW4gY2xhc3NOYW1lPVwic21kLWZpbHRlcnNcIj5cbiAgICAgICAgICAgIDxzZWxlY3QgaWQ9XCJzbWQtZnR5cGVcIiBhcmlhLWxhYmVsPVwi0KLQuNC/XCIgdmFsdWU9e2ZUeXBlfSBvbkNoYW5nZT17KGUpID0+IHNldEZUeXBlKGUudGFyZ2V0LnZhbHVlKX0+XG4gICAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJcIj7QktGB0LUg0YLQuNC/0Ys8L29wdGlvbj5cbiAgICAgICAgICAgICAge2RhdGEuam9iVHlwZXMubWFwKCh0OiBhbnkpID0+IDxvcHRpb24ga2V5PXt0LnZhbHVlfSB2YWx1ZT17dC52YWx1ZX0+e3QubGFiZWx9PC9vcHRpb24+KX1cbiAgICAgICAgICAgIDwvc2VsZWN0PlxuICAgICAgICAgICAgPHNlbGVjdCBpZD1cInNtZC1mc3RhdHVzXCIgYXJpYS1sYWJlbD1cItCh0YLQsNGC0YPRgVwiIHZhbHVlPXtmU3RhdHVzfSBvbkNoYW5nZT17KGUpID0+IHNldEZTdGF0dXMoZS50YXJnZXQudmFsdWUpfT5cbiAgICAgICAgICAgICAgPG9wdGlvbiB2YWx1ZT1cIlwiPtCS0YHQtSDRgdGC0LDRgtGD0YHRizwvb3B0aW9uPlxuICAgICAgICAgICAgICB7T2JqZWN0LmVudHJpZXMoU1RBVFVTKS5tYXAoKFt2LCBsXSkgPT4gPG9wdGlvbiBrZXk9e3Z9IHZhbHVlPXt2fT57bH08L29wdGlvbj4pfVxuICAgICAgICAgICAgPC9zZWxlY3Q+XG4gICAgICAgICAgPC9zcGFuPlxuICAgICAgICA8L2gzPlxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1zY3JvbGxcIj5cbiAgICAgICAgICA8dGFibGU+XG4gICAgICAgICAgICA8dGhlYWQ+XG4gICAgICAgICAgICAgIDx0cj5cbiAgICAgICAgICAgICAgICA8dGg+0J3QsNGH0LDQu9C+PC90aD48dGg+0KLQuNC/PC90aD48dGg+0JPQvtGA0L7QtDwvdGg+PHRoPtCf0LvQvtGJ0LDQtNC60LA8L3RoPlxuICAgICAgICAgICAgICAgIDx0aD7QodGC0LDRgtGD0YE8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+0JTQu9C40YLQtdC70YzQvdC+0YHRgtGMPC90aD48dGg+0KDQtdC30YPQu9GM0YLQsNGCPC90aD5cbiAgICAgICAgICAgICAgPC90cj5cbiAgICAgICAgICAgIDwvdGhlYWQ+XG4gICAgICAgICAgICA8dGJvZHk+XG4gICAgICAgICAgICAgIHtoaXN0b3J5Lmxlbmd0aCA9PT0gMCAmJiAoXG4gICAgICAgICAgICAgICAgPHRyPjx0ZCBjb2xTcGFuPXs3fSBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPtCd0LXRgiDQt9Cw0L/Rg9GB0LrQvtCye2ZUeXBlIHx8IGZTdGF0dXMgPyAnINC/0L4g0YTQuNC70YzRgtGA0YMnIDogJyd9PC90ZD48L3RyPlxuICAgICAgICAgICAgICApfVxuICAgICAgICAgICAgICB7aGlzdG9yeS5tYXAoKGg6IGFueSkgPT4gKFxuICAgICAgICAgICAgICAgIDx0ciBrZXk9e2guaWR9PlxuICAgICAgICAgICAgICAgICAgPHRkIHN0eWxlPXt7IHdoaXRlU3BhY2U6ICdub3dyYXAnIH19PjxhIGhyZWY9e2pvYkxpbmsoaC5pZCl9PntkdChoLnN0YXJ0ZWRBdCl9PC9hPjwvdGQ+XG4gICAgICAgICAgICAgICAgICA8dGQ+e2gubGFiZWx9PC90ZD5cbiAgICAgICAgICAgICAgICAgIDx0ZD57aC5jaXR5fTwvdGQ+XG4gICAgICAgICAgICAgICAgICA8dGQ+e2gudGFyZ2V0fTwvdGQ+XG4gICAgICAgICAgICAgICAgICA8dGQ+PFRhZyBzdGF0dXM9e2guc3RhbGUgPyAnc3RhbGUnIDogaC5zdGF0dXN9IC8+PC90ZD5cbiAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCIgc3R5bGU9e3sgd2hpdGVTcGFjZTogJ25vd3JhcCcgfX0+e2R1cmF0aW9uKGguZHVyYXRpb25Ncyl9PC90ZD5cbiAgICAgICAgICAgICAgICAgIDx0ZD5cbiAgICAgICAgICAgICAgICAgICAgPHNwYW4gY2xhc3NOYW1lPVwic21kLW11dGVcIj57aC5zdW1tYXJ5IHx8ICfigJQnfTwvc3Bhbj5cbiAgICAgICAgICAgICAgICAgICAge2guZXJyb3IgJiYgPGRpdiBjbGFzc05hbWU9XCJzbWQtZXJyXCI+e2guZXJyb3IubGVuZ3RoID4gMzAwID8gYCR7aC5lcnJvci5zbGljZSgwLCAzMDApfeKApmAgOiBoLmVycm9yfTwvZGl2Pn1cbiAgICAgICAgICAgICAgICAgIDwvdGQ+XG4gICAgICAgICAgICAgICAgPC90cj5cbiAgICAgICAgICAgICAgKSl9XG4gICAgICAgICAgICA8L3Rib2R5PlxuICAgICAgICAgIDwvdGFibGU+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1mb290XCI+XG4gICAgICAgICAgPHNwYW4+0J/QvtC60LDQt9Cw0L3QviB7aGlzdG9yeS5sZW5ndGh9INC40Lcge2RhdGEuaGlzdG9yeVRvdGFsfSDQt9Cw0L/Rg9GB0LrQvtCyPC9zcGFuPlxuICAgICAgICAgIDxhIGhyZWY9e2Ake1JPT1R9L3Jlc291cmNlcy9pbXBvcnRfam9ic2B9PtCS0YHQtSDQt9Cw0L/QuNGB0Lgg0LIgSW1wb3J0IEpvYnMg4oaSPC9hPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgIDwvZGl2PlxuICApXG59XG5cbmV4cG9ydCBkZWZhdWx0IERhc2hib2FyZFxuIiwiQWRtaW5KUy5Vc2VyQ29tcG9uZW50cyA9IHt9XG5pbXBvcnQgSW1hZ2VQcmV2aWV3IGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvaW1hZ2UtcHJldmlldydcbkFkbWluSlMuVXNlckNvbXBvbmVudHMuSW1hZ2VQcmV2aWV3ID0gSW1hZ2VQcmV2aWV3XG5pbXBvcnQgQXR0cmlidXRlc1Nob3cgZnJvbSAnLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9hdHRyaWJ1dGVzLXNob3cnXG5BZG1pbkpTLlVzZXJDb21wb25lbnRzLkF0dHJpYnV0ZXNTaG93ID0gQXR0cmlidXRlc1Nob3dcbmltcG9ydCBJbmdyZWRpZW50c1Nob3cgZnJvbSAnLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9pbmdyZWRpZW50cy1zaG93J1xuQWRtaW5KUy5Vc2VyQ29tcG9uZW50cy5JbmdyZWRpZW50c1Nob3cgPSBJbmdyZWRpZW50c1Nob3dcbmltcG9ydCBEYXNoYm9hcmQgZnJvbSAnLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9kYXNoYm9hcmQnXG5BZG1pbkpTLlVzZXJDb21wb25lbnRzLkRhc2hib2FyZCA9IERhc2hib2FyZCJdLCJuYW1lcyI6WyJJbWFnZVByZXZpZXciLCJyZWNvcmQiLCJwcm9wZXJ0eSIsInVybCIsInBhcmFtcyIsInBhdGgiLCJSZWFjdCIsImNyZWF0ZUVsZW1lbnQiLCJzcmMiLCJhbHQiLCJzdHlsZSIsIm1heFdpZHRoIiwibWF4SGVpZ2h0Iiwib2JqZWN0Rml0IiwiZGlzcGxheSIsImJvcmRlciIsImJvcmRlclJhZGl1cyIsIm1hcmdpblRvcCIsIkF0dHJpYnV0ZXNTaG93IiwicHJlZml4IiwiaW5kaWNlcyIsIlNldCIsIk9iamVjdCIsImtleXMiLCJmb3JFYWNoIiwia2V5Iiwic3RhcnRzV2l0aCIsImlkeCIsInBhcnNlSW50Iiwic2xpY2UiLCJsZW5ndGgiLCJzcGxpdCIsImlzTmFOIiwiYWRkIiwiYXR0cnMiLCJBcnJheSIsImZyb20iLCJzb3J0IiwiYSIsImIiLCJtYXAiLCJpIiwiaWQiLCJuYW1lIiwiZmlsdGVyIiwiY29sb3IiLCJmbGV4V3JhcCIsImdhcCIsImF0dHIiLCJwYWRkaW5nIiwiYmFja2dyb3VuZCIsImZvbnRTaXplIiwiSW5ncmVkaWVudHNTaG93IiwicmF3IiwiaXRlbXMiLCJwYXJzZWQiLCJKU09OIiwicGFyc2UiLCJpc0FycmF5IiwidiIsImpvaW4iLCJhcGkiLCJBcGlDbGllbnQiLCJST09UIiwiU1RBVFVTIiwic3VjY2VzcyIsImZhaWxlZCIsInBhcnRpYWxfZmFpbGVkIiwicnVubmluZyIsInN0YWxlIiwiVE9ORSIsIm9rIiwid2FybiIsImJhZCIsImluZm8iLCJtdXRlZCIsIlNUQVRVU19UT05FIiwiQ1NTIiwiZHQiLCJpc28iLCJEYXRlIiwidG9Mb2NhbGVTdHJpbmciLCJkYXkiLCJtb250aCIsInllYXIiLCJob3VyIiwibWludXRlIiwiZHRTaG9ydCIsIkNJVFlfUk9XUyIsImFnbyIsIm1pbiIsIk1hdGgiLCJyb3VuZCIsIm5vdyIsImdldFRpbWUiLCJoIiwiZHVyYXRpb24iLCJtcyIsInMiLCJtIiwiZmxvb3IiLCJTdHJpbmciLCJwYWRTdGFydCIsIlRhZyIsInN0YXR1cyIsImMiLCJjbGFzc05hbWUiLCJqb2JMaW5rIiwiRGFzaGJvYXJkIiwiZGF0YSIsInNldERhdGEiLCJ1c2VTdGF0ZSIsImVycm9yIiwic2V0RXJyb3IiLCJsb2FkaW5nIiwic2V0TG9hZGluZyIsImJyIiwic2V0QnIiLCJ0YXJnZXQiLCJzZXRUYXJnZXQiLCJmVHlwZSIsInNldEZUeXBlIiwiZlN0YXR1cyIsInNldEZTdGF0dXMiLCJhbGxDaXRpZXMiLCJzZXRBbGxDaXRpZXMiLCJsb2FkIiwidXNlQ2FsbGJhY2siLCJnZXREYXNoYm9hcmQiLCJ0aGVuIiwicmVzIiwiY2F0Y2giLCJlIiwibWVzc2FnZSIsImZpbmFsbHkiLCJ1c2VFZmZlY3QiLCJoaXN0b3J5IiwidXNlTWVtbyIsImpvYlR5cGUiLCJ0eXBlIiwib25DbGljayIsImNoYXJ0TWF4IiwibWF4IiwiY2hhcnQiLCJwYXJ0aWFsIiwiaGVhZGxpbmUiLCJnZW5lcmF0ZWRBdCIsInZhbHVlIiwib25DaGFuZ2UiLCJjaXR5T3B0aW9ucyIsImRpc2FibGVkIiwiYWxlcnRzIiwicm9sZSIsImpvYklkIiwibGFiZWwiLCJzdGFydGVkQXQiLCJocmVmIiwia3BpcyIsImsiLCJ0b25lIiwidW5kZWZpbmVkIiwibm90ZSIsImJhciIsIndpZHRoIiwicGN0IiwiY2l0aWVzIiwiY29sU3BhbiIsImlzQWN0aXZlIiwicG9zaXRpb25zIiwiaW52YWxpZCIsInVuYXZhaWxhYmxlIiwicmFnUGN0Iiwic2l0ZVBhZ2VzIiwid2hpdGVTcGFjZSIsImxhc3RJbXBvcnRlZCIsInByZXZlbnREZWZhdWx0IiwiZnJlc2huZXNzIiwiZiIsInRleHRBbGlnbiIsImxhc3RSdW5BdCIsImxhc3RTdGF0dXMiLCJsYXN0U3VjY2Vzc0F0IiwibWFyZ2luQm90dG9tIiwidGl0bGUiLCJoZWlnaHQiLCJqb2JUeXBlcyIsInQiLCJlbnRyaWVzIiwibCIsImNpdHkiLCJkdXJhdGlvbk1zIiwic3VtbWFyeSIsImhpc3RvcnlUb3RhbCIsIkFkbWluSlMiLCJVc2VyQ29tcG9uZW50cyJdLCJtYXBwaW5ncyI6Ijs7Ozs7OztFQUVBLE1BQU1BLFlBQVksR0FBR0EsQ0FBQztJQUFFQyxNQUFNO0VBQUVDLEVBQUFBO0VBQWMsQ0FBQyxLQUFLO0lBQ2xELE1BQU1DLEdBQUcsR0FBR0YsTUFBTSxFQUFFRyxNQUFNLEdBQUdGLFFBQVEsQ0FBQ0csSUFBSSxDQUFDO0lBQzNDLElBQUksQ0FBQ0YsR0FBRyxFQUFFLG9CQUFPRyxzQkFBQSxDQUFBQyxhQUFBLENBQUEsTUFBQSxFQUFBLElBQUEsRUFBTSxRQUFPLENBQUM7SUFDL0Isb0JBQ0VELHNCQUFBLENBQUFDLGFBQUEsQ0FBQSxLQUFBLEVBQUE7RUFDRUMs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
