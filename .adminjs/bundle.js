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

  const api$1 = new adminjs.ApiClient();
  const ROOT$1 = '/admin';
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
  const CSS$1 = `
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
  const dt$1 = iso => iso ? new Date(iso).toLocaleString('ru-RU', {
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
  const jobLink = id => `${ROOT$1}/resources/import_jobs/records/${id}/show`;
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
      api$1.getDashboard({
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
      }, /*#__PURE__*/React__default.default.createElement("style", null, CSS$1), /*#__PURE__*/React__default.default.createElement("p", {
        className: "smd-mute"
      }, error ? `Ошибка: ${error}` : 'Загружаю данные…'), error && /*#__PURE__*/React__default.default.createElement("button", {
        type: "button",
        onClick: load
      }, "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C"));
    }
    const chartMax = Math.max(1, ...data.chart.map(c => c.success + c.partial + c.failed + c.running));
    return /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd"
    }, /*#__PURE__*/React__default.default.createElement("style", null, CSS$1), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smd-head"
    }, /*#__PURE__*/React__default.default.createElement("div", null, /*#__PURE__*/React__default.default.createElement("h2", null, data.headline), /*#__PURE__*/React__default.default.createElement("p", null, "\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043D\u0430 ", dt$1(data.generatedAt), error ? ` · не удалось обновить: ${error}` : '')), /*#__PURE__*/React__default.default.createElement("div", {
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
    }, /*#__PURE__*/React__default.default.createElement("b", null, a.label, ": ", a.status === 'stale' ? 'запуск завис' : a.status === 'failed' ? 'последний запуск с ошибкой' : 'последний запуск завершился частично'), ' ', dt$1(a.startedAt), a.error ? ` — ${a.error}` : '', ". ", /*#__PURE__*/React__default.default.createElement("a", {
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
    }, dt$1(h.startedAt))), /*#__PURE__*/React__default.default.createElement("td", null, h.label), /*#__PURE__*/React__default.default.createElement("td", null, h.city), /*#__PURE__*/React__default.default.createElement("td", null, h.target), /*#__PURE__*/React__default.default.createElement("td", null, /*#__PURE__*/React__default.default.createElement(Tag, {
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
      href: `${ROOT$1}/resources/import_jobs`
    }, "\u0412\u0441\u0435 \u0437\u0430\u043F\u0438\u0441\u0438 \u0432 Import Jobs \u2192"))));
  };

  // «Настройки → Справочник КБЖУ → Импортировать» (spec 025). Status comes from the
  // `import` action handler; the file goes to POST /admin/api/nutrition/import.

  const api = new adminjs.ApiClient();
  const ROOT = '/admin';
  const RESOURCE = 'nutrition_documents';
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
`;
  const dt = iso => iso ? new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }) : '—';
  const ruDate = d => d ? d.split('-').reverse().join('.') : '—';

  /** "… 17.01.2024.pdf" or "2024-01-17.pdf" → "2024-01-17". */
  function dateFromName(name) {
    const m = name.match(/(\d{2})\.(\d{2})\.(\d{4})/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    const iso = name.match(/(\d{4})-(\d{2})-(\d{2})/);
    return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : '';
  }
  const REASONS = {
    no_name: 'нет названия',
    no_numbers: 'нет цифр',
    no_composition: 'нет состава',
    composition_cut: 'состав обрезан',
    macros_over_100g: 'БЖУ больше 100 г',
    kcal_over_900: 'больше 900 ккал',
    kcal_mismatch: 'ккал не сходятся с БЖУ'
  };
  function Fig({
    label,
    value
  }) {
    return /*#__PURE__*/React__default.default.createElement("div", null, /*#__PURE__*/React__default.default.createElement("div", {
      className: "l"
    }, label), /*#__PURE__*/React__default.default.createElement("div", {
      className: "v"
    }, value ?? '—'));
  }
  function List({
    title,
    items,
    render
  }) {
    if (!items?.length) return null;
    return /*#__PURE__*/React__default.default.createElement("details", null, /*#__PURE__*/React__default.default.createElement("summary", null, title, " (", items.length, ")"), /*#__PURE__*/React__default.default.createElement("ul", null, items.map((x, i) => /*#__PURE__*/React__default.default.createElement("li", {
      key: i
    }, render(x)))));
  }
  function Result({
    stats
  }) {
    return /*#__PURE__*/React__default.default.createElement(React__default.default.Fragment, null, /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-body"
    }, /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-grid"
    }, /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u0417\u0430\u0433\u0440\u0443\u0436\u0435\u043D\u043E \u043F\u043E\u0437\u0438\u0446\u0438\u0439",
      value: stats.imported
    }), /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u041F\u0440\u043E\u043F\u0443\u0449\u0435\u043D\u043E \u0441\u0442\u0440\u043E\u043A",
      value: stats.skipped
    }), /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u041F\u043E\u0434\u043E\u0437\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0445",
      value: stats.suspicious
    }), /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u0422\u043E\u0432\u0430\u0440\u043E\u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430",
      value: stats.products
    }), /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u0421\u043E\u0432\u043F\u0430\u043B\u043E \u0442\u043E\u0447\u043D\u043E",
      value: stats.exact
    }), /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u041F\u043E \u043F\u043E\u0445\u043E\u0436\u0435\u043C\u0443 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044E",
      value: stats.fuzzy
    }), /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u0411\u0435\u0437 \u043F\u0430\u0440\u044B",
      value: stats.unmatched
    })), stats.fileName ? /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-note"
    }, "\u0424\u0430\u0439\u043B: ", stats.fileName, ", \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442 \u043D\u0430 ", ruDate(stats.documentDate), stats.source === 'cli' ? ' (загружен командой)' : '') : null), /*#__PURE__*/React__default.default.createElement(List, {
      title: "\u041F\u0440\u043E\u043F\u0443\u0449\u0435\u043D\u043D\u044B\u0435 \u0441\u0442\u0440\u043E\u043A\u0438",
      items: stats.skippedRows,
      render: s => /*#__PURE__*/React__default.default.createElement(React__default.default.Fragment, null, "\u0441\u0442\u0440. ", s.page, ", ", REASONS[s.reason] ?? s.reason, ": ", /*#__PURE__*/React__default.default.createElement("span", {
        className: "mute"
      }, "\xAB", s.raw, "\xBB"))
    }), /*#__PURE__*/React__default.default.createElement(List, {
      title: "\u041F\u043E\u0434\u043E\u0437\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u043F\u043E\u0437\u0438\u0446\u0438\u0438",
      items: stats.suspiciousRows,
      render: s => /*#__PURE__*/React__default.default.createElement(React__default.default.Fragment, null, "\u0441\u0442\u0440. ", s.page, ", ", REASONS[s.reason] ?? s.reason, ": ", /*#__PURE__*/React__default.default.createElement("span", {
        className: "mute"
      }, "\xAB", s.raw, "\xBB"))
    }), /*#__PURE__*/React__default.default.createElement(List, {
      title: "\u0421\u043E\u0432\u043F\u0430\u043B\u0438 \u043F\u043E \u043F\u043E\u0445\u043E\u0436\u0435\u043C\u0443 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044E \u2014 \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435",
      items: stats.fuzzyPairs,
      render: p => /*#__PURE__*/React__default.default.createElement(React__default.default.Fragment, null, "\xAB", p.product, "\xBB \u2192 \xAB", p.item, "\xBB")
    }), /*#__PURE__*/React__default.default.createElement(List, {
      title: "\u0422\u043E\u0432\u0430\u0440\u044B \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0431\u0435\u0437 \u043F\u0430\u0440\u044B",
      items: stats.unmatchedNames,
      render: n => n
    }));
  }
  const NutritionImport = () => {
    const [status, setStatus] = React.useState(null);
    const [loadError, setLoadError] = React.useState(null);
    const [file, setFile] = React.useState(null);
    const [date, setDate] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [message, setMessage] = React.useState(null);
    const [result, setResult] = React.useState(null);
    // A new key clears the file input after a successful import.
    const [inputKey, setInputKey] = React.useState(0);
    const load = React.useCallback(async () => {
      try {
        const res = await api.resourceAction({
          resourceId: RESOURCE,
          actionName: 'import'
        });
        setStatus(res.data.status);
        setLoadError(null);
      } catch (e) {
        setLoadError(e?.message ?? String(e));
      }
    }, []);
    React.useEffect(() => {
      load();
    }, [load]);
    const onFile = e => {
      const f = e.target.files?.[0] ?? null;
      setFile(f);
      setMessage(null);
      if (f) setDate(dateFromName(f.name));
    };
    const today = new Date().toISOString().slice(0, 10);
    const tooBig = !!(file && status && file.size > status.maxBytes);
    const canSubmit = !!file && !!date && !busy && !tooBig;
    const submit = async () => {
      if (!file || !date) return;
      if (status?.current && !window.confirm(`Действующий справочник на ${ruDate(status.current.date)} (${status.current.items} позиций) будет удалён и заменён новым. Продолжить?`)) return;
      setBusy(true);
      setResult(null);
      setMessage({
        tone: 'info',
        text: 'Импорт идёт: разбор PDF занимает до минуты…'
      });
      try {
        const qs = new URLSearchParams({
          date,
          name: file.name
        });
        const res = await fetch(`${ROOT}/api/nutrition/import?${qs}`, {
          method: 'POST',
          headers: {
            'content-type': 'application/pdf'
          },
          body: file,
          credentials: 'same-origin'
        });
        const body = await res.json().catch(() => null);
        if (res.ok && body?.ok) {
          setResult(body.result);
          setMessage({
            tone: 'ok',
            text: `Готово: загружено ${body.result.imported} позиций, старый справочник заменён.`
          });
          setFile(null);
          setDate('');
          setInputKey(k => k + 1);
        } else if (res.status === 413) {
          setMessage({
            tone: 'bad',
            text: 'Файл слишком большой'
          });
        } else {
          setMessage({
            tone: 'bad',
            text: body?.error ?? `Ошибка ${res.status}. Возможно, сессия истекла — войдите снова.`
          });
        }
      } catch (e) {
        setMessage({
          tone: 'bad',
          text: `Сеть: ${e?.message ?? e}`
        });
      } finally {
        setBusy(false);
        load();
      }
    };
    const current = status?.current;
    const last = status?.lastJob;
    const shownStats = result ?? (last?.status === 'success' ? last.stats : null);
    return /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn"
    }, /*#__PURE__*/React__default.default.createElement("style", null, CSS), /*#__PURE__*/React__default.default.createElement("h2", null, "\u0421\u043F\u0440\u0430\u0432\u043E\u0447\u043D\u0438\u043A \u041A\u0411\u0416\u0423"), /*#__PURE__*/React__default.default.createElement("p", {
      className: "sub"
    }, "\u041A\u0430\u043B\u043E\u0440\u0438\u0439\u043D\u043E\u0441\u0442\u044C, \u0411\u0416\u0423 \u0438 \u0441\u043E\u0441\u0442\u0430\u0432 \u0431\u043B\u044E\u0434 \u0438\u0437 \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0430 \u0441\u0435\u0442\u0438 \xAB\u0418\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0438\u044F \u0434\u043B\u044F \u043F\u043E\u0442\u0440\u0435\u0431\u0438\u0442\u0435\u043B\u044F\xBB. \u0418\u043C\u043F\u043E\u0440\u0442 \u043F\u043E\u043B\u043D\u043E\u0441\u0442\u044C\u044E \u0437\u0430\u043C\u0435\u043D\u044F\u0435\u0442 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u0439 \u0441\u043F\u0440\u0430\u0432\u043E\u0447\u043D\u0438\u043A."), loadError ? /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-alert bad"
    }, "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435: ", loadError) : null, /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-card"
    }, /*#__PURE__*/React__default.default.createElement("h3", null, "\u0414\u0435\u0439\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u0439 \u0441\u043F\u0440\u0430\u0432\u043E\u0447\u043D\u0438\u043A"), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-body"
    }, current ? /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-grid"
    }, /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u0414\u043E\u043A\u0443\u043C\u0435\u043D\u0442 \u043D\u0430",
      value: ruDate(current.date)
    }), /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u041F\u043E\u0437\u0438\u0446\u0438\u0439",
      value: current.items
    }), /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u0421 \u043D\u0435\u043F\u043E\u043B\u043D\u044B\u043C \u0441\u043E\u0441\u0442\u0430\u0432\u043E\u043C",
      value: current.incomplete
    }), /*#__PURE__*/React__default.default.createElement(Fig, {
      label: "\u0417\u0430\u0433\u0440\u0443\u0436\u0435\u043D",
      value: dt(current.importedAt)
    }), /*#__PURE__*/React__default.default.createElement("div", {
      style: {
        gridColumn: '1 / -1'
      }
    }, /*#__PURE__*/React__default.default.createElement("div", {
      className: "l"
    }, "\u0424\u0430\u0439\u043B"), /*#__PURE__*/React__default.default.createElement("div", {
      className: "mute",
      style: {
        overflowWrap: 'anywhere'
      }
    }, current.title))) : /*#__PURE__*/React__default.default.createElement("div", {
      className: "mute"
    }, status ? 'Справочник не загружен.' : 'Загрузка…'))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-card"
    }, /*#__PURE__*/React__default.default.createElement("h3", null, "\u0418\u043C\u043F\u043E\u0440\u0442 \u043D\u043E\u0432\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430"), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-body"
    }, message ? /*#__PURE__*/React__default.default.createElement("div", {
      className: `smn-alert ${message.tone}`
    }, message.text) : null, /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-form"
    }, /*#__PURE__*/React__default.default.createElement("label", null, "\u0424\u0430\u0439\u043B PDF", /*#__PURE__*/React__default.default.createElement("input", {
      key: inputKey,
      type: "file",
      accept: "application/pdf,.pdf",
      onChange: onFile,
      disabled: busy
    })), /*#__PURE__*/React__default.default.createElement("label", null, "\u0414\u0430\u0442\u0430 \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0430", /*#__PURE__*/React__default.default.createElement("input", {
      type: "date",
      value: date,
      max: today,
      onChange: e => setDate(e.target.value),
      disabled: busy
    })), /*#__PURE__*/React__default.default.createElement("button", {
      type: "button",
      onClick: submit,
      disabled: !canSubmit
    }, busy ? 'Импорт идёт…' : 'Импортировать')), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-note"
    }, tooBig ? `Файл больше ${Math.round((status?.maxBytes ?? 0) / 1024 / 1024)} МБ.` : file && !date ? 'В имени файла нет даты: укажите дату документа.' : `PDF до ${Math.round((status?.maxBytes ?? 10485760) / 1024 / 1024)} МБ. Если файл не разберётся, действующий справочник останется.`))), /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-card"
    }, /*#__PURE__*/React__default.default.createElement("h3", null, "\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0439 \u0438\u043C\u043F\u043E\u0440\u0442", last ? `: ${dt(last.finishedAt ?? last.startedAt)}` : '', last?.status === 'failed' ? ' — ошибка' : '', last?.status === 'running' ? ' — выполняется' : ''), last?.status === 'failed' && !result ? /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-body"
    }, /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-alert bad"
    }, last.error)) : null, shownStats ? /*#__PURE__*/React__default.default.createElement(Result, {
      stats: shownStats
    }) : null, !last && !result ? /*#__PURE__*/React__default.default.createElement("div", {
      className: "smn-body mute"
    }, "\u0418\u043C\u043F\u043E\u0440\u0442\u043E\u0432 \u0435\u0449\u0451 \u043D\u0435 \u0431\u044B\u043B\u043E.") : null));
  };

  AdminJS.UserComponents = {};
  AdminJS.UserComponents.ImagePreview = ImagePreview;
  AdminJS.UserComponents.AttributesShow = AttributesShow;
  AdminJS.UserComponents.IngredientsShow = IngredientsShow;
  AdminJS.UserComponents.Dashboard = Dashboard;
  AdminJS.UserComponents.NutritionImport = NutritionImport;

})(React, AdminJS);
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiYnVuZGxlLmpzIiwic291cmNlcyI6WyIuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2ltYWdlLXByZXZpZXcudHN4IiwiLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9hdHRyaWJ1dGVzLXNob3cudHN4IiwiLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9pbmdyZWRpZW50cy1zaG93LnRzeCIsIi4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvZGFzaGJvYXJkLnRzeCIsIi4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvbnV0cml0aW9uLWltcG9ydC50c3giLCJlbnRyeS5qcyJdLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgUmVhY3QgZnJvbSAncmVhY3QnXG5cbmNvbnN0IEltYWdlUHJldmlldyA9ICh7IHJlY29yZCwgcHJvcGVydHkgfTogYW55KSA9PiB7XG4gIGNvbnN0IHVybCA9IHJlY29yZD8ucGFyYW1zPy5bcHJvcGVydHkucGF0aF1cbiAgaWYgKCF1cmwpIHJldHVybiA8c3Bhbj7igJQ8L3NwYW4+XG4gIHJldHVybiAoXG4gICAgPGltZ1xuICAgICAgc3JjPXt1cmx9XG4gICAgICBhbHQ9XCJwcm9kdWN0XCJcbiAgICAgIHN0eWxlPXt7XG4gICAgICAgIG1heFdpZHRoOiAnMzAwcHgnLFxuICAgICAgICBtYXhIZWlnaHQ6ICczMDBweCcsXG4gICAgICAgIG9iamVjdEZpdDogJ2NvbnRhaW4nLFxuICAgICAgICBkaXNwbGF5OiAnYmxvY2snLFxuICAgICAgICBib3JkZXI6ICcxcHggc29saWQgI2UwZTBlMCcsXG4gICAgICAgIGJvcmRlclJhZGl1czogJzRweCcsXG4gICAgICAgIG1hcmdpblRvcDogJzRweCcsXG4gICAgICB9fVxuICAgIC8+XG4gIClcbn1cblxuZXhwb3J0IGRlZmF1bHQgSW1hZ2VQcmV2aWV3XG4iLCJpbXBvcnQgUmVhY3QgZnJvbSAncmVhY3QnXG5cbmNvbnN0IEF0dHJpYnV0ZXNTaG93ID0gKHsgcmVjb3JkLCBwcm9wZXJ0eSB9OiBhbnkpID0+IHtcbiAgY29uc3QgcGFyYW1zOiBSZWNvcmQ8c3RyaW5nLCBhbnk+ID0gcmVjb3JkPy5wYXJhbXMgPz8ge31cbiAgY29uc3QgcHJlZml4ID0gYCR7cHJvcGVydHkucGF0aH0uYFxuXG4gIC8vIHBhcmFtcyBhcmUgZmxhdDogYXR0cmlidXRlcy4wLmlkLCBhdHRyaWJ1dGVzLjAubmFtZSwgYXR0cmlidXRlcy4xLm5hbWUsIGV0Yy5cbiAgY29uc3QgaW5kaWNlcyA9IG5ldyBTZXQ8bnVtYmVyPigpXG4gIE9iamVjdC5rZXlzKHBhcmFtcykuZm9yRWFjaCgoa2V5KSA9PiB7XG4gICAgaWYgKGtleS5zdGFydHNXaXRoKHByZWZpeCkpIHtcbiAgICAgIGNvbnN0IGlkeCA9IHBhcnNlSW50KGtleS5zbGljZShwcmVmaXgubGVuZ3RoKS5zcGxpdCgnLicpWzBdLCAxMClcbiAgICAgIGlmICghaXNOYU4oaWR4KSkgaW5kaWNlcy5hZGQoaWR4KVxuICAgIH1cbiAgfSlcblxuICBjb25zdCBhdHRycyA9IEFycmF5LmZyb20oaW5kaWNlcylcbiAgICAuc29ydCgoYSwgYikgPT4gYSAtIGIpXG4gICAgLm1hcCgoaSkgPT4gKHtcbiAgICAgIGlkOiBwYXJhbXNbYCR7cHJlZml4fSR7aX0uaWRgXSBhcyBzdHJpbmcsXG4gICAgICBuYW1lOiBwYXJhbXNbYCR7cHJlZml4fSR7aX0ubmFtZWBdIGFzIHN0cmluZyxcbiAgICB9KSlcbiAgICAuZmlsdGVyKChhKSA9PiBhLm5hbWUpXG5cbiAgaWYgKGF0dHJzLmxlbmd0aCA9PT0gMCkge1xuICAgIHJldHVybiA8c3BhbiBzdHlsZT17eyBjb2xvcjogJyM5OTknIH19PuKAlDwvc3Bhbj5cbiAgfVxuXG4gIHJldHVybiAoXG4gICAgPGRpdiBzdHlsZT17eyBkaXNwbGF5OiAnZmxleCcsIGZsZXhXcmFwOiAnd3JhcCcsIGdhcDogJzZweCcsIG1hcmdpblRvcDogJzRweCcgfX0+XG4gICAgICB7YXR0cnMubWFwKChhdHRyLCBpKSA9PiAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAga2V5PXthdHRyLmlkID8/IGl9XG4gICAgICAgICAgc3R5bGU9e3tcbiAgICAgICAgICAgIGRpc3BsYXk6ICdpbmxpbmUtYmxvY2snLFxuICAgICAgICAgICAgcGFkZGluZzogJzJweCAxMHB4JyxcbiAgICAgICAgICAgIGJhY2tncm91bmQ6ICcjZjBmNGZmJyxcbiAgICAgICAgICAgIGJvcmRlcjogJzFweCBzb2xpZCAjYzdkNGYwJyxcbiAgICAgICAgICAgIGJvcmRlclJhZGl1czogJzEycHgnLFxuICAgICAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgICAgIGNvbG9yOiAnIzJkNGE4YScsXG4gICAgICAgICAgfX1cbiAgICAgICAgPlxuICAgICAgICAgIHthdHRyLm5hbWV9XG4gICAgICAgIDwvc3Bhbj5cbiAgICAgICkpfVxuICAgIDwvZGl2PlxuICApXG59XG5cbmV4cG9ydCBkZWZhdWx0IEF0dHJpYnV0ZXNTaG93XG4iLCJpbXBvcnQgUmVhY3QgZnJvbSAncmVhY3QnXG5cbmNvbnN0IEluZ3JlZGllbnRzU2hvdyA9ICh7IHJlY29yZCwgcHJvcGVydHkgfTogYW55KSA9PiB7XG4gIGNvbnN0IHJhdyA9IHJlY29yZD8ucGFyYW1zPy5bcHJvcGVydHkucGF0aF1cblxuICBsZXQgaXRlbXM6IHN0cmluZ1tdID0gW11cbiAgdHJ5IHtcbiAgICBjb25zdCBwYXJzZWQgPSB0eXBlb2YgcmF3ID09PSAnc3RyaW5nJyA/IEpTT04ucGFyc2UocmF3KSA6IHJhd1xuICAgIGlmIChBcnJheS5pc0FycmF5KHBhcnNlZCkpIHtcbiAgICAgIGl0ZW1zID0gcGFyc2VkLmZpbHRlcigodjogYW55KSA9PiB0eXBlb2YgdiA9PT0gJ3N0cmluZycpXG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gPHNwYW4gc3R5bGU9e3sgY29sb3I6ICcjOTk5JyB9fT7igJQ8L3NwYW4+XG4gIH1cblxuICBpZiAoaXRlbXMubGVuZ3RoID09PSAwKSB7XG4gICAgcmV0dXJuIDxzcGFuIHN0eWxlPXt7IGNvbG9yOiAnIzk5OScgfX0+4oCUPC9zcGFuPlxuICB9XG5cbiAgcmV0dXJuIDxzcGFuPntpdGVtcy5qb2luKCcsICcpfTwvc3Bhbj5cbn1cblxuZXhwb3J0IGRlZmF1bHQgSW5ncmVkaWVudHNTaG93XG4iLCJpbXBvcnQgUmVhY3QsIHsgdXNlQ2FsbGJhY2ssIHVzZUVmZmVjdCwgdXNlTWVtbywgdXNlU3RhdGUgfSBmcm9tICdyZWFjdCdcclxuaW1wb3J0IHsgQXBpQ2xpZW50IH0gZnJvbSAnYWRtaW5qcydcclxuXHJcbi8vIEhvbWUgcGFnZSBvZiB0aGUgYWRtaW4gcGFuZWwgKHNwZWMgMDIzKS4gRGF0YSBjb21lcyBmcm9tIEFkbWluRGFzaGJvYXJkU2VydmljZVxyXG4vLyB0aHJvdWdoIHRoZSBBZG1pbkpTIGRhc2hib2FyZCBoYW5kbGVyOyBzaGFwZXMgYXJlIGluIGRhc2hib2FyZC9kYXNoYm9hcmQudHlwZXMudHMuXHJcblxyXG5jb25zdCBhcGkgPSBuZXcgQXBpQ2xpZW50KClcclxuY29uc3QgUk9PVCA9ICcvYWRtaW4nXHJcblxyXG5jb25zdCBTVEFUVVM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XHJcbiAgc3VjY2VzczogJ9Cj0YHQv9C10YjQvdC+JyxcclxuICBmYWlsZWQ6ICfQntGI0LjQsdC60LAnLFxyXG4gIHBhcnRpYWxfZmFpbGVkOiAn0KfQsNGB0YLQuNGH0L3QvicsXHJcbiAgcnVubmluZzogJ9CS0YvQv9C+0LvQvdGP0LXRgtGB0Y8nLFxyXG4gIHN0YWxlOiAn0J3QtdGCINC+0YLQstC10YLQsCcsXHJcbn1cclxuY29uc3QgVE9ORTogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcclxuICBvazogJyMwZjhhNGYnLCB3YXJuOiAnI2E4NjQwMCcsIGJhZDogJyNjMjAwMTInLCBpbmZvOiAnIzMwNDBkNicsIG11dGVkOiAnIzlhOWJiMycsXHJcbn1cclxuY29uc3QgU1RBVFVTX1RPTkU6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XHJcbiAgc3VjY2VzczogJ29rJywgZmFpbGVkOiAnYmFkJywgcGFydGlhbF9mYWlsZWQ6ICd3YXJuJywgcnVubmluZzogJ2luZm8nLCBzdGFsZTogJ2JhZCcsXHJcbn1cclxuXHJcbmNvbnN0IENTUyA9IGBcclxuLnNtZHtwYWRkaW5nOjI4cHggMzJweCA0OHB4O21heC13aWR0aDoxNDAwcHg7Zm9udDoxNXB4LzEuNSBSb2JvdG8sc3lzdGVtLXVpLHNhbnMtc2VyaWY7Y29sb3I6IzFjMWMzOH1cclxuLnNtZCAqe2JveC1zaXppbmc6Ym9yZGVyLWJveDttaW4td2lkdGg6MH1cclxuLnNtZC1oZWFke2Rpc3BsYXk6ZmxleDtmbGV4LXdyYXA6d3JhcDtnYXA6MTZweDthbGlnbi1pdGVtczpmbGV4LWVuZDtqdXN0aWZ5LWNvbnRlbnQ6c3BhY2UtYmV0d2VlbjttYXJnaW4tYm90dG9tOjIwcHh9XHJcbi5zbWQtaGVhZCBoMntmb250LXNpemU6MzBweDtmb250LXdlaWdodDozMDA7bWFyZ2luOjA7bGluZS1oZWlnaHQ6MS4xNX1cclxuLnNtZC1oZWFkIHB7bWFyZ2luOjZweCAwIDA7Y29sb3I6IzZjNmM4YTtmb250LXNpemU6MTRweH1cclxuLnNtZC1jdGx7ZGlzcGxheTpmbGV4O2dhcDoxMHB4O2ZsZXgtd3JhcDp3cmFwfVxyXG4uc21kIHNlbGVjdCwuc21kIGJ1dHRvbntmb250OmluaGVyaXQ7Zm9udC1zaXplOjE0cHg7aGVpZ2h0OjQwcHg7Ym9yZGVyOjFweCBzb2xpZCAjZTFlMWVhO2JhY2tncm91bmQ6I2ZmZjtjb2xvcjojMWMxYzM4O2JvcmRlci1yYWRpdXM6NHB4O3BhZGRpbmc6MCAxMnB4fVxyXG4uc21kIGJ1dHRvbntiYWNrZ3JvdW5kOiMzMDQwZDY7Y29sb3I6I2ZmZjtib3JkZXItY29sb3I6IzMwNDBkNjtjdXJzb3I6cG9pbnRlcn1cclxuLnNtZCBidXR0b246ZGlzYWJsZWR7b3BhY2l0eTouNjtjdXJzb3I6ZGVmYXVsdH1cclxuLnNtZCBzZWxlY3Q6Zm9jdXMtdmlzaWJsZSwuc21kIGJ1dHRvbjpmb2N1cy12aXNpYmxle291dGxpbmU6MnB4IHNvbGlkICMzMDQwZDY7b3V0bGluZS1vZmZzZXQ6MnB4fVxyXG4uc21kLWFsZXJ0e2JhY2tncm91bmQ6I2ZkZThlYTtib3JkZXI6MXB4IHNvbGlkICNmM2I1YmM7cGFkZGluZzoxMnB4IDE2cHg7Ym9yZGVyLXJhZGl1czo0cHg7bWFyZ2luLWJvdHRvbToxMnB4O2ZvbnQtc2l6ZToxNHB4fVxyXG4uc21kLWFsZXJ0IGJ7Y29sb3I6I2MyMDAxMn1cclxuLnNtZC1rcGlze2Rpc3BsYXk6Z3JpZDtncmlkLXRlbXBsYXRlLWNvbHVtbnM6cmVwZWF0KGF1dG8tZmlsbCxtaW5tYXgoMjEwcHgsMWZyKSk7Z2FwOjE2cHg7bWFyZ2luOjIwcHggMCAyNHB4fVxyXG4uc21kLWNhcmR7YmFja2dyb3VuZDojZmZmO2JvcmRlcjoxcHggc29saWQgI2VlZWVlZjtib3JkZXItcmFkaXVzOjRweDtib3gtc2hhZG93OjAgMXB4IDZweCByZ2JhKDU2LDU2LDEyMCwuMDYpfVxyXG4uc21kLWt7cGFkZGluZzoxNnB4IDE4cHh9XHJcbi5zbWQtayAubHtmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhfVxyXG4uc21kLWsgLnZ7Zm9udC1zaXplOjMwcHg7Zm9udC13ZWlnaHQ6MzAwO2xpbmUtaGVpZ2h0OjEuMjttYXJnaW46NHB4IDB9XHJcbi5zbWQtayAuc3tmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhfVxyXG4uc21kLWJhcntoZWlnaHQ6NnB4O2JvcmRlci1yYWRpdXM6M3B4O2JhY2tncm91bmQ6I2VlZWVlZjtvdmVyZmxvdzpoaWRkZW47bWFyZ2luLXRvcDo4cHg7ZGlzcGxheTpmbGV4fVxyXG4uc21kLXJvd3tkaXNwbGF5OmdyaWQ7Z3JpZC10ZW1wbGF0ZS1jb2x1bW5zOm1pbm1heCgwLDEuN2ZyKSBtaW5tYXgoMCwxZnIpO2dhcDoxNnB4O21hcmdpbi1ib3R0b206MjRweH1cclxuLnNtZC1jYXJkPmgze2ZvbnQtc2l6ZToxNnB4O2ZvbnQtd2VpZ2h0OjUwMDttYXJnaW46MDtwYWRkaW5nOjE0cHggMjBweDtib3JkZXItYm90dG9tOjFweCBzb2xpZCAjZWVlZWVmO2Rpc3BsYXk6ZmxleDtqdXN0aWZ5LWNvbnRlbnQ6c3BhY2UtYmV0d2VlbjthbGlnbi1pdGVtczpjZW50ZXI7Z2FwOjEycHg7ZmxleC13cmFwOndyYXB9XHJcbi5zbWQtY2FyZD5oMyBzbWFsbHtmb250LXdlaWdodDo0MDA7Y29sb3I6IzZjNmM4YTtmb250LXNpemU6MTNweH1cclxuLnNtZC1zY3JvbGx7b3ZlcmZsb3cteDphdXRvfVxyXG4uc21kIHRhYmxle3dpZHRoOjEwMCU7Ym9yZGVyLWNvbGxhcHNlOmNvbGxhcHNlO2ZvbnQtc2l6ZToxNHB4fVxyXG4uc21kIHRoe3RleHQtYWxpZ246bGVmdDtmb250LXdlaWdodDo1MDA7Y29sb3I6IzZjNmM4YTtmb250LXNpemU6MTNweDtwYWRkaW5nOjEwcHggMTJweDtib3JkZXItYm90dG9tOjFweCBzb2xpZCAjZWVlZWVmO3doaXRlLXNwYWNlOm5vd3JhcH1cclxuLnNtZCB0ZHtwYWRkaW5nOjEwcHggMTJweDtib3JkZXItYm90dG9tOjFweCBzb2xpZCAjZWVlZWVmO3ZlcnRpY2FsLWFsaWduOnRvcH1cclxuLnNtZCB0cjpsYXN0LWNoaWxkIHRke2JvcmRlci1ib3R0b206MH1cclxuLnNtZCAubnt0ZXh0LWFsaWduOnJpZ2h0O2ZvbnQtdmFyaWFudC1udW1lcmljOnRhYnVsYXItbnVtc31cclxuLnNtZC10YWd7ZGlzcGxheTppbmxpbmUtYmxvY2s7Zm9udC1zaXplOjEycHg7Zm9udC13ZWlnaHQ6NTAwO3BhZGRpbmc6MnB4IDhweDtib3JkZXItcmFkaXVzOjEwcHg7d2hpdGUtc3BhY2U6bm93cmFwfVxyXG4uc21kLWZyZXNoe21hcmdpbjowO3BhZGRpbmc6MDtsaXN0LXN0eWxlOm5vbmV9XHJcbi5zbWQtZnJlc2ggbGl7ZGlzcGxheTpncmlkO2dyaWQtdGVtcGxhdGUtY29sdW1uczptaW5tYXgoMCwxZnIpIGF1dG87Z2FwOjJweCAxMnB4O3BhZGRpbmc6MTFweCAyMHB4O2JvcmRlci1ib3R0b206MXB4IHNvbGlkICNlZWVlZWZ9XHJcbi5zbWQtZnJlc2ggbGk6bGFzdC1jaGlsZHtib3JkZXItYm90dG9tOjB9XHJcbi5zbWQtbXV0ZXtmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhfVxyXG4uc21kLWRvdHtkaXNwbGF5OmlubGluZS1ibG9jazt3aWR0aDo4cHg7aGVpZ2h0OjhweDtib3JkZXItcmFkaXVzOjUwJTttYXJnaW4tcmlnaHQ6NnB4O3ZlcnRpY2FsLWFsaWduOjFweH1cclxuLnNtZC1jaGFydHtkaXNwbGF5OmZsZXg7YWxpZ24taXRlbXM6ZmxleC1lbmQ7Z2FwOjZweDtoZWlnaHQ6MTIwcHg7cGFkZGluZzoxNnB4IDIwcHggNHB4fVxyXG4uc21kLWNoYXJ0PmRpdntmbGV4OjE7ZGlzcGxheTpmbGV4O2ZsZXgtZGlyZWN0aW9uOmNvbHVtbi1yZXZlcnNlO2dhcDoycHg7aGVpZ2h0OjEwMCV9XHJcbi5zbWQtY2hhcnQgc3BhbntkaXNwbGF5OmJsb2NrO2JvcmRlci1yYWRpdXM6MnB4IDJweCAwIDB9XHJcbi5zbWQtZGF5c3tkaXNwbGF5OmZsZXg7Z2FwOjZweDtwYWRkaW5nOjAgMjBweCAxMnB4O2ZvbnQtc2l6ZToxMXB4O2NvbG9yOiM2YzZjOGF9XHJcbi5zbWQtZGF5cyBzcGFue2ZsZXg6MTt0ZXh0LWFsaWduOmNlbnRlcn1cclxuLnNtZC1sZWd7ZGlzcGxheTpmbGV4O2dhcDoxNHB4O2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGE7Zm9udC13ZWlnaHQ6NDAwfVxyXG4uc21kLWZpbHRlcnN7ZGlzcGxheTpmbGV4O2dhcDo4cHg7ZmxleC13cmFwOndyYXB9XHJcbi5zbWQtZmlsdGVycyBzZWxlY3R7aGVpZ2h0OjM0cHg7Zm9udC1zaXplOjEzcHh9XHJcbi5zbWQtZXJye2NvbG9yOiNjMjAwMTI7Zm9udC1zaXplOjEzcHg7bWFyZ2luLXRvcDo0cHg7b3ZlcmZsb3ctd3JhcDphbnl3aGVyZX1cclxuLnNtZC1mb290e3BhZGRpbmc6MTJweCAyMHB4O2JvcmRlci10b3A6MXB4IHNvbGlkICNlZWVlZWY7ZGlzcGxheTpmbGV4O2p1c3RpZnktY29udGVudDpzcGFjZS1iZXR3ZWVuO2ZsZXgtd3JhcDp3cmFwO2dhcDo4cHg7Zm9udC1zaXplOjEzcHg7Y29sb3I6IzZjNmM4YX1cclxuLnNtZCBhe2NvbG9yOiMzMDQwZDZ9XHJcbkBtZWRpYShtYXgtd2lkdGg6MTAwMHB4KXsuc21kLXJvd3tncmlkLXRlbXBsYXRlLWNvbHVtbnM6bWlubWF4KDAsMWZyKX19XHJcbkBtZWRpYShtYXgtd2lkdGg6NzAwcHgpey5zbWR7cGFkZGluZzoyMHB4IDE2cHggNDBweH19XHJcbmBcclxuXHJcbmNvbnN0IGR0ID0gKGlzbzogc3RyaW5nIHwgbnVsbCkgPT5cclxuICBpc29cclxuICAgID8gbmV3IERhdGUoaXNvKS50b0xvY2FsZVN0cmluZygncnUtUlUnLCB7XHJcbiAgICAgICAgZGF5OiAnMi1kaWdpdCcsIG1vbnRoOiAnMi1kaWdpdCcsIHllYXI6ICdudW1lcmljJywgaG91cjogJzItZGlnaXQnLCBtaW51dGU6ICcyLWRpZ2l0JyxcclxuICAgICAgfSlcclxuICAgIDogJ+KAlCdcclxuXHJcbmNvbnN0IGR0U2hvcnQgPSAoaXNvOiBzdHJpbmcgfCBudWxsKSA9PlxyXG4gIGlzb1xyXG4gICAgPyBuZXcgRGF0ZShpc28pLnRvTG9jYWxlU3RyaW5nKCdydS1SVScsIHtcclxuICAgICAgICBkYXk6ICcyLWRpZ2l0JywgbW9udGg6ICcyLWRpZ2l0JywgeWVhcjogJzItZGlnaXQnLCBob3VyOiAnMi1kaWdpdCcsIG1pbnV0ZTogJzItZGlnaXQnLFxyXG4gICAgICB9KVxyXG4gICAgOiAn4oCUJ1xyXG5cclxuY29uc3QgQ0lUWV9ST1dTID0gMTBcclxuXHJcbmZ1bmN0aW9uIGFnbyhpc286IHN0cmluZyB8IG51bGwpOiBzdHJpbmcge1xyXG4gIGlmICghaXNvKSByZXR1cm4gJ9C90LUg0LfQsNC/0YPRgdC60LDQu9C+0YHRjCdcclxuICBjb25zdCBtaW4gPSBNYXRoLnJvdW5kKChEYXRlLm5vdygpIC0gbmV3IERhdGUoaXNvKS5nZXRUaW1lKCkpIC8gNjAwMDApXHJcbiAgaWYgKG1pbiA8IDEpIHJldHVybiAn0YLQvtC70YzQutC+INGH0YLQvidcclxuICBpZiAobWluIDwgNjApIHJldHVybiBgJHttaW59INC80LjQvSDQvdCw0LfQsNC0YFxyXG4gIGNvbnN0IGggPSBNYXRoLnJvdW5kKG1pbiAvIDYwKVxyXG4gIGlmIChoIDwgNDgpIHJldHVybiBgJHtofSDRhyDQvdCw0LfQsNC0YFxyXG4gIHJldHVybiBgJHtNYXRoLnJvdW5kKGggLyAyNCl9INC00L0g0L3QsNC30LDQtGBcclxufVxyXG5cclxuZnVuY3Rpb24gZHVyYXRpb24obXM6IG51bWJlciB8IG51bGwpOiBzdHJpbmcge1xyXG4gIGlmIChtcyA9PT0gbnVsbCkgcmV0dXJuICfigJQnXHJcbiAgY29uc3QgcyA9IE1hdGgucm91bmQobXMgLyAxMDAwKVxyXG4gIGlmIChzIDwgNjApIHJldHVybiBgJHtzfSDRgWBcclxuICBjb25zdCBtID0gTWF0aC5mbG9vcihzIC8gNjApXHJcbiAgaWYgKG0gPCA2MCkgcmV0dXJuIGAke219INC80LjQvSAke1N0cmluZyhzICUgNjApLnBhZFN0YXJ0KDIsICcwJyl9INGBYFxyXG4gIHJldHVybiBgJHtNYXRoLmZsb29yKG0gLyA2MCl9INGHICR7U3RyaW5nKG0gJSA2MCkucGFkU3RhcnQoMiwgJzAnKX0g0LzQuNC9YFxyXG59XHJcblxyXG5jb25zdCBUYWcgPSAoeyBzdGF0dXMgfTogeyBzdGF0dXM6IHN0cmluZyB9KSA9PiB7XHJcbiAgY29uc3QgYyA9IFRPTkVbU1RBVFVTX1RPTkVbc3RhdHVzXSA/PyAnbXV0ZWQnXVxyXG4gIHJldHVybiAoXHJcbiAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtdGFnXCIgc3R5bGU9e3sgY29sb3I6IGMsIGJhY2tncm91bmQ6IGAke2N9MWFgIH19PlxyXG4gICAgICB7U1RBVFVTW3N0YXR1c10gPz8gc3RhdHVzfVxyXG4gICAgPC9zcGFuPlxyXG4gIClcclxufVxyXG5cclxuY29uc3Qgam9iTGluayA9IChpZDogc3RyaW5nKSA9PiBgJHtST09UfS9yZXNvdXJjZXMvaW1wb3J0X2pvYnMvcmVjb3Jkcy8ke2lkfS9zaG93YFxyXG5cclxuY29uc3QgRGFzaGJvYXJkID0gKCkgPT4ge1xyXG4gIGNvbnN0IFtkYXRhLCBzZXREYXRhXSA9IHVzZVN0YXRlPGFueT4obnVsbClcclxuICBjb25zdCBbZXJyb3IsIHNldEVycm9yXSA9IHVzZVN0YXRlPHN0cmluZyB8IG51bGw+KG51bGwpXHJcbiAgY29uc3QgW2xvYWRpbmcsIHNldExvYWRpbmddID0gdXNlU3RhdGUoZmFsc2UpXHJcbiAgY29uc3QgW2JyLCBzZXRCcl0gPSB1c2VTdGF0ZSgnJylcclxuICBjb25zdCBbdGFyZ2V0LCBzZXRUYXJnZXRdID0gdXNlU3RhdGUoJycpXHJcbiAgY29uc3QgW2ZUeXBlLCBzZXRGVHlwZV0gPSB1c2VTdGF0ZSgnJylcclxuICBjb25zdCBbZlN0YXR1cywgc2V0RlN0YXR1c10gPSB1c2VTdGF0ZSgnJylcclxuICBjb25zdCBbYWxsQ2l0aWVzLCBzZXRBbGxDaXRpZXNdID0gdXNlU3RhdGUoZmFsc2UpXHJcblxyXG4gIGNvbnN0IGxvYWQgPSB1c2VDYWxsYmFjaygoKSA9PiB7XHJcbiAgICBzZXRMb2FkaW5nKHRydWUpXHJcbiAgICBzZXRFcnJvcihudWxsKVxyXG4gICAgYXBpXHJcbiAgICAgIC5nZXREYXNoYm9hcmQoeyBwYXJhbXM6IHsgLi4uKGJyID8geyBiciB9IDoge30pLCAuLi4odGFyZ2V0ID8geyB0YXJnZXQgfSA6IHt9KSB9IH0pXHJcbiAgICAgIC50aGVuKChyZXM6IGFueSkgPT4gc2V0RGF0YShyZXMuZGF0YSkpXHJcbiAgICAgIC5jYXRjaCgoZTogYW55KSA9PiBzZXRFcnJvcihlPy5tZXNzYWdlID8/ICfQndC1INGD0LTQsNC70L7RgdGMINC30LDQs9GA0YPQt9C40YLRjCDQtNCw0L3QvdGL0LUnKSlcclxuICAgICAgLmZpbmFsbHkoKCkgPT4gc2V0TG9hZGluZyhmYWxzZSkpXHJcbiAgfSwgW2JyLCB0YXJnZXRdKVxyXG5cclxuICB1c2VFZmZlY3QobG9hZCwgW2xvYWRdKVxyXG5cclxuICBjb25zdCBoaXN0b3J5ID0gdXNlTWVtbyhcclxuICAgICgpID0+XHJcbiAgICAgIChkYXRhPy5oaXN0b3J5ID8/IFtdKS5maWx0ZXIoXHJcbiAgICAgICAgKGg6IGFueSkgPT5cclxuICAgICAgICAgICghZlR5cGUgfHwgaC5qb2JUeXBlID09PSBmVHlwZSkgJiZcclxuICAgICAgICAgICghZlN0YXR1cyB8fCAoZlN0YXR1cyA9PT0gJ3N0YWxlJyA/IGguc3RhbGUgOiBoLnN0YXR1cyA9PT0gZlN0YXR1cyAmJiAhaC5zdGFsZSkpLFxyXG4gICAgICApLFxyXG4gICAgW2RhdGEsIGZUeXBlLCBmU3RhdHVzXSxcclxuICApXHJcblxyXG4gIGlmICghZGF0YSkge1xyXG4gICAgcmV0dXJuIChcclxuICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWRcIj5cclxuICAgICAgICA8c3R5bGU+e0NTU308L3N0eWxlPlxyXG4gICAgICAgIDxwIGNsYXNzTmFtZT1cInNtZC1tdXRlXCI+e2Vycm9yID8gYNCe0YjQuNCx0LrQsDogJHtlcnJvcn1gIDogJ9CX0LDQs9GA0YPQttCw0Y4g0LTQsNC90L3Ri9C14oCmJ308L3A+XHJcbiAgICAgICAge2Vycm9yICYmIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIG9uQ2xpY2s9e2xvYWR9PtCf0L7QstGC0L7RgNC40YLRjDwvYnV0dG9uPn1cclxuICAgICAgPC9kaXY+XHJcbiAgICApXHJcbiAgfVxyXG5cclxuICBjb25zdCBjaGFydE1heCA9IE1hdGgubWF4KDEsIC4uLmRhdGEuY2hhcnQubWFwKChjOiBhbnkpID0+IGMuc3VjY2VzcyArIGMucGFydGlhbCArIGMuZmFpbGVkICsgYy5ydW5uaW5nKSlcclxuXHJcbiAgcmV0dXJuIChcclxuICAgIDxkaXYgY2xhc3NOYW1lPVwic21kXCI+XHJcbiAgICAgIDxzdHlsZT57Q1NTfTwvc3R5bGU+XHJcblxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1oZWFkXCI+XHJcbiAgICAgICAgPGRpdj5cclxuICAgICAgICAgIDxoMj57ZGF0YS5oZWFkbGluZX08L2gyPlxyXG4gICAgICAgICAgPHA+0KHQvtGB0YLQvtGP0L3QuNC1INC90LAge2R0KGRhdGEuZ2VuZXJhdGVkQXQpfXtlcnJvciA/IGAgwrcg0L3QtSDRg9C00LDQu9C+0YHRjCDQvtCx0L3QvtCy0LjRgtGMOiAke2Vycm9yfWAgOiAnJ308L3A+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtY3RsXCI+XHJcbiAgICAgICAgICA8c2VsZWN0IGlkPVwic21kLWNpdHlcIiBhcmlhLWxhYmVsPVwi0JPQvtGA0L7QtFwiIHZhbHVlPXticn0gb25DaGFuZ2U9eyhlKSA9PiBzZXRCcihlLnRhcmdldC52YWx1ZSl9PlxyXG4gICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwiXCI+0JLRgdC1INCz0L7RgNC+0LTQsCAoe2RhdGEuY2l0eU9wdGlvbnMubGVuZ3RofSk8L29wdGlvbj5cclxuICAgICAgICAgICAge2RhdGEuY2l0eU9wdGlvbnMubWFwKChjOiBhbnkpID0+IChcclxuICAgICAgICAgICAgICA8b3B0aW9uIGtleT17Yy5icn0gdmFsdWU9e2MuYnJ9PntjLm5hbWV9PC9vcHRpb24+XHJcbiAgICAgICAgICAgICkpfVxyXG4gICAgICAgICAgPC9zZWxlY3Q+XHJcbiAgICAgICAgICA8c2VsZWN0IGlkPVwic21kLXRhcmdldFwiIGFyaWEtbGFiZWw9XCLQn9C70L7RidCw0LTQutCwXCIgdmFsdWU9e3RhcmdldH0gb25DaGFuZ2U9eyhlKSA9PiBzZXRUYXJnZXQoZS50YXJnZXQudmFsdWUpfT5cclxuICAgICAgICAgICAgPG9wdGlvbiB2YWx1ZT1cIlwiPldFQiArIEFQUDwvb3B0aW9uPlxyXG4gICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwiV0VCXCI+V0VCPC9vcHRpb24+XHJcbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJBUFBcIj5BUFA8L29wdGlvbj5cclxuICAgICAgICAgIDwvc2VsZWN0PlxyXG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgb25DbGljaz17bG9hZH0gZGlzYWJsZWQ9e2xvYWRpbmd9Pntsb2FkaW5nID8gJ9Ce0LHQvdC+0LLQu9GP0Y7igKYnIDogJ9Ce0LHQvdC+0LLQuNGC0YwnfTwvYnV0dG9uPlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICA8L2Rpdj5cclxuXHJcbiAgICAgIHtkYXRhLmFsZXJ0cy5tYXAoKGE6IGFueSkgPT4gKFxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWFsZXJ0XCIgcm9sZT1cInN0YXR1c1wiIGtleT17YS5qb2JJZH0+XHJcbiAgICAgICAgICA8Yj57YS5sYWJlbH06IHthLnN0YXR1cyA9PT0gJ3N0YWxlJyA/ICfQt9Cw0L/Rg9GB0Log0LfQsNCy0LjRgScgOiBhLnN0YXR1cyA9PT0gJ2ZhaWxlZCcgPyAn0L/QvtGB0LvQtdC00L3QuNC5INC30LDQv9GD0YHQuiDRgSDQvtGI0LjQsdC60L7QuScgOiAn0L/QvtGB0LvQtdC00L3QuNC5INC30LDQv9GD0YHQuiDQt9Cw0LLQtdGA0YjQuNC70YHRjyDRh9Cw0YHRgtC40YfQvdC+J308L2I+XHJcbiAgICAgICAgICB7JyAnfXtkdChhLnN0YXJ0ZWRBdCl9e2EuZXJyb3IgPyBgIOKAlCAke2EuZXJyb3J9YCA6ICcnfS4gPGEgaHJlZj17am9iTGluayhhLmpvYklkKX0+0J/QvtC00YDQvtCx0L3QtdC1PC9hPlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICApKX1cclxuXHJcbiAgICAgIDxzZWN0aW9uIGNsYXNzTmFtZT1cInNtZC1rcGlzXCI+XHJcbiAgICAgICAge2RhdGEua3Bpcy5tYXAoKGs6IGFueSkgPT4gKFxyXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtY2FyZCBzbWQta1wiIGtleT17ay5rZXl9PlxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cImxcIj57ay5sYWJlbH08L2Rpdj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJ2XCIgc3R5bGU9e2sudG9uZSAmJiBrLnRvbmUgIT09ICdtdXRlZCcgPyB7IGNvbG9yOiBUT05FW2sudG9uZV0gfSA6IHVuZGVmaW5lZH0+e2sudmFsdWV9PC9kaXY+XHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic1wiPntrLm5vdGV9PC9kaXY+XHJcbiAgICAgICAgICAgIHtrLmJhciAmJiAoXHJcbiAgICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtYmFyXCI+XHJcbiAgICAgICAgICAgICAgICB7ay5iYXIubWFwKChiOiBhbnksIGk6IG51bWJlcikgPT4gKFxyXG4gICAgICAgICAgICAgICAgICA8c3BhbiBrZXk9e2l9IHN0eWxlPXt7IHdpZHRoOiBgJHtiLnBjdH0lYCwgYmFja2dyb3VuZDogVE9ORVtiLnRvbmVdIH19IC8+XHJcbiAgICAgICAgICAgICAgICApKX1cclxuICAgICAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgICAgKX1cclxuICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICkpfVxyXG4gICAgICA8L3NlY3Rpb24+XHJcblxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1yb3dcIj5cclxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jYXJkXCI+XHJcbiAgICAgICAgICA8aDM+0JTQsNC90L3Ri9C1INC/0L4g0LPQvtGA0L7QtNCw0LwgPHNtYWxsPtC/0L7Qt9C40YbQuNC4IHt0YXJnZXQgfHwgJ1dFQiArIEFQUCd9PC9zbWFsbD48L2gzPlxyXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtc2Nyb2xsXCI+XHJcbiAgICAgICAgICAgIDx0YWJsZT5cclxuICAgICAgICAgICAgICA8dGhlYWQ+XHJcbiAgICAgICAgICAgICAgICA8dHI+XHJcbiAgICAgICAgICAgICAgICAgIDx0aD7Qk9C+0YDQvtC0PC90aD48dGggY2xhc3NOYW1lPVwiblwiPtCf0L7Qt9C40YbQuNC5PC90aD48dGggY2xhc3NOYW1lPVwiblwiPtCd0LXQstCw0LvQuNC00L3Ri9GFPC90aD5cclxuICAgICAgICAgICAgICAgICAgPHRoIGNsYXNzTmFtZT1cIm5cIj7QndC10YIg0LIg0L3QsNC70LjRh9C40Lg8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+UkFHLCAlPC90aD5cclxuICAgICAgICAgICAgICAgICAgPHRoIGNsYXNzTmFtZT1cIm5cIj7QodGC0YDQsNC90LjRhiDRgdCw0LnRgtCwPC90aD48dGg+0JfQsNCz0YDRg9C20LXQvdC+PC90aD5cclxuICAgICAgICAgICAgICAgIDwvdHI+XHJcbiAgICAgICAgICAgICAgPC90aGVhZD5cclxuICAgICAgICAgICAgICA8dGJvZHk+XHJcbiAgICAgICAgICAgICAgICB7ZGF0YS5jaXRpZXMubGVuZ3RoID09PSAwICYmIChcclxuICAgICAgICAgICAgICAgICAgPHRyPjx0ZCBjb2xTcGFuPXs3fSBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPtCT0L7RgNC+0LTQvtCyINC90LXRgiDigJQg0LfQsNC/0YPRgdGC0LjRgtC1INC40LzQv9C+0YDRgiDQs9C+0YDQvtC00L7QsjwvdGQ+PC90cj5cclxuICAgICAgICAgICAgICAgICl9XHJcbiAgICAgICAgICAgICAgICB7KGFsbENpdGllcyA/IGRhdGEuY2l0aWVzIDogZGF0YS5jaXRpZXMuc2xpY2UoMCwgQ0lUWV9ST1dTKSkubWFwKChjOiBhbnkpID0+IChcclxuICAgICAgICAgICAgICAgICAgPHRyIGtleT17Yy5icn0+XHJcbiAgICAgICAgICAgICAgICAgICAgPHRkPntjLm5hbWV9eyFjLmlzQWN0aXZlICYmIDxzcGFuIGNsYXNzTmFtZT1cInNtZC1tdXRlXCI+ICjQvtGC0LrQu9GO0YfRkdC9KTwvc3Bhbj59PC90ZD5cclxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiPntjLnBvc2l0aW9ucy50b0xvY2FsZVN0cmluZygncnUtUlUnKX08L3RkPlxyXG4gICAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCIgc3R5bGU9e2MuaW52YWxpZCA/IHsgY29sb3I6IFRPTkUuYmFkIH0gOiB1bmRlZmluZWR9PntjLmludmFsaWR9PC90ZD5cclxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiPntjLnVuYXZhaWxhYmxlfTwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgICAgPHRkIGNsYXNzTmFtZT1cIm5cIiBzdHlsZT17eyBjb2xvcjogYy5yYWdQY3QgPT09IG51bGwgPyB1bmRlZmluZWQgOiBUT05FW2MucmFnUGN0ID49IDEwMCA/ICdvaycgOiBjLnJhZ1BjdCA+PSA5MCA/ICd3YXJuJyA6ICdiYWQnXSB9fT5cclxuICAgICAgICAgICAgICAgICAgICAgIHtjLnJhZ1BjdCA9PT0gbnVsbCA/ICfigJQnIDogYy5yYWdQY3QudG9Mb2NhbGVTdHJpbmcoJ3J1LVJVJyl9XHJcbiAgICAgICAgICAgICAgICAgICAgPC90ZD5cclxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiIHN0eWxlPXtjLnNpdGVQYWdlcyA/IHVuZGVmaW5lZCA6IHsgY29sb3I6IFRPTkUud2FybiB9fT57Yy5zaXRlUGFnZXMgfHwgJ9C90LXRgid9PC90ZD5cclxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwic21kLW11dGVcIiBzdHlsZT17eyB3aGl0ZVNwYWNlOiAnbm93cmFwJyB9fT57ZHRTaG9ydChjLmxhc3RJbXBvcnRlZCl9PC90ZD5cclxuICAgICAgICAgICAgICAgICAgPC90cj5cclxuICAgICAgICAgICAgICAgICkpfVxyXG4gICAgICAgICAgICAgIDwvdGJvZHk+XHJcbiAgICAgICAgICAgIDwvdGFibGU+XHJcbiAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgIHtkYXRhLmNpdGllcy5sZW5ndGggPiBDSVRZX1JPV1MgJiYgKFxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1mb290XCI+XHJcbiAgICAgICAgICAgICAgPHNwYW4+e2FsbENpdGllcyA/IGDQktGB0LUgJHtkYXRhLmNpdGllcy5sZW5ndGh9YCA6IGDQn9C10YDQstGL0LUgJHtDSVRZX1JPV1N9INC40LcgJHtkYXRhLmNpdGllcy5sZW5ndGh9YH0sINC/0YDQvtCx0LvQtdC80L3Ri9C1INGB0LLQtdGA0YXRgzwvc3Bhbj5cclxuICAgICAgICAgICAgICA8YSBocmVmPVwiI1wiIG9uQ2xpY2s9eyhlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgc2V0QWxsQ2l0aWVzKCFhbGxDaXRpZXMpIH19PlxyXG4gICAgICAgICAgICAgICAge2FsbENpdGllcyA/ICfQodCy0LXRgNC90YPRgtGMJyA6ICfQn9C+0LrQsNC30LDRgtGMINCy0YHQtSd9XHJcbiAgICAgICAgICAgICAgPC9hPlxyXG4gICAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgICl9XHJcbiAgICAgICAgPC9kaXY+XHJcblxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWNhcmRcIj5cclxuICAgICAgICAgIDxoMz7QodCy0LXQttC10YHRgtGMINC00LDQvdC90YvRhSA8c21hbGw+0L/QvtGB0LvQtdC00L3QuNC5INC30LDQv9GD0YHQujwvc21hbGw+PC9oMz5cclxuICAgICAgICAgIDx1bCBjbGFzc05hbWU9XCJzbWQtZnJlc2hcIj5cclxuICAgICAgICAgICAge2RhdGEuZnJlc2huZXNzLm1hcCgoZjogYW55KSA9PiAoXHJcbiAgICAgICAgICAgICAgPGxpIGtleT17Zi5qb2JUeXBlfT5cclxuICAgICAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FW2YudG9uZV0gfX0gLz57Zi5sYWJlbH08L3NwYW4+XHJcbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiIHN0eWxlPXt7IHRleHRBbGlnbjogJ3JpZ2h0JyB9fT57YWdvKGYubGFzdFJ1bkF0KX08L3NwYW4+XHJcbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPlxyXG4gICAgICAgICAgICAgICAgICB7Zi5sYXN0U3RhdHVzID8gU1RBVFVTW2YubGFzdFN0YXR1c10gPz8gZi5sYXN0U3RhdHVzIDogJ9C30LDQv9C40YHQtdC5INC90LXRgid9XHJcbiAgICAgICAgICAgICAgICAgIHtmLmxhc3RTdWNjZXNzQXQgJiYgZi5sYXN0U3RhdHVzICE9PSAnc3VjY2VzcycgPyBgIMK3INGD0YHQv9C10YjQvdC+ICR7YWdvKGYubGFzdFN1Y2Nlc3NBdCl9YCA6ICcnfVxyXG4gICAgICAgICAgICAgICAgPC9zcGFuPlxyXG4gICAgICAgICAgICAgIDwvbGk+XHJcbiAgICAgICAgICAgICkpfVxyXG4gICAgICAgICAgPC91bD5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgPC9kaXY+XHJcblxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jYXJkXCIgc3R5bGU9e3sgbWFyZ2luQm90dG9tOiAyNCB9fT5cclxuICAgICAgICA8aDM+XHJcbiAgICAgICAgICDQl9Cw0L/Rg9GB0LrQuCDQt9CwIDE0INC00L3QtdC5XHJcbiAgICAgICAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbGVnXCI+XHJcbiAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FLm9rIH19IC8+0YPRgdC/0LXRiNC90L48L3NwYW4+XHJcbiAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FLndhcm4gfX0gLz7Rh9Cw0YHRgtC40YfQvdC+PC9zcGFuPlxyXG4gICAgICAgICAgICA8c3Bhbj48c3BhbiBjbGFzc05hbWU9XCJzbWQtZG90XCIgc3R5bGU9e3sgYmFja2dyb3VuZDogVE9ORS5iYWQgfX0gLz7QvtGI0LjQsdC60LA8L3NwYW4+XHJcbiAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FLmluZm8gfX0gLz7QstGL0L/QvtC70L3Rj9C10YLRgdGPPC9zcGFuPlxyXG4gICAgICAgICAgPC9zcGFuPlxyXG4gICAgICAgIDwvaDM+XHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtY2hhcnRcIj5cclxuICAgICAgICAgIHtkYXRhLmNoYXJ0Lm1hcCgoYzogYW55KSA9PiAoXHJcbiAgICAgICAgICAgIDxkaXYga2V5PXtjLmRheX0gdGl0bGU9e2Ake2MuZGF5fTogJHtjLnN1Y2Nlc3N9INGD0YHQv9C10YjQvdC+LCAke2MucGFydGlhbH0g0YfQsNGB0YLQuNGH0L3QviwgJHtjLmZhaWxlZH0g0L7RiNC40LHQvtC6YH0+XHJcbiAgICAgICAgICAgICAge1tbYy5zdWNjZXNzLCBUT05FLm9rXSwgW2MucGFydGlhbCwgVE9ORS53YXJuXSwgW2MuZmFpbGVkLCBUT05FLmJhZF0sIFtjLnJ1bm5pbmcsIFRPTkUuaW5mb11dLm1hcChcclxuICAgICAgICAgICAgICAgIChbdiwgY29sb3JdOiBhbnksIGk6IG51bWJlcikgPT5cclxuICAgICAgICAgICAgICAgICAgdiA/IDxzcGFuIGtleT17aX0gc3R5bGU9e3sgaGVpZ2h0OiBgJHsodiAvIGNoYXJ0TWF4KSAqIDEwMH0lYCwgYmFja2dyb3VuZDogY29sb3IgfX0gLz4gOiBudWxsLFxyXG4gICAgICAgICAgICAgICl9XHJcbiAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgKSl9XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtZGF5c1wiPntkYXRhLmNoYXJ0Lm1hcCgoYzogYW55KSA9PiA8c3BhbiBrZXk9e2MuZGF5fT57Yy5sYWJlbH08L3NwYW4+KX08L2Rpdj5cclxuICAgICAgPC9kaXY+XHJcblxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jYXJkXCI+XHJcbiAgICAgICAgPGgzPlxyXG4gICAgICAgICAg0JjRgdGC0L7RgNC40Y8g0L7QsdC90L7QstC70LXQvdC40LlcclxuICAgICAgICAgIDxzcGFuIGNsYXNzTmFtZT1cInNtZC1maWx0ZXJzXCI+XHJcbiAgICAgICAgICAgIDxzZWxlY3QgaWQ9XCJzbWQtZnR5cGVcIiBhcmlhLWxhYmVsPVwi0KLQuNC/XCIgdmFsdWU9e2ZUeXBlfSBvbkNoYW5nZT17KGUpID0+IHNldEZUeXBlKGUudGFyZ2V0LnZhbHVlKX0+XHJcbiAgICAgICAgICAgICAgPG9wdGlvbiB2YWx1ZT1cIlwiPtCS0YHQtSDRgtC40L/Rizwvb3B0aW9uPlxyXG4gICAgICAgICAgICAgIHtkYXRhLmpvYlR5cGVzLm1hcCgodDogYW55KSA9PiA8b3B0aW9uIGtleT17dC52YWx1ZX0gdmFsdWU9e3QudmFsdWV9Pnt0LmxhYmVsfTwvb3B0aW9uPil9XHJcbiAgICAgICAgICAgIDwvc2VsZWN0PlxyXG4gICAgICAgICAgICA8c2VsZWN0IGlkPVwic21kLWZzdGF0dXNcIiBhcmlhLWxhYmVsPVwi0KHRgtCw0YLRg9GBXCIgdmFsdWU9e2ZTdGF0dXN9IG9uQ2hhbmdlPXsoZSkgPT4gc2V0RlN0YXR1cyhlLnRhcmdldC52YWx1ZSl9PlxyXG4gICAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJcIj7QktGB0LUg0YHRgtCw0YLRg9GB0Ys8L29wdGlvbj5cclxuICAgICAgICAgICAgICB7T2JqZWN0LmVudHJpZXMoU1RBVFVTKS5tYXAoKFt2LCBsXSkgPT4gPG9wdGlvbiBrZXk9e3Z9IHZhbHVlPXt2fT57bH08L29wdGlvbj4pfVxyXG4gICAgICAgICAgICA8L3NlbGVjdD5cclxuICAgICAgICAgIDwvc3Bhbj5cclxuICAgICAgICA8L2gzPlxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLXNjcm9sbFwiPlxyXG4gICAgICAgICAgPHRhYmxlPlxyXG4gICAgICAgICAgICA8dGhlYWQ+XHJcbiAgICAgICAgICAgICAgPHRyPlxyXG4gICAgICAgICAgICAgICAgPHRoPtCd0LDRh9Cw0LvQvjwvdGg+PHRoPtCi0LjQvzwvdGg+PHRoPtCT0L7RgNC+0LQ8L3RoPjx0aD7Qn9C70L7RidCw0LTQutCwPC90aD5cclxuICAgICAgICAgICAgICAgIDx0aD7QodGC0LDRgtGD0YE8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+0JTQu9C40YLQtdC70YzQvdC+0YHRgtGMPC90aD48dGg+0KDQtdC30YPQu9GM0YLQsNGCPC90aD5cclxuICAgICAgICAgICAgICA8L3RyPlxyXG4gICAgICAgICAgICA8L3RoZWFkPlxyXG4gICAgICAgICAgICA8dGJvZHk+XHJcbiAgICAgICAgICAgICAge2hpc3RvcnkubGVuZ3RoID09PSAwICYmIChcclxuICAgICAgICAgICAgICAgIDx0cj48dGQgY29sU3Bhbj17N30gY2xhc3NOYW1lPVwic21kLW11dGVcIj7QndC10YIg0LfQsNC/0YPRgdC60L7QsntmVHlwZSB8fCBmU3RhdHVzID8gJyDQv9C+INGE0LjQu9GM0YLRgNGDJyA6ICcnfTwvdGQ+PC90cj5cclxuICAgICAgICAgICAgICApfVxyXG4gICAgICAgICAgICAgIHtoaXN0b3J5Lm1hcCgoaDogYW55KSA9PiAoXHJcbiAgICAgICAgICAgICAgICA8dHIga2V5PXtoLmlkfT5cclxuICAgICAgICAgICAgICAgICAgPHRkIHN0eWxlPXt7IHdoaXRlU3BhY2U6ICdub3dyYXAnIH19PjxhIGhyZWY9e2pvYkxpbmsoaC5pZCl9PntkdChoLnN0YXJ0ZWRBdCl9PC9hPjwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgIDx0ZD57aC5sYWJlbH08L3RkPlxyXG4gICAgICAgICAgICAgICAgICA8dGQ+e2guY2l0eX08L3RkPlxyXG4gICAgICAgICAgICAgICAgICA8dGQ+e2gudGFyZ2V0fTwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgIDx0ZD48VGFnIHN0YXR1cz17aC5zdGFsZSA/ICdzdGFsZScgOiBoLnN0YXR1c30gLz48L3RkPlxyXG4gICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiIHN0eWxlPXt7IHdoaXRlU3BhY2U6ICdub3dyYXAnIH19PntkdXJhdGlvbihoLmR1cmF0aW9uTXMpfTwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgIDx0ZD5cclxuICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPntoLnN1bW1hcnkgfHwgJ+KAlCd9PC9zcGFuPlxyXG4gICAgICAgICAgICAgICAgICAgIHtoLmVycm9yICYmIDxkaXYgY2xhc3NOYW1lPVwic21kLWVyclwiPntoLmVycm9yLmxlbmd0aCA+IDMwMCA/IGAke2guZXJyb3Iuc2xpY2UoMCwgMzAwKX3igKZgIDogaC5lcnJvcn08L2Rpdj59XHJcbiAgICAgICAgICAgICAgICAgIDwvdGQ+XHJcbiAgICAgICAgICAgICAgICA8L3RyPlxyXG4gICAgICAgICAgICAgICkpfVxyXG4gICAgICAgICAgICA8L3Rib2R5PlxyXG4gICAgICAgICAgPC90YWJsZT5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1mb290XCI+XHJcbiAgICAgICAgICA8c3Bhbj7Qn9C+0LrQsNC30LDQvdC+IHtoaXN0b3J5Lmxlbmd0aH0g0LjQtyB7ZGF0YS5oaXN0b3J5VG90YWx9INC30LDQv9GD0YHQutC+0LI8L3NwYW4+XHJcbiAgICAgICAgICA8YSBocmVmPXtgJHtST09UfS9yZXNvdXJjZXMvaW1wb3J0X2pvYnNgfT7QktGB0LUg0LfQsNC/0LjRgdC4INCyIEltcG9ydCBKb2JzIOKGkjwvYT5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgPC9kaXY+XHJcbiAgICA8L2Rpdj5cclxuICApXHJcbn1cclxuXHJcbmV4cG9ydCBkZWZhdWx0IERhc2hib2FyZFxyXG4iLCJpbXBvcnQgUmVhY3QsIHsgdXNlQ2FsbGJhY2ssIHVzZUVmZmVjdCwgdXNlU3RhdGUgfSBmcm9tICdyZWFjdCdcbmltcG9ydCB7IEFwaUNsaWVudCB9IGZyb20gJ2FkbWluanMnXG5cbi8vIMKr0J3QsNGB0YLRgNC+0LnQutC4IOKGkiDQodC/0YDQsNCy0L7Rh9C90LjQuiDQmtCR0JbQoyDihpIg0JjQvNC/0L7RgNGC0LjRgNC+0LLQsNGC0YzCuyAoc3BlYyAwMjUpLiBTdGF0dXMgY29tZXMgZnJvbSB0aGVcbi8vIGBpbXBvcnRgIGFjdGlvbiBoYW5kbGVyOyB0aGUgZmlsZSBnb2VzIHRvIFBPU1QgL2FkbWluL2FwaS9udXRyaXRpb24vaW1wb3J0LlxuXG5jb25zdCBhcGkgPSBuZXcgQXBpQ2xpZW50KClcbmNvbnN0IFJPT1QgPSAnL2FkbWluJ1xuY29uc3QgUkVTT1VSQ0UgPSAnbnV0cml0aW9uX2RvY3VtZW50cydcblxudHlwZSBTdGF0cyA9IFJlY29yZDxzdHJpbmcsIGFueT5cbmludGVyZmFjZSBTdGF0dXMge1xuICBjdXJyZW50OiB7XG4gICAgaWQ6IHN0cmluZzsgdGl0bGU6IHN0cmluZzsgZGF0ZTogc3RyaW5nOyBpdGVtczogbnVtYmVyOyBpbmNvbXBsZXRlOiBudW1iZXJcbiAgICBpbXBvcnRlZEF0OiBzdHJpbmcgfCBudWxsOyBmaWxlSGFzaDogc3RyaW5nXG4gIH0gfCBudWxsXG4gIGxhc3RKb2I6IHtcbiAgICBzdGF0dXM6IHN0cmluZzsgc3RhcnRlZEF0OiBzdHJpbmcgfCBudWxsOyBmaW5pc2hlZEF0OiBzdHJpbmcgfCBudWxsXG4gICAgZXJyb3I6IHN0cmluZyB8IG51bGw7IHN0YXRzOiBTdGF0cyB8IG51bGxcbiAgfSB8IG51bGxcbiAgcnVubmluZzogYm9vbGVhblxuICBtYXhCeXRlczogbnVtYmVyXG59XG5cbmNvbnN0IENTUyA9IGBcbi5zbW57cGFkZGluZzoyOHB4IDMycHggNDhweDttYXgtd2lkdGg6MTEwMHB4O2ZvbnQ6MTVweC8xLjUgUm9ib3RvLHN5c3RlbS11aSxzYW5zLXNlcmlmO2NvbG9yOiMxYzFjMzh9XG4uc21uICp7Ym94LXNpemluZzpib3JkZXItYm94O21pbi13aWR0aDowfVxuLnNtbiBoMntmb250LXNpemU6MzBweDtmb250LXdlaWdodDozMDA7bWFyZ2luOjAgMCA2cHh9XG4uc21uIHAuc3Vie21hcmdpbjowIDAgMjBweDtjb2xvcjojNmM2YzhhO2ZvbnQtc2l6ZToxNHB4fVxuLnNtbi1jYXJke2JhY2tncm91bmQ6I2ZmZjtib3JkZXI6MXB4IHNvbGlkICNlZWVlZWY7Ym9yZGVyLXJhZGl1czo0cHg7Ym94LXNoYWRvdzowIDFweCA2cHggcmdiYSg1Niw1NiwxMjAsLjA2KTttYXJnaW4tYm90dG9tOjIwcHh9XG4uc21uLWNhcmQ+aDN7Zm9udC1zaXplOjE2cHg7Zm9udC13ZWlnaHQ6NTAwO21hcmdpbjowO3BhZGRpbmc6MTRweCAyMHB4O2JvcmRlci1ib3R0b206MXB4IHNvbGlkICNlZWVlZWZ9XG4uc21uLWJvZHl7cGFkZGluZzoxNnB4IDIwcHh9XG4uc21uLWdyaWR7ZGlzcGxheTpncmlkO2dyaWQtdGVtcGxhdGUtY29sdW1uczpyZXBlYXQoYXV0by1maWxsLG1pbm1heCgxODBweCwxZnIpKTtnYXA6MTJweCAyMHB4fVxuLnNtbi1ncmlkIC5se2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGF9XG4uc21uLWdyaWQgLnZ7Zm9udC1zaXplOjIwcHg7Zm9udC13ZWlnaHQ6MzAwO292ZXJmbG93LXdyYXA6YW55d2hlcmV9XG4uc21uLWZvcm17ZGlzcGxheTpmbGV4O2ZsZXgtd3JhcDp3cmFwO2dhcDoxMnB4O2FsaWduLWl0ZW1zOmZsZXgtZW5kfVxuLnNtbi1mb3JtIGxhYmVse2Rpc3BsYXk6ZmxleDtmbGV4LWRpcmVjdGlvbjpjb2x1bW47Z2FwOjRweDtmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhfVxuLnNtbiBpbnB1dFt0eXBlPWRhdGVdLC5zbW4gaW5wdXRbdHlwZT1maWxlXXtmb250OmluaGVyaXQ7Zm9udC1zaXplOjE0cHg7aGVpZ2h0OjQwcHg7Ym9yZGVyOjFweCBzb2xpZCAjZTFlMWVhO2JvcmRlci1yYWRpdXM6NHB4O3BhZGRpbmc6NnB4IDEwcHg7YmFja2dyb3VuZDojZmZmO2NvbG9yOiMxYzFjMzh9XG4uc21uIGJ1dHRvbntmb250OmluaGVyaXQ7Zm9udC1zaXplOjE0cHg7aGVpZ2h0OjQwcHg7Ym9yZGVyOjFweCBzb2xpZCAjMzA0MGQ2O2JhY2tncm91bmQ6IzMwNDBkNjtjb2xvcjojZmZmO2JvcmRlci1yYWRpdXM6NHB4O3BhZGRpbmc6MCAxOHB4O2N1cnNvcjpwb2ludGVyfVxuLnNtbiBidXR0b246ZGlzYWJsZWR7b3BhY2l0eTouNjtjdXJzb3I6ZGVmYXVsdH1cbi5zbW4gYnV0dG9uOmZvY3VzLXZpc2libGUsLnNtbiBpbnB1dDpmb2N1cy12aXNpYmxle291dGxpbmU6MnB4IHNvbGlkICMzMDQwZDY7b3V0bGluZS1vZmZzZXQ6MnB4fVxuLnNtbi1ub3Rle2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGE7bWFyZ2luLXRvcDoxMHB4fVxuLnNtbi1hbGVydHtwYWRkaW5nOjEycHggMTZweDtib3JkZXItcmFkaXVzOjRweDttYXJnaW4tYm90dG9tOjE2cHg7Zm9udC1zaXplOjE0cHg7b3ZlcmZsb3ctd3JhcDphbnl3aGVyZX1cbi5zbW4tYWxlcnQuYmFke2JhY2tncm91bmQ6I2ZkZThlYTtib3JkZXI6MXB4IHNvbGlkICNmM2I1YmM7Y29sb3I6IzhhMDAxMH1cbi5zbW4tYWxlcnQub2t7YmFja2dyb3VuZDojZTRmNmVjO2JvcmRlcjoxcHggc29saWQgI2E5ZGNiZjtjb2xvcjojMGI1YzM1fVxuLnNtbi1hbGVydC5pbmZve2JhY2tncm91bmQ6I2VjZWVmZDtib3JkZXI6MXB4IHNvbGlkICNjM2M4ZjU7Y29sb3I6IzFkMmE5Y31cbi5zbW4gZGV0YWlsc3tib3JkZXItdG9wOjFweCBzb2xpZCAjZWVlZWVmO3BhZGRpbmc6MTBweCAyMHB4fVxuLnNtbiBzdW1tYXJ5e2N1cnNvcjpwb2ludGVyO2ZvbnQtc2l6ZToxNHB4fVxuLnNtbiB1bHttYXJnaW46OHB4IDAgMDtwYWRkaW5nLWxlZnQ6MjBweDtmb250LXNpemU6MTNweDttYXgtaGVpZ2h0OjMyMHB4O292ZXJmbG93OmF1dG99XG4uc21uIGxpe21hcmdpbjoycHggMH1cbi5zbW4gLm11dGV7Y29sb3I6IzZjNmM4YX1cbkBtZWRpYShtYXgtd2lkdGg6NzAwcHgpey5zbW57cGFkZGluZzoyMHB4IDE2cHggNDBweH19XG5gXG5cbmNvbnN0IGR0ID0gKGlzbzogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCkgPT5cbiAgaXNvXG4gICAgPyBuZXcgRGF0ZShpc28pLnRvTG9jYWxlU3RyaW5nKCdydS1SVScsIHtcbiAgICAgICAgZGF5OiAnMi1kaWdpdCcsIG1vbnRoOiAnMi1kaWdpdCcsIHllYXI6ICdudW1lcmljJywgaG91cjogJzItZGlnaXQnLCBtaW51dGU6ICcyLWRpZ2l0JyxcbiAgICAgIH0pXG4gICAgOiAn4oCUJ1xuY29uc3QgcnVEYXRlID0gKGQ6IHN0cmluZyB8IG51bGwgfCB1bmRlZmluZWQpID0+IChkID8gZC5zcGxpdCgnLScpLnJldmVyc2UoKS5qb2luKCcuJykgOiAn4oCUJylcblxuLyoqIFwi4oCmIDE3LjAxLjIwMjQucGRmXCIgb3IgXCIyMDI0LTAxLTE3LnBkZlwiIOKGkiBcIjIwMjQtMDEtMTdcIi4gKi9cbmZ1bmN0aW9uIGRhdGVGcm9tTmFtZShuYW1lOiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCBtID0gbmFtZS5tYXRjaCgvKFxcZHsyfSlcXC4oXFxkezJ9KVxcLihcXGR7NH0pLylcbiAgaWYgKG0pIHJldHVybiBgJHttWzNdfS0ke21bMl19LSR7bVsxXX1gXG4gIGNvbnN0IGlzbyA9IG5hbWUubWF0Y2goLyhcXGR7NH0pLShcXGR7Mn0pLShcXGR7Mn0pLylcbiAgcmV0dXJuIGlzbyA/IGAke2lzb1sxXX0tJHtpc29bMl19LSR7aXNvWzNdfWAgOiAnJ1xufVxuXG5jb25zdCBSRUFTT05TOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xuICBub19uYW1lOiAn0L3QtdGCINC90LDQt9Cy0LDQvdC40Y8nLFxuICBub19udW1iZXJzOiAn0L3QtdGCINGG0LjRhNGAJyxcbiAgbm9fY29tcG9zaXRpb246ICfQvdC10YIg0YHQvtGB0YLQsNCy0LAnLFxuICBjb21wb3NpdGlvbl9jdXQ6ICfRgdC+0YHRgtCw0LIg0L7QsdGA0LXQt9Cw0L0nLFxuICBtYWNyb3Nfb3Zlcl8xMDBnOiAn0JHQltCjINCx0L7Qu9GM0YjQtSAxMDAg0LMnLFxuICBrY2FsX292ZXJfOTAwOiAn0LHQvtC70YzRiNC1IDkwMCDQutC60LDQuycsXG4gIGtjYWxfbWlzbWF0Y2g6ICfQutC60LDQuyDQvdC1INGB0YXQvtC00Y/RgtGB0Y8g0YEg0JHQltCjJyxcbn1cblxuZnVuY3Rpb24gRmlnKHsgbGFiZWwsIHZhbHVlIH06IHsgbGFiZWw6IHN0cmluZzsgdmFsdWU6IFJlYWN0LlJlYWN0Tm9kZSB9KSB7XG4gIHJldHVybiAoXG4gICAgPGRpdj5cbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwibFwiPntsYWJlbH08L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwidlwiPnt2YWx1ZSA/PyAn4oCUJ308L2Rpdj5cbiAgICA8L2Rpdj5cbiAgKVxufVxuXG5mdW5jdGlvbiBMaXN0KHsgdGl0bGUsIGl0ZW1zLCByZW5kZXIgfTogeyB0aXRsZTogc3RyaW5nOyBpdGVtcz86IGFueVtdOyByZW5kZXI6ICh4OiBhbnkpID0+IFJlYWN0LlJlYWN0Tm9kZSB9KSB7XG4gIGlmICghaXRlbXM/Lmxlbmd0aCkgcmV0dXJuIG51bGxcbiAgcmV0dXJuIChcbiAgICA8ZGV0YWlscz5cbiAgICAgIDxzdW1tYXJ5Pnt0aXRsZX0gKHtpdGVtcy5sZW5ndGh9KTwvc3VtbWFyeT5cbiAgICAgIDx1bD57aXRlbXMubWFwKCh4LCBpKSA9PiA8bGkga2V5PXtpfT57cmVuZGVyKHgpfTwvbGk+KX08L3VsPlxuICAgIDwvZGV0YWlscz5cbiAgKVxufVxuXG5mdW5jdGlvbiBSZXN1bHQoeyBzdGF0cyB9OiB7IHN0YXRzOiBTdGF0cyB9KSB7XG4gIHJldHVybiAoXG4gICAgPD5cbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWJvZHlcIj5cbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tZ3JpZFwiPlxuICAgICAgICAgIDxGaWcgbGFiZWw9XCLQl9Cw0LPRgNGD0LbQtdC90L4g0L/QvtC30LjRhtC40LlcIiB2YWx1ZT17c3RhdHMuaW1wb3J0ZWR9IC8+XG4gICAgICAgICAgPEZpZyBsYWJlbD1cItCf0YDQvtC/0YPRidC10L3QviDRgdGC0YDQvtC6XCIgdmFsdWU9e3N0YXRzLnNraXBwZWR9IC8+XG4gICAgICAgICAgPEZpZyBsYWJlbD1cItCf0L7QtNC+0LfRgNC40YLQtdC70YzQvdGL0YVcIiB2YWx1ZT17c3RhdHMuc3VzcGljaW91c30gLz5cbiAgICAgICAgICA8RmlnIGxhYmVsPVwi0KLQvtCy0LDRgNC+0LIg0LrQsNGC0LDQu9C+0LPQsFwiIHZhbHVlPXtzdGF0cy5wcm9kdWN0c30gLz5cbiAgICAgICAgICA8RmlnIGxhYmVsPVwi0KHQvtCy0L/QsNC70L4g0YLQvtGH0L3QvlwiIHZhbHVlPXtzdGF0cy5leGFjdH0gLz5cbiAgICAgICAgICA8RmlnIGxhYmVsPVwi0J/QviDQv9C+0YXQvtC20LXQvNGDINC90LDQt9Cy0LDQvdC40Y5cIiB2YWx1ZT17c3RhdHMuZnV6enl9IC8+XG4gICAgICAgICAgPEZpZyBsYWJlbD1cItCR0LXQtyDQv9Cw0YDRi1wiIHZhbHVlPXtzdGF0cy51bm1hdGNoZWR9IC8+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICB7c3RhdHMuZmlsZU5hbWUgPyAoXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tbm90ZVwiPlxuICAgICAgICAgICAg0KTQsNC50Ls6IHtzdGF0cy5maWxlTmFtZX0sINC00L7QutGD0LzQtdC90YIg0L3QsCB7cnVEYXRlKHN0YXRzLmRvY3VtZW50RGF0ZSl9XG4gICAgICAgICAgICB7c3RhdHMuc291cmNlID09PSAnY2xpJyA/ICcgKNC30LDQs9GA0YPQttC10L0g0LrQvtC80LDQvdC00L7QuSknIDogJyd9XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICkgOiBudWxsfVxuICAgICAgPC9kaXY+XG4gICAgICA8TGlzdFxuICAgICAgICB0aXRsZT1cItCf0YDQvtC/0YPRidC10L3QvdGL0LUg0YHRgtGA0L7QutC4XCJcbiAgICAgICAgaXRlbXM9e3N0YXRzLnNraXBwZWRSb3dzfVxuICAgICAgICByZW5kZXI9eyhzKSA9PiA8PtGB0YLRgC4ge3MucGFnZX0sIHtSRUFTT05TW3MucmVhc29uXSA/PyBzLnJlYXNvbn06IDxzcGFuIGNsYXNzTmFtZT1cIm11dGVcIj7Cq3tzLnJhd33Cuzwvc3Bhbj48Lz59XG4gICAgICAvPlxuICAgICAgPExpc3RcbiAgICAgICAgdGl0bGU9XCLQn9C+0LTQvtC30YDQuNGC0LXQu9GM0L3Ri9C1INC/0L7Qt9C40YbQuNC4XCJcbiAgICAgICAgaXRlbXM9e3N0YXRzLnN1c3BpY2lvdXNSb3dzfVxuICAgICAgICByZW5kZXI9eyhzKSA9PiA8PtGB0YLRgC4ge3MucGFnZX0sIHtSRUFTT05TW3MucmVhc29uXSA/PyBzLnJlYXNvbn06IDxzcGFuIGNsYXNzTmFtZT1cIm11dGVcIj7Cq3tzLnJhd33Cuzwvc3Bhbj48Lz59XG4gICAgICAvPlxuICAgICAgPExpc3RcbiAgICAgICAgdGl0bGU9XCLQodC+0LLQv9Cw0LvQuCDQv9C+INC/0L7RhdC+0LbQtdC80YMg0L3QsNC30LLQsNC90LjRjiDigJQg0L/RgNC+0LLQtdGA0YzRgtC1XCJcbiAgICAgICAgaXRlbXM9e3N0YXRzLmZ1enp5UGFpcnN9XG4gICAgICAgIHJlbmRlcj17KHApID0+IDw+wqt7cC5wcm9kdWN0fcK7IOKGkiDCq3twLml0ZW19wrs8Lz59XG4gICAgICAvPlxuICAgICAgPExpc3QgdGl0bGU9XCLQotC+0LLQsNGA0Ysg0LrQsNGC0LDQu9C+0LPQsCDQsdC10Lcg0L/QsNGA0YtcIiBpdGVtcz17c3RhdHMudW5tYXRjaGVkTmFtZXN9IHJlbmRlcj17KG4pID0+IG59IC8+XG4gICAgPC8+XG4gIClcbn1cblxuY29uc3QgTnV0cml0aW9uSW1wb3J0ID0gKCkgPT4ge1xuICBjb25zdCBbc3RhdHVzLCBzZXRTdGF0dXNdID0gdXNlU3RhdGU8U3RhdHVzIHwgbnVsbD4obnVsbClcbiAgY29uc3QgW2xvYWRFcnJvciwgc2V0TG9hZEVycm9yXSA9IHVzZVN0YXRlPHN0cmluZyB8IG51bGw+KG51bGwpXG4gIGNvbnN0IFtmaWxlLCBzZXRGaWxlXSA9IHVzZVN0YXRlPEZpbGUgfCBudWxsPihudWxsKVxuICBjb25zdCBbZGF0ZSwgc2V0RGF0ZV0gPSB1c2VTdGF0ZSgnJylcbiAgY29uc3QgW2J1c3ksIHNldEJ1c3ldID0gdXNlU3RhdGUoZmFsc2UpXG4gIGNvbnN0IFttZXNzYWdlLCBzZXRNZXNzYWdlXSA9IHVzZVN0YXRlPHsgdG9uZTogJ29rJyB8ICdiYWQnIHwgJ2luZm8nOyB0ZXh0OiBzdHJpbmcgfSB8IG51bGw+KG51bGwpXG4gIGNvbnN0IFtyZXN1bHQsIHNldFJlc3VsdF0gPSB1c2VTdGF0ZTxTdGF0cyB8IG51bGw+KG51bGwpXG4gIC8vIEEgbmV3IGtleSBjbGVhcnMgdGhlIGZpbGUgaW5wdXQgYWZ0ZXIgYSBzdWNjZXNzZnVsIGltcG9ydC5cbiAgY29uc3QgW2lucHV0S2V5LCBzZXRJbnB1dEtleV0gPSB1c2VTdGF0ZSgwKVxuXG4gIGNvbnN0IGxvYWQgPSB1c2VDYWxsYmFjayhhc3luYyAoKSA9PiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJlczogYW55ID0gYXdhaXQgYXBpLnJlc291cmNlQWN0aW9uKHsgcmVzb3VyY2VJZDogUkVTT1VSQ0UsIGFjdGlvbk5hbWU6ICdpbXBvcnQnIH0pXG4gICAgICBzZXRTdGF0dXMocmVzLmRhdGEuc3RhdHVzKVxuICAgICAgc2V0TG9hZEVycm9yKG51bGwpXG4gICAgfSBjYXRjaCAoZTogYW55KSB7XG4gICAgICBzZXRMb2FkRXJyb3IoZT8ubWVzc2FnZSA/PyBTdHJpbmcoZSkpXG4gICAgfVxuICB9LCBbXSlcblxuICB1c2VFZmZlY3QoKCkgPT4geyBsb2FkKCkgfSwgW2xvYWRdKVxuXG4gIGNvbnN0IG9uRmlsZSA9IChlOiBSZWFjdC5DaGFuZ2VFdmVudDxIVE1MSW5wdXRFbGVtZW50PikgPT4ge1xuICAgIGNvbnN0IGYgPSBlLnRhcmdldC5maWxlcz8uWzBdID8/IG51bGxcbiAgICBzZXRGaWxlKGYpXG4gICAgc2V0TWVzc2FnZShudWxsKVxuICAgIGlmIChmKSBzZXREYXRlKGRhdGVGcm9tTmFtZShmLm5hbWUpKVxuICB9XG5cbiAgY29uc3QgdG9kYXkgPSBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApXG4gIGNvbnN0IHRvb0JpZyA9ICEhKGZpbGUgJiYgc3RhdHVzICYmIGZpbGUuc2l6ZSA+IHN0YXR1cy5tYXhCeXRlcylcbiAgY29uc3QgY2FuU3VibWl0ID0gISFmaWxlICYmICEhZGF0ZSAmJiAhYnVzeSAmJiAhdG9vQmlnXG5cbiAgY29uc3Qgc3VibWl0ID0gYXN5bmMgKCkgPT4ge1xuICAgIGlmICghZmlsZSB8fCAhZGF0ZSkgcmV0dXJuXG4gICAgaWYgKHN0YXR1cz8uY3VycmVudCAmJiAhd2luZG93LmNvbmZpcm0oXG4gICAgICBg0JTQtdC50YHRgtCy0YPRjtGJ0LjQuSDRgdC/0YDQsNCy0L7Rh9C90LjQuiDQvdCwICR7cnVEYXRlKHN0YXR1cy5jdXJyZW50LmRhdGUpfSAoJHtzdGF0dXMuY3VycmVudC5pdGVtc30g0L/QvtC30LjRhtC40LkpINCx0YPQtNC10YIg0YPQtNCw0LvRkdC9INC4INC30LDQvNC10L3RkdC9INC90L7QstGL0LwuINCf0YDQvtC00L7Qu9C20LjRgtGMP2AsXG4gICAgKSkgcmV0dXJuXG4gICAgc2V0QnVzeSh0cnVlKVxuICAgIHNldFJlc3VsdChudWxsKVxuICAgIHNldE1lc3NhZ2UoeyB0b25lOiAnaW5mbycsIHRleHQ6ICfQmNC80L/QvtGA0YIg0LjQtNGR0YI6INGA0LDQt9Cx0L7RgCBQREYg0LfQsNC90LjQvNCw0LXRgiDQtNC+INC80LjQvdGD0YLRi+KApicgfSlcbiAgICB0cnkge1xuICAgICAgY29uc3QgcXMgPSBuZXcgVVJMU2VhcmNoUGFyYW1zKHsgZGF0ZSwgbmFtZTogZmlsZS5uYW1lIH0pXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChgJHtST09UfS9hcGkvbnV0cml0aW9uL2ltcG9ydD8ke3FzfWAsIHtcbiAgICAgICAgbWV0aG9kOiAnUE9TVCcsXG4gICAgICAgIGhlYWRlcnM6IHsgJ2NvbnRlbnQtdHlwZSc6ICdhcHBsaWNhdGlvbi9wZGYnIH0sXG4gICAgICAgIGJvZHk6IGZpbGUsXG4gICAgICAgIGNyZWRlbnRpYWxzOiAnc2FtZS1vcmlnaW4nLFxuICAgICAgfSlcbiAgICAgIGNvbnN0IGJvZHkgPSBhd2FpdCByZXMuanNvbigpLmNhdGNoKCgpID0+IG51bGwpXG4gICAgICBpZiAocmVzLm9rICYmIGJvZHk/Lm9rKSB7XG4gICAgICAgIHNldFJlc3VsdChib2R5LnJlc3VsdClcbiAgICAgICAgc2V0TWVzc2FnZSh7IHRvbmU6ICdvaycsIHRleHQ6IGDQk9C+0YLQvtCy0L46INC30LDQs9GA0YPQttC10L3QviAke2JvZHkucmVzdWx0LmltcG9ydGVkfSDQv9C+0LfQuNGG0LjQuSwg0YHRgtCw0YDRi9C5INGB0L/RgNCw0LLQvtGH0L3QuNC6INC30LDQvNC10L3RkdC9LmAgfSlcbiAgICAgICAgc2V0RmlsZShudWxsKVxuICAgICAgICBzZXREYXRlKCcnKVxuICAgICAgICBzZXRJbnB1dEtleSgoaykgPT4gayArIDEpXG4gICAgICB9IGVsc2UgaWYgKHJlcy5zdGF0dXMgPT09IDQxMykge1xuICAgICAgICBzZXRNZXNzYWdlKHsgdG9uZTogJ2JhZCcsIHRleHQ6ICfQpNCw0LnQuyDRgdC70LjRiNC60L7QvCDQsdC+0LvRjNGI0L7QuScgfSlcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHNldE1lc3NhZ2UoeyB0b25lOiAnYmFkJywgdGV4dDogYm9keT8uZXJyb3IgPz8gYNCe0YjQuNCx0LrQsCAke3Jlcy5zdGF0dXN9LiDQktC+0LfQvNC+0LbQvdC+LCDRgdC10YHRgdC40Y8g0LjRgdGC0LXQutC70LAg4oCUINCy0L7QudC00LjRgtC1INGB0L3QvtCy0LAuYCB9KVxuICAgICAgfVxuICAgIH0gY2F0Y2ggKGU6IGFueSkge1xuICAgICAgc2V0TWVzc2FnZSh7IHRvbmU6ICdiYWQnLCB0ZXh0OiBg0KHQtdGC0Yw6ICR7ZT8ubWVzc2FnZSA/PyBlfWAgfSlcbiAgICB9IGZpbmFsbHkge1xuICAgICAgc2V0QnVzeShmYWxzZSlcbiAgICAgIGxvYWQoKVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGN1cnJlbnQgPSBzdGF0dXM/LmN1cnJlbnRcbiAgY29uc3QgbGFzdCA9IHN0YXR1cz8ubGFzdEpvYlxuICBjb25zdCBzaG93blN0YXRzID0gcmVzdWx0ID8/IChsYXN0Py5zdGF0dXMgPT09ICdzdWNjZXNzJyA/IGxhc3Quc3RhdHMgOiBudWxsKVxuXG4gIHJldHVybiAoXG4gICAgPGRpdiBjbGFzc05hbWU9XCJzbW5cIj5cbiAgICAgIDxzdHlsZT57Q1NTfTwvc3R5bGU+XG4gICAgICA8aDI+0KHQv9GA0LDQstC+0YfQvdC40Log0JrQkdCW0KM8L2gyPlxuICAgICAgPHAgY2xhc3NOYW1lPVwic3ViXCI+XG4gICAgICAgINCa0LDQu9C+0YDQuNC50L3QvtGB0YLRjCwg0JHQltCjINC4INGB0L7RgdGC0LDQsiDQsdC70Y7QtCDQuNC3INC00L7QutGD0LzQtdC90YLQsCDRgdC10YLQuCDCq9CY0L3RhNC+0YDQvNCw0YbQuNGPINC00LvRjyDQv9C+0YLRgNC10LHQuNGC0LXQu9GPwrsuXG4gICAgICAgINCY0LzQv9C+0YDRgiDQv9C+0LvQvdC+0YHRgtGM0Y4g0LfQsNC80LXQvdGP0LXRgiDQtNC10LnRgdGC0LLRg9GO0YnQuNC5INGB0L/RgNCw0LLQvtGH0L3QuNC6LlxuICAgICAgPC9wPlxuXG4gICAgICB7bG9hZEVycm9yID8gPGRpdiBjbGFzc05hbWU9XCJzbW4tYWxlcnQgYmFkXCI+0J3QtSDRg9C00LDQu9C+0YHRjCDQt9Cw0LPRgNGD0LfQuNGC0Ywg0YHQvtGB0YLQvtGP0L3QuNC1OiB7bG9hZEVycm9yfTwvZGl2PiA6IG51bGx9XG5cbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWNhcmRcIj5cbiAgICAgICAgPGgzPtCU0LXQudGB0YLQstGD0Y7RidC40Lkg0YHQv9GA0LDQstC+0YfQvdC40Lo8L2gzPlxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1ib2R5XCI+XG4gICAgICAgICAge2N1cnJlbnQgPyAoXG4gICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1ncmlkXCI+XG4gICAgICAgICAgICAgIDxGaWcgbGFiZWw9XCLQlNC+0LrRg9C80LXQvdGCINC90LBcIiB2YWx1ZT17cnVEYXRlKGN1cnJlbnQuZGF0ZSl9IC8+XG4gICAgICAgICAgICAgIDxGaWcgbGFiZWw9XCLQn9C+0LfQuNGG0LjQuVwiIHZhbHVlPXtjdXJyZW50Lml0ZW1zfSAvPlxuICAgICAgICAgICAgICA8RmlnIGxhYmVsPVwi0KEg0L3QtdC/0L7Qu9C90YvQvCDRgdC+0YHRgtCw0LLQvtC8XCIgdmFsdWU9e2N1cnJlbnQuaW5jb21wbGV0ZX0gLz5cbiAgICAgICAgICAgICAgPEZpZyBsYWJlbD1cItCX0LDQs9GA0YPQttC10L1cIiB2YWx1ZT17ZHQoY3VycmVudC5pbXBvcnRlZEF0KX0gLz5cbiAgICAgICAgICAgICAgPGRpdiBzdHlsZT17eyBncmlkQ29sdW1uOiAnMSAvIC0xJyB9fT5cbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cImxcIj7QpNCw0LnQuzwvZGl2PlxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwibXV0ZVwiIHN0eWxlPXt7IG92ZXJmbG93V3JhcDogJ2FueXdoZXJlJyB9fT57Y3VycmVudC50aXRsZX08L2Rpdj5cbiAgICAgICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgICApIDogKFxuICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJtdXRlXCI+e3N0YXR1cyA/ICfQodC/0YDQsNCy0L7Rh9C90LjQuiDQvdC1INC30LDQs9GA0YPQttC10L0uJyA6ICfQl9Cw0LPRgNGD0LfQutCw4oCmJ308L2Rpdj5cbiAgICAgICAgICApfVxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1jYXJkXCI+XG4gICAgICAgIDxoMz7QmNC80L/QvtGA0YIg0L3QvtCy0L7Qs9C+INGE0LDQudC70LA8L2gzPlxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1ib2R5XCI+XG4gICAgICAgICAge21lc3NhZ2UgPyA8ZGl2IGNsYXNzTmFtZT17YHNtbi1hbGVydCAke21lc3NhZ2UudG9uZX1gfT57bWVzc2FnZS50ZXh0fTwvZGl2PiA6IG51bGx9XG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tZm9ybVwiPlxuICAgICAgICAgICAgPGxhYmVsPlxuICAgICAgICAgICAgICDQpNCw0LnQuyBQREZcbiAgICAgICAgICAgICAgPGlucHV0IGtleT17aW5wdXRLZXl9IHR5cGU9XCJmaWxlXCIgYWNjZXB0PVwiYXBwbGljYXRpb24vcGRmLC5wZGZcIiBvbkNoYW5nZT17b25GaWxlfSBkaXNhYmxlZD17YnVzeX0gLz5cbiAgICAgICAgICAgIDwvbGFiZWw+XG4gICAgICAgICAgICA8bGFiZWw+XG4gICAgICAgICAgICAgINCU0LDRgtCwINC00L7QutGD0LzQtdC90YLQsFxuICAgICAgICAgICAgICA8aW5wdXQgdHlwZT1cImRhdGVcIiB2YWx1ZT17ZGF0ZX0gbWF4PXt0b2RheX0gb25DaGFuZ2U9eyhlKSA9PiBzZXREYXRlKGUudGFyZ2V0LnZhbHVlKX0gZGlzYWJsZWQ9e2J1c3l9IC8+XG4gICAgICAgICAgICA8L2xhYmVsPlxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgb25DbGljaz17c3VibWl0fSBkaXNhYmxlZD17IWNhblN1Ym1pdH0+XG4gICAgICAgICAgICAgIHtidXN5ID8gJ9CY0LzQv9C+0YDRgiDQuNC00ZHRguKApicgOiAn0JjQvNC/0L7RgNGC0LjRgNC+0LLQsNGC0YwnfVxuICAgICAgICAgICAgPC9idXR0b24+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tbm90ZVwiPlxuICAgICAgICAgICAge3Rvb0JpZ1xuICAgICAgICAgICAgICA/IGDQpNCw0LnQuyDQsdC+0LvRjNGI0LUgJHtNYXRoLnJvdW5kKChzdGF0dXM/Lm1heEJ5dGVzID8/IDApIC8gMTAyNCAvIDEwMjQpfSDQnNCRLmBcbiAgICAgICAgICAgICAgOiBmaWxlICYmICFkYXRlXG4gICAgICAgICAgICAgICAgPyAn0JIg0LjQvNC10L3QuCDRhNCw0LnQu9CwINC90LXRgiDQtNCw0YLRizog0YPQutCw0LbQuNGC0LUg0LTQsNGC0YMg0LTQvtC60YPQvNC10L3RgtCwLidcbiAgICAgICAgICAgICAgICA6IGBQREYg0LTQviAke01hdGgucm91bmQoKHN0YXR1cz8ubWF4Qnl0ZXMgPz8gMTA0ODU3NjApIC8gMTAyNCAvIDEwMjQpfSDQnNCRLiDQldGB0LvQuCDRhNCw0LnQuyDQvdC1INGA0LDQt9Cx0LXRgNGR0YLRgdGPLCDQtNC10LnRgdGC0LLRg9GO0YnQuNC5INGB0L/RgNCw0LLQvtGH0L3QuNC6INC+0YHRgtCw0L3QtdGC0YHRjy5gfVxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1jYXJkXCI+XG4gICAgICAgIDxoMz5cbiAgICAgICAgICDQn9C+0YHQu9C10LTQvdC40Lkg0LjQvNC/0L7RgNGCe2xhc3QgPyBgOiAke2R0KGxhc3QuZmluaXNoZWRBdCA/PyBsYXN0LnN0YXJ0ZWRBdCl9YCA6ICcnfVxuICAgICAgICAgIHtsYXN0Py5zdGF0dXMgPT09ICdmYWlsZWQnID8gJyDigJQg0L7RiNC40LHQutCwJyA6ICcnfVxuICAgICAgICAgIHtsYXN0Py5zdGF0dXMgPT09ICdydW5uaW5nJyA/ICcg4oCUINCy0YvQv9C+0LvQvdGP0LXRgtGB0Y8nIDogJyd9XG4gICAgICAgIDwvaDM+XG4gICAgICAgIHtsYXN0Py5zdGF0dXMgPT09ICdmYWlsZWQnICYmICFyZXN1bHQgPyAoXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tYm9keVwiPjxkaXYgY2xhc3NOYW1lPVwic21uLWFsZXJ0IGJhZFwiPntsYXN0LmVycm9yfTwvZGl2PjwvZGl2PlxuICAgICAgICApIDogbnVsbH1cbiAgICAgICAge3Nob3duU3RhdHMgPyA8UmVzdWx0IHN0YXRzPXtzaG93blN0YXRzfSAvPiA6IG51bGx9XG4gICAgICAgIHshbGFzdCAmJiAhcmVzdWx0ID8gPGRpdiBjbGFzc05hbWU9XCJzbW4tYm9keSBtdXRlXCI+0JjQvNC/0L7RgNGC0L7QsiDQtdGJ0ZEg0L3QtSDQsdGL0LvQvi48L2Rpdj4gOiBudWxsfVxuICAgICAgPC9kaXY+XG4gICAgPC9kaXY+XG4gIClcbn1cblxuZXhwb3J0IGRlZmF1bHQgTnV0cml0aW9uSW1wb3J0XG4iLCJBZG1pbkpTLlVzZXJDb21wb25lbnRzID0ge31cbmltcG9ydCBJbWFnZVByZXZpZXcgZnJvbSAnLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9pbWFnZS1wcmV2aWV3J1xuQWRtaW5KUy5Vc2VyQ29tcG9uZW50cy5JbWFnZVByZXZpZXcgPSBJbWFnZVByZXZpZXdcbmltcG9ydCBBdHRyaWJ1dGVzU2hvdyBmcm9tICcuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2F0dHJpYnV0ZXMtc2hvdydcbkFkbWluSlMuVXNlckNvbXBvbmVudHMuQXR0cmlidXRlc1Nob3cgPSBBdHRyaWJ1dGVzU2hvd1xuaW1wb3J0IEluZ3JlZGllbnRzU2hvdyBmcm9tICcuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2luZ3JlZGllbnRzLXNob3cnXG5BZG1pbkpTLlVzZXJDb21wb25lbnRzLkluZ3JlZGllbnRzU2hvdyA9IEluZ3JlZGllbnRzU2hvd1xuaW1wb3J0IERhc2hib2FyZCBmcm9tICcuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2Rhc2hib2FyZCdcbkFkbWluSlMuVXNlckNvbXBvbmVudHMuRGFzaGJvYXJkID0gRGFzaGJvYXJkXG5pbXBvcnQgTnV0cml0aW9uSW1wb3J0IGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvbnV0cml0aW9uLWltcG9ydCdcbkFkbWluSlMuVXNlckNvbXBvbmVudHMuTnV0cml0aW9uSW1wb3J0ID0gTnV0cml0aW9uSW1wb3J0Il0sIm5hbWVzIjpbIkltYWdlUHJldmlldyIsInJlY29yZCIsInByb3BlcnR5IiwidXJsIiwicGFyYW1zIiwicGF0aCIsIlJlYWN0IiwiY3JlYXRlRWxlbWVudCIsInNyYyIsImFsdCIsInN0eWxlIiwibWF4V2lkdGgiLCJtYXhIZWlnaHQiLCJvYmplY3RGaXQiLCJkaXNwbGF5IiwiYm9yZGVyIiwiYm9yZGVyUmFkaXVzIiwibWFyZ2luVG9wIiwiQXR0cmlidXRlc1Nob3ciLCJwcmVmaXgiLCJpbmRpY2VzIiwiU2V0IiwiT2JqZWN0Iiwia2V5cyIsImZvckVhY2giLCJrZXkiLCJzdGFydHNXaXRoIiwiaWR4IiwicGFyc2VJbnQiLCJzbGljZSIsImxlbmd0aCIsInNwbGl0IiwiaXNOYU4iLCJhZGQiLCJhdHRycyIsIkFycmF5IiwiZnJvbSIsInNvcnQiLCJhIiwiYiIsIm1hcCIsImkiLCJpZCIsIm5hbWUiLCJmaWx0ZXIiLCJjb2xvciIsImZsZXhXcmFwIiwiZ2FwIiwiYXR0ciIsInBhZGRpbmciLCJiYWNrZ3JvdW5kIiwiZm9udFNpemUiLCJJbmdyZWRpZW50c1Nob3ciLCJyYXciLCJpdGVtcyIsInBhcnNlZCIsIkpTT04iLCJwYXJzZSIsImlzQXJyYXkiLCJ2Iiwiam9pbiIsImFwaSIsIkFwaUNsaWVudCIsIlJPT1QiLCJTVEFUVVMiLCJzdWNjZXNzIiwiZmFpbGVkIiwicGFydGlhbF9mYWlsZWQiLCJydW5uaW5nIiwic3RhbGUiLCJUT05FIiwib2siLCJ3YXJuIiwiYmFkIiwiaW5mbyIsIm11dGVkIiwiU1RBVFVTX1RPTkUiLCJDU1MiLCJkdCIsImlzbyIsIkRhdGUiLCJ0b0xvY2FsZVN0cmluZyIsImRheSIsIm1vbnRoIiwieWVhciIsImhvdXIiLCJtaW51dGUiLCJkdFNob3J0IiwiQ0lUWV9ST1dTIiwiYWdvIiwibWluIiwiTWF0aCIsInJvdW5kIiwibm93IiwiZ2V0VGltZSIsImgiLCJkdXJhdGlvbiIsIm1zIiwicyIsIm0iLCJmbG9vciIsIlN0cmluZyIsInBhZFN0YXJ0IiwiVGFnIiwic3RhdHVzIiwiYyIsImNsYXNzTmFtZSIsImpvYkxpbmsiLCJEYXNoYm9hcmQiLCJkYXRhIiwic2V0RGF0YSIsInVzZVN0YXRlIiwiZXJyb3IiLCJzZXRFcnJvciIsImxvYWRpbmciLCJzZXRMb2FkaW5nIiwiYnIiLCJzZXRCciIsInRhcmdldCIsInNldFRhcmdldCIsImZUeXBlIiwic2V0RlR5cGUiLCJmU3RhdHVzIiwic2V0RlN0YXR1cyIsImFsbENpdGllcyIsInNldEFsbENpdGllcyIsImxvYWQiLCJ1c2VDYWxsYmFjayIsImdldERhc2hib2FyZCIsInRoZW4iLCJyZXMiLCJjYXRjaCIsImUiLCJtZXNzYWdlIiwiZmluYWxseSIsInVzZUVmZmVjdCIsImhpc3RvcnkiLCJ1c2VNZW1vIiwiam9iVHlwZSIsInR5cGUiLCJvbkNsaWNrIiwiY2hhcnRNYXgiLCJtYXgiLCJjaGFydCIsInBhcnRpYWwiLCJoZWFkbGluZSIsImdlbmVyYXRlZEF0IiwidmFsdWUiLCJvbkNoYW5nZSIsImNpdHlPcHRpb25zIiwiZGlzYWJsZWQiLCJhbGVydHMiLCJyb2xlIiwiam9iSWQiLCJsYWJlbCIsInN0YXJ0ZWRBdCIsImhyZWYiLCJrcGlzIiwiayIsInRvbmUiLCJ1bmRlZmluZWQiLCJub3RlIiwiYmFyIiwid2lkdGgiLCJwY3QiLCJjaXRpZXMiLCJjb2xTcGFuIiwiaXNBY3RpdmUiLCJwb3NpdGlvbnMiLCJpbnZhbGlkIiwidW5hdmFpbGFibGUiLCJyYWdQY3QiLCJzaXRlUGFnZXMiLCJ3aGl0ZVNwYWNlIiwibGFzdEltcG9ydGVkIiwicHJldmVudERlZmF1bHQiLCJmcmVzaG5lc3MiLCJmIiwidGV4dEFsaWduIiwibGFzdFJ1bkF0IiwibGFzdFN0YXR1cyIsImxhc3RTdWNjZXNzQXQiLCJtYXJnaW5Cb3R0b20iLCJ0aXRsZSIsImhlaWdodCIsImpvYlR5cGVzIiwidCIsImVudHJpZXMiLCJsIiwiY2l0eSIsImR1cmF0aW9uTXMiLCJzdW1tYXJ5IiwiaGlzdG9yeVRvdGFsIiwiUkVTT1VSQ0UiLCJydURhdGUiLCJkIiwicmV2ZXJzZSIsImRhdGVGcm9tTmFtZSIsIm1hdGNoIiwiUkVBU09OUyIsIm5vX25hbWUiLCJub19udW1iZXJzIiwibm9fY29tcG9zaXRpb24iLCJjb21wb3NpdGlvbl9jdXQiLCJtYWNyb3Nfb3Zlcl8xMDBnIiwia2NhbF9vdmVyXzkwMCIsImtjYWxfbWlzbWF0Y2giLCJGaWciLCJMaXN0IiwicmVuZGVyIiwieCIsIlJlc3VsdCIsInN0YXRzIiwiRnJhZ21lbnQiLCJpbXBvcnRlZCIsInNraXBwZWQiLCJzdXNwaWNpb3VzIiwicHJvZHVjdHMiLCJleGFjdCIsImZ1enp5IiwidW5tYXRjaGVkIiwiZmlsZU5hbWUiLCJkb2N1bWVudERhdGUiLCJzb3VyY2UiLCJza2lwcGVkUm93cyIsInBhZ2UiLCJyZWFzb24iLCJzdXNwaWNpb3VzUm93cyIsImZ1enp5UGFpcnMiLCJwIiwicHJvZHVjdCIsIml0ZW0iLCJ1bm1hdGNoZWROYW1lcyIsIm4iLCJOdXRyaXRpb25JbXBvcnQiLCJzZXRTdGF0dXMiLCJsb2FkRXJyb3IiLCJzZXRMb2FkRXJyb3IiLCJmaWxlIiwic2V0RmlsZSIsImRhdGUiLCJzZXREYXRlIiwiYnVzeSIsInNldEJ1c3kiLCJzZXRNZXNzYWdlIiwicmVzdWx0Iiwic2V0UmVzdWx0IiwiaW5wdXRLZXkiLCJzZXRJbnB1dEtleSIsInJlc291cmNlQWN0aW9uIiwicmVzb3VyY2VJZCIsImFjdGlvbk5hbWUiLCJvbkZpbGUiLCJmaWxlcyIsInRvZGF5IiwidG9JU09TdHJpbmciLCJ0b29CaWciLCJzaXplIiwibWF4Qnl0ZXMiLCJjYW5TdWJtaXQiLCJzdWJtaXQiLCJjdXJyZW50Iiwid2luZG93IiwiY29uZmlybSIsInRleHQiLCJxcyIsIlVSTFNlYXJjaFBhcmFtcyIsImZldGNoIiwibWV0aG9kIiwiaGVhZGVycyIsImJvZHkiLCJjcmVkZW50aWFscyIsImpzb24iLCJsYXN0IiwibGFzdEpvYiIsInNob3duU3RhdHMiLCJpbmNvbXBsZXRlIiwiaW1wb3J0ZWRBdCIsImdyaWRDb2x1bW4iLCJvdmVyZmxvd1dyYXAiLCJhY2NlcHQiLCJmaW5pc2hlZEF0IiwiQWRtaW5KUyIsIlVzZXJDb21wb25lbnRzIl0sIm1hcHBpbmdzIjoiOzs7Ozs7O0VBRUEsTUFBTUEsWUFBWSxHQUFHQSxDQUFDO0lBQUVDLE1BQU07RUFBRUMsRUFBQUE7RUFBYyxDQUFDLEtBQUs7SUFDbEQsTUFBTUMsR0FBRyxHQUFHRixNQUFNLEVBQUVHLE1BQU0sR0FBR0YsUUFBUSxDQUFDRyxJQUFJLENBQUM7SUFDM0MsSUFBSSxDQUFDRixHQUFHLEVBQUUsb0JBQU9HLHNCQUFBLENBQUFDLGFBQUEsQ0FBQSxNQUFBLEVBQUEsSUFBQSxFQUFNLFFBQU8sQ0FBQztJQUMvQixvQkFDRUQsc0JBQUEsQ0FBQUMsYUFBQSxDQUFBLEtBQUEsRUFBQTtFQUNFQyxJQUFBQSxHQUFHLEVBQUVMLEdBQUk7RUFDVE0sSUFBQUEsR0FBRyxFQUFDLFNBQVM7RUFDYkMsSUFBQUEsS0FBSyxFQUFFO0VBQ0xDLE1BQUFBLFFBQVEsRUFBRSxPQUFPO0VBQ2pCQyxNQUFBQSxTQUFTLEVBQUUsT0FBTztFQUNsQkMsTUFBQUEsU0FBUyxFQUFFLFNBQVM7RUFDcEJDLE1BQUFBLE9BQU8sRUFBRSxPQUFPO0VBQ2hCQyxNQUFBQSxNQUFNLEVBQUUsbUJBQW1CO0VBQzNCQyxNQUFBQSxZQUFZLEVBQUUsS0FBSztFQUNuQkMsTUFBQUEsU0FBUyxFQUFFO0VBQ2I7RUFBRSxHQUNILENBQUM7RUFFTixDQUFDOztFQ2xCRCxNQUFNQyxjQUFjLEdBQUdBLENBQUM7SUFBRWpCLE1BQU07RUFBRUMsRUFBQUE7RUFBYyxDQUFDLEtBQUs7RUFDcEQsRUFBQSxNQUFNRSxNQUEyQixHQUFHSCxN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QkMsRUFBQUEsT0FBTyxFQUFFLGFBQWE7RUFDdEJDLEVBQUFBLEtBQUssRUFBRTtFQUNULENBQUM7RUFDRCxNQUFNQyxJQUE0QixHQUFHO0VBQ25DQyxFQUFBQSxFQUFFLEVBQUUsU0FBUztFQUFFQyxFQUFBQSxJQUFJLEVBQUUsU0FBUztFQUFFQyxFQUFBQSxHQUFHLEVBQUUsU0FBUztFQUFFQyxFQUFBQSxJQUFJLEVBQUUsU0FBUztFQUFFQyxFQUFBQSxLQUFLLEVBQUU7RUFDMUUsQ0FBQztFQUNELE1BQU1DLFdBQW1DLEdBQUc7RUFDMUNYLEVBQUFBLE9BQU8sRUFBRSxJQUFJO0VBQUVDLEVBQUFBLE1BQU0sRUFBRSxLQUFLO0VBQUVDLEVBQUFBLGNBQWMsRUFBRSxNQUFNO0VBQUVDLEVBQUFBLE9BQU8sRUFBRSxNQUFNO0VBQUVDLEVBQUFBLEtBQUssRUFBRTtFQUNoRixDQUFDO0VBRUQsTUFBTVEsS0FBRyxHQUFHO0FBQ1o7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLENBQUM7RUFFRCxNQUFNQyxJQUFFLEdBQUlDLEdBQWtCLElBQzVCQSxHQUFHLEdBQ0MsSUFBSUMsSUFBSSxDQUFDRCxHQUFHLENBQUMsQ0FBQ0UsY0FBYyxDQUFDLE9BQU8sRUFBRTtFQUNwQ0MsRUFBQUEsR0FBRyxFQUFFLFNBQVM7RUFBRUMsRUFBQUEsS0FBSyxFQUFFLFNBQVM7RUFBRUMsRUFBQUEsSUFBSSxFQUFFLFNBQVM7RUFBRUMsRUFBQUEsSUFBSSxFQUFFLFNBQVM7RUFBRUMsRUFBQUEsTUFBTSxFQUFFO0VBQzlFLENBQUMsQ0FBQyxHQUNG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
