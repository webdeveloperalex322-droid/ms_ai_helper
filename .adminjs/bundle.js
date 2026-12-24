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

  const api$2 = new adminjs.ApiClient();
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
      api$2.getDashboard({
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

  const api$1 = new adminjs.ApiClient();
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
        const res = await api$1.resourceAction({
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

  // «Подсказки» list: switch in the «Активна» column. Posts the wanted state to the
  // hidden `toggleEnabled` record action (suggestions.resource.ts).

  const api = new adminjs.ApiClient();
  const isOn = v => v === true || v === 'true';
  const EnabledToggle = ({
    record,
    resource,
    property
  }) => {
    const [enabled, setEnabled] = React.useState(isOn(record?.params?.[property.path]));
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState(null);
    const toggle = async event => {
      // The row itself opens the record on click.
      event.stopPropagation();
      event.preventDefault();
      if (busy || !record?.id) return;
      const next = !enabled;
      setBusy(true);
      setError(null);
      setEnabled(next);
      try {
        const response = await api.recordAction({
          resourceId: resource.id,
          recordId: record.id,
          actionName: 'toggleEnabled',
          data: {
            enabled: String(next)
          }
        });
        const saved = response?.data?.record?.params?.[property.path];
        if (saved !== undefined) setEnabled(isOn(saved));
      } catch (err) {
        setEnabled(!next);
        setError(err?.response?.data?.message ?? err?.message ?? 'Не удалось сохранить');
      } finally {
        setBusy(false);
      }
    };
    const label = enabled ? 'Включена' : 'Выключена';
    return /*#__PURE__*/React__default.default.createElement("span", {
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8
      }
    }, /*#__PURE__*/React__default.default.createElement("button", {
      type: "button",
      role: "switch",
      "aria-checked": enabled,
      "aria-label": `${label}: ${record?.params?.title ?? ''}`,
      title: error ?? (enabled ? 'Выключить подсказку' : 'Включить подсказку'),
      disabled: busy,
      onClick: toggle,
      style: {
        position: 'relative',
        width: 40,
        height: 22,
        padding: 0,
        border: 'none',
        borderRadius: 11,
        background: error ? '#c20012' : enabled ? '#3040d6' : '#c4c4d4',
        cursor: busy ? 'progress' : 'pointer',
        opacity: busy ? 0.7 : 1,
        transition: 'background .15s',
        flex: '0 0 auto'
      }
    }, /*#__PURE__*/React__default.default.createElement("span", {
      style: {
        position: 'absolute',
        top: 3,
        left: enabled ? 21 : 3,
        width: 16,
        height: 16,
        borderRadius: '50%',
        background: '#fff',
        boxShadow: '0 1px 2px rgba(0,0,0,.25)',
        transition: 'left .15s',
        pointerEvents: 'none'
      }
    })), /*#__PURE__*/React__default.default.createElement("span", {
      style: {
        fontSize: 13,
        color: error ? '#c20012' : '#6c6c8a'
      }
    }, error ? 'Ошибка' : label));
  };

  // jsonb column (payload, availability_rules, ...): edit and show as formatted JSON.
  // AdminJS flattens the value into `payload.slots.budget_max`, ... so `params.payload` itself is
  // gone and a plain textarea stays empty. Here the value is gathered back with `flat.get`, and the
  // form gets the whole JSON text under the column name; the `before` hook of the resource parses
  // and checks it (resources/json-fields.ts).

  const toText = value => value === undefined || value === null ? '' : JSON.stringify(value, null, 2);
  const parseError = text => {
    if (!text.trim()) return null;
    try {
      JSON.parse(text);
      return null;
    } catch (error) {
      return error?.message ?? 'Неверный JSON';
    }
  };
  const currentValue = (record, path) => {
    const params = record?.params ?? {};
    const raw = params[path];
    // After a refused save the form keeps the text that was sent.
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    }
    return adminjs.flat.get(params, path);
  };
  const labelStyle = {
    display: 'block',
    marginBottom: 8,
    fontSize: 12,
    lineHeight: '16px',
    color: '#454655'
  };
  const JsonField = ({
    property,
    record,
    onChange,
    where
  }) => {
    const path = property.path;
    const initial = React.useMemo(() => {
      const value = currentValue(record, path);
      return typeof value === 'string' ? value : toText(value);
      // Only the record that was opened: later params come from this field itself.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [record?.id]);
    const [text, setText] = React.useState(initial);
    const isEdit = where === 'edit' && typeof onChange === 'function';

    // Hand the form the text right away: otherwise it sends the flat keys with every number as
    // a string, and the hook leaves the column alone.
    React.useEffect(() => {
      if (isEdit) onChange(path, initial);
      setText(initial);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initial]);
    const label = property.label ?? path;
    if (!isEdit) {
      return /*#__PURE__*/React__default.default.createElement("div", {
        style: {
          marginBottom: 24
        }
      }, /*#__PURE__*/React__default.default.createElement("span", {
        style: labelStyle
      }, label), text ? /*#__PURE__*/React__default.default.createElement("pre", {
        style: {
          margin: 0,
          padding: 12,
          background: '#f6f7fb',
          border: '1px solid #e3e4ef',
          borderRadius: 4,
          fontSize: 12,
          lineHeight: '18px',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word'
        }
      }, text) : /*#__PURE__*/React__default.default.createElement("span", {
        style: {
          color: '#999'
        }
      }, "\u2014"));
    }
    const localError = parseError(text);
    const serverError = record?.errors?.[path]?.message;
    const error = localError ? `Неверный JSON: ${localError}` : serverError;
    const rows = Math.min(Math.max(text.split('\n').length + 1, 4), 40);
    return /*#__PURE__*/React__default.default.createElement("div", {
      style: {
        marginBottom: 24
      }
    }, /*#__PURE__*/React__default.default.createElement("label", {
      htmlFor: path,
      style: labelStyle
    }, label), /*#__PURE__*/React__default.default.createElement("textarea", {
      id: path,
      name: path,
      value: text,
      rows: rows,
      spellCheck: false,
      disabled: property.isDisabled,
      onChange: event => {
        setText(event.target.value);
        onChange(path, event.target.value);
      },
      style: {
        width: '100%',
        boxSizing: 'border-box',
        padding: 12,
        fontFamily: 'SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace',
        fontSize: 12,
        lineHeight: '18px',
        border: `1px solid ${error ? '#c20012' : '#c0c0ca'}`,
        borderRadius: 4,
        resize: 'vertical'
      }
    }), error ? /*#__PURE__*/React__default.default.createElement("div", {
      style: {
        marginTop: 4,
        fontSize: 12,
        color: '#c20012'
      }
    }, error) : null);
  };

  AdminJS.UserComponents = {};
  AdminJS.UserComponents.ImagePreview = ImagePreview;
  AdminJS.UserComponents.AttributesShow = AttributesShow;
  AdminJS.UserComponents.IngredientsShow = IngredientsShow;
  AdminJS.UserComponents.Dashboard = Dashboard;
  AdminJS.UserComponents.NutritionImport = NutritionImport;
  AdminJS.UserComponents.EnabledToggle = EnabledToggle;
  AdminJS.UserComponents.JsonField = JsonField;

})(React, AdminJS);
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiYnVuZGxlLmpzIiwic291cmNlcyI6WyIuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2ltYWdlLXByZXZpZXcudHN4IiwiLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9hdHRyaWJ1dGVzLXNob3cudHN4IiwiLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9pbmdyZWRpZW50cy1zaG93LnRzeCIsIi4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvZGFzaGJvYXJkLnRzeCIsIi4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvbnV0cml0aW9uLWltcG9ydC50c3giLCIuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2VuYWJsZWQtdG9nZ2xlLnRzeCIsIi4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvanNvbi1maWVsZC50c3giLCJlbnRyeS5qcyJdLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgUmVhY3QgZnJvbSAncmVhY3QnXG5cbmNvbnN0IEltYWdlUHJldmlldyA9ICh7IHJlY29yZCwgcHJvcGVydHkgfTogYW55KSA9PiB7XG4gIGNvbnN0IHVybCA9IHJlY29yZD8ucGFyYW1zPy5bcHJvcGVydHkucGF0aF1cbiAgaWYgKCF1cmwpIHJldHVybiA8c3Bhbj7igJQ8L3NwYW4+XG4gIHJldHVybiAoXG4gICAgPGltZ1xuICAgICAgc3JjPXt1cmx9XG4gICAgICBhbHQ9XCJwcm9kdWN0XCJcbiAgICAgIHN0eWxlPXt7XG4gICAgICAgIG1heFdpZHRoOiAnMzAwcHgnLFxuICAgICAgICBtYXhIZWlnaHQ6ICczMDBweCcsXG4gICAgICAgIG9iamVjdEZpdDogJ2NvbnRhaW4nLFxuICAgICAgICBkaXNwbGF5OiAnYmxvY2snLFxuICAgICAgICBib3JkZXI6ICcxcHggc29saWQgI2UwZTBlMCcsXG4gICAgICAgIGJvcmRlclJhZGl1czogJzRweCcsXG4gICAgICAgIG1hcmdpblRvcDogJzRweCcsXG4gICAgICB9fVxuICAgIC8+XG4gIClcbn1cblxuZXhwb3J0IGRlZmF1bHQgSW1hZ2VQcmV2aWV3XG4iLCJpbXBvcnQgUmVhY3QgZnJvbSAncmVhY3QnXG5cbmNvbnN0IEF0dHJpYnV0ZXNTaG93ID0gKHsgcmVjb3JkLCBwcm9wZXJ0eSB9OiBhbnkpID0+IHtcbiAgY29uc3QgcGFyYW1zOiBSZWNvcmQ8c3RyaW5nLCBhbnk+ID0gcmVjb3JkPy5wYXJhbXMgPz8ge31cbiAgY29uc3QgcHJlZml4ID0gYCR7cHJvcGVydHkucGF0aH0uYFxuXG4gIC8vIHBhcmFtcyBhcmUgZmxhdDogYXR0cmlidXRlcy4wLmlkLCBhdHRyaWJ1dGVzLjAubmFtZSwgYXR0cmlidXRlcy4xLm5hbWUsIGV0Yy5cbiAgY29uc3QgaW5kaWNlcyA9IG5ldyBTZXQ8bnVtYmVyPigpXG4gIE9iamVjdC5rZXlzKHBhcmFtcykuZm9yRWFjaCgoa2V5KSA9PiB7XG4gICAgaWYgKGtleS5zdGFydHNXaXRoKHByZWZpeCkpIHtcbiAgICAgIGNvbnN0IGlkeCA9IHBhcnNlSW50KGtleS5zbGljZShwcmVmaXgubGVuZ3RoKS5zcGxpdCgnLicpWzBdLCAxMClcbiAgICAgIGlmICghaXNOYU4oaWR4KSkgaW5kaWNlcy5hZGQoaWR4KVxuICAgIH1cbiAgfSlcblxuICBjb25zdCBhdHRycyA9IEFycmF5LmZyb20oaW5kaWNlcylcbiAgICAuc29ydCgoYSwgYikgPT4gYSAtIGIpXG4gICAgLm1hcCgoaSkgPT4gKHtcbiAgICAgIGlkOiBwYXJhbXNbYCR7cHJlZml4fSR7aX0uaWRgXSBhcyBzdHJpbmcsXG4gICAgICBuYW1lOiBwYXJhbXNbYCR7cHJlZml4fSR7aX0ubmFtZWBdIGFzIHN0cmluZyxcbiAgICB9KSlcbiAgICAuZmlsdGVyKChhKSA9PiBhLm5hbWUpXG5cbiAgaWYgKGF0dHJzLmxlbmd0aCA9PT0gMCkge1xuICAgIHJldHVybiA8c3BhbiBzdHlsZT17eyBjb2xvcjogJyM5OTknIH19PuKAlDwvc3Bhbj5cbiAgfVxuXG4gIHJldHVybiAoXG4gICAgPGRpdiBzdHlsZT17eyBkaXNwbGF5OiAnZmxleCcsIGZsZXhXcmFwOiAnd3JhcCcsIGdhcDogJzZweCcsIG1hcmdpblRvcDogJzRweCcgfX0+XG4gICAgICB7YXR0cnMubWFwKChhdHRyLCBpKSA9PiAoXG4gICAgICAgIDxzcGFuXG4gICAgICAgICAga2V5PXthdHRyLmlkID8/IGl9XG4gICAgICAgICAgc3R5bGU9e3tcbiAgICAgICAgICAgIGRpc3BsYXk6ICdpbmxpbmUtYmxvY2snLFxuICAgICAgICAgICAgcGFkZGluZzogJzJweCAxMHB4JyxcbiAgICAgICAgICAgIGJhY2tncm91bmQ6ICcjZjBmNGZmJyxcbiAgICAgICAgICAgIGJvcmRlcjogJzFweCBzb2xpZCAjYzdkNGYwJyxcbiAgICAgICAgICAgIGJvcmRlclJhZGl1czogJzEycHgnLFxuICAgICAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgICAgIGNvbG9yOiAnIzJkNGE4YScsXG4gICAgICAgICAgfX1cbiAgICAgICAgPlxuICAgICAgICAgIHthdHRyLm5hbWV9XG4gICAgICAgIDwvc3Bhbj5cbiAgICAgICkpfVxuICAgIDwvZGl2PlxuICApXG59XG5cbmV4cG9ydCBkZWZhdWx0IEF0dHJpYnV0ZXNTaG93XG4iLCJpbXBvcnQgUmVhY3QgZnJvbSAncmVhY3QnXG5cbmNvbnN0IEluZ3JlZGllbnRzU2hvdyA9ICh7IHJlY29yZCwgcHJvcGVydHkgfTogYW55KSA9PiB7XG4gIGNvbnN0IHJhdyA9IHJlY29yZD8ucGFyYW1zPy5bcHJvcGVydHkucGF0aF1cblxuICBsZXQgaXRlbXM6IHN0cmluZ1tdID0gW11cbiAgdHJ5IHtcbiAgICBjb25zdCBwYXJzZWQgPSB0eXBlb2YgcmF3ID09PSAnc3RyaW5nJyA/IEpTT04ucGFyc2UocmF3KSA6IHJhd1xuICAgIGlmIChBcnJheS5pc0FycmF5KHBhcnNlZCkpIHtcbiAgICAgIGl0ZW1zID0gcGFyc2VkLmZpbHRlcigodjogYW55KSA9PiB0eXBlb2YgdiA9PT0gJ3N0cmluZycpXG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gPHNwYW4gc3R5bGU9e3sgY29sb3I6ICcjOTk5JyB9fT7igJQ8L3NwYW4+XG4gIH1cblxuICBpZiAoaXRlbXMubGVuZ3RoID09PSAwKSB7XG4gICAgcmV0dXJuIDxzcGFuIHN0eWxlPXt7IGNvbG9yOiAnIzk5OScgfX0+4oCUPC9zcGFuPlxuICB9XG5cbiAgcmV0dXJuIDxzcGFuPntpdGVtcy5qb2luKCcsICcpfTwvc3Bhbj5cbn1cblxuZXhwb3J0IGRlZmF1bHQgSW5ncmVkaWVudHNTaG93XG4iLCJpbXBvcnQgUmVhY3QsIHsgdXNlQ2FsbGJhY2ssIHVzZUVmZmVjdCwgdXNlTWVtbywgdXNlU3RhdGUgfSBmcm9tICdyZWFjdCdcclxuaW1wb3J0IHsgQXBpQ2xpZW50IH0gZnJvbSAnYWRtaW5qcydcclxuXHJcbi8vIEhvbWUgcGFnZSBvZiB0aGUgYWRtaW4gcGFuZWwgKHNwZWMgMDIzKS4gRGF0YSBjb21lcyBmcm9tIEFkbWluRGFzaGJvYXJkU2VydmljZVxyXG4vLyB0aHJvdWdoIHRoZSBBZG1pbkpTIGRhc2hib2FyZCBoYW5kbGVyOyBzaGFwZXMgYXJlIGluIGRhc2hib2FyZC9kYXNoYm9hcmQudHlwZXMudHMuXHJcblxyXG5jb25zdCBhcGkgPSBuZXcgQXBpQ2xpZW50KClcclxuY29uc3QgUk9PVCA9ICcvYWRtaW4nXHJcblxyXG5jb25zdCBTVEFUVVM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XHJcbiAgc3VjY2VzczogJ9Cj0YHQv9C10YjQvdC+JyxcclxuICBmYWlsZWQ6ICfQntGI0LjQsdC60LAnLFxyXG4gIHBhcnRpYWxfZmFpbGVkOiAn0KfQsNGB0YLQuNGH0L3QvicsXHJcbiAgcnVubmluZzogJ9CS0YvQv9C+0LvQvdGP0LXRgtGB0Y8nLFxyXG4gIHN0YWxlOiAn0J3QtdGCINC+0YLQstC10YLQsCcsXHJcbn1cclxuY29uc3QgVE9ORTogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcclxuICBvazogJyMwZjhhNGYnLCB3YXJuOiAnI2E4NjQwMCcsIGJhZDogJyNjMjAwMTInLCBpbmZvOiAnIzMwNDBkNicsIG11dGVkOiAnIzlhOWJiMycsXHJcbn1cclxuY29uc3QgU1RBVFVTX1RPTkU6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XHJcbiAgc3VjY2VzczogJ29rJywgZmFpbGVkOiAnYmFkJywgcGFydGlhbF9mYWlsZWQ6ICd3YXJuJywgcnVubmluZzogJ2luZm8nLCBzdGFsZTogJ2JhZCcsXHJcbn1cclxuXHJcbmNvbnN0IENTUyA9IGBcclxuLnNtZHtwYWRkaW5nOjI4cHggMzJweCA0OHB4O21heC13aWR0aDoxNDAwcHg7Zm9udDoxNXB4LzEuNSBSb2JvdG8sc3lzdGVtLXVpLHNhbnMtc2VyaWY7Y29sb3I6IzFjMWMzOH1cclxuLnNtZCAqe2JveC1zaXppbmc6Ym9yZGVyLWJveDttaW4td2lkdGg6MH1cclxuLnNtZC1oZWFke2Rpc3BsYXk6ZmxleDtmbGV4LXdyYXA6d3JhcDtnYXA6MTZweDthbGlnbi1pdGVtczpmbGV4LWVuZDtqdXN0aWZ5LWNvbnRlbnQ6c3BhY2UtYmV0d2VlbjttYXJnaW4tYm90dG9tOjIwcHh9XHJcbi5zbWQtaGVhZCBoMntmb250LXNpemU6MzBweDtmb250LXdlaWdodDozMDA7bWFyZ2luOjA7bGluZS1oZWlnaHQ6MS4xNX1cclxuLnNtZC1oZWFkIHB7bWFyZ2luOjZweCAwIDA7Y29sb3I6IzZjNmM4YTtmb250LXNpemU6MTRweH1cclxuLnNtZC1jdGx7ZGlzcGxheTpmbGV4O2dhcDoxMHB4O2ZsZXgtd3JhcDp3cmFwfVxyXG4uc21kIHNlbGVjdCwuc21kIGJ1dHRvbntmb250OmluaGVyaXQ7Zm9udC1zaXplOjE0cHg7aGVpZ2h0OjQwcHg7Ym9yZGVyOjFweCBzb2xpZCAjZTFlMWVhO2JhY2tncm91bmQ6I2ZmZjtjb2xvcjojMWMxYzM4O2JvcmRlci1yYWRpdXM6NHB4O3BhZGRpbmc6MCAxMnB4fVxyXG4uc21kIGJ1dHRvbntiYWNrZ3JvdW5kOiMzMDQwZDY7Y29sb3I6I2ZmZjtib3JkZXItY29sb3I6IzMwNDBkNjtjdXJzb3I6cG9pbnRlcn1cclxuLnNtZCBidXR0b246ZGlzYWJsZWR7b3BhY2l0eTouNjtjdXJzb3I6ZGVmYXVsdH1cclxuLnNtZCBzZWxlY3Q6Zm9jdXMtdmlzaWJsZSwuc21kIGJ1dHRvbjpmb2N1cy12aXNpYmxle291dGxpbmU6MnB4IHNvbGlkICMzMDQwZDY7b3V0bGluZS1vZmZzZXQ6MnB4fVxyXG4uc21kLWFsZXJ0e2JhY2tncm91bmQ6I2ZkZThlYTtib3JkZXI6MXB4IHNvbGlkICNmM2I1YmM7cGFkZGluZzoxMnB4IDE2cHg7Ym9yZGVyLXJhZGl1czo0cHg7bWFyZ2luLWJvdHRvbToxMnB4O2ZvbnQtc2l6ZToxNHB4fVxyXG4uc21kLWFsZXJ0IGJ7Y29sb3I6I2MyMDAxMn1cclxuLnNtZC1rcGlze2Rpc3BsYXk6Z3JpZDtncmlkLXRlbXBsYXRlLWNvbHVtbnM6cmVwZWF0KGF1dG8tZmlsbCxtaW5tYXgoMjEwcHgsMWZyKSk7Z2FwOjE2cHg7bWFyZ2luOjIwcHggMCAyNHB4fVxyXG4uc21kLWNhcmR7YmFja2dyb3VuZDojZmZmO2JvcmRlcjoxcHggc29saWQgI2VlZWVlZjtib3JkZXItcmFkaXVzOjRweDtib3gtc2hhZG93OjAgMXB4IDZweCByZ2JhKDU2LDU2LDEyMCwuMDYpfVxyXG4uc21kLWt7cGFkZGluZzoxNnB4IDE4cHh9XHJcbi5zbWQtayAubHtmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhfVxyXG4uc21kLWsgLnZ7Zm9udC1zaXplOjMwcHg7Zm9udC13ZWlnaHQ6MzAwO2xpbmUtaGVpZ2h0OjEuMjttYXJnaW46NHB4IDB9XHJcbi5zbWQtayAuc3tmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhfVxyXG4uc21kLWJhcntoZWlnaHQ6NnB4O2JvcmRlci1yYWRpdXM6M3B4O2JhY2tncm91bmQ6I2VlZWVlZjtvdmVyZmxvdzpoaWRkZW47bWFyZ2luLXRvcDo4cHg7ZGlzcGxheTpmbGV4fVxyXG4uc21kLXJvd3tkaXNwbGF5OmdyaWQ7Z3JpZC10ZW1wbGF0ZS1jb2x1bW5zOm1pbm1heCgwLDEuN2ZyKSBtaW5tYXgoMCwxZnIpO2dhcDoxNnB4O21hcmdpbi1ib3R0b206MjRweH1cclxuLnNtZC1jYXJkPmgze2ZvbnQtc2l6ZToxNnB4O2ZvbnQtd2VpZ2h0OjUwMDttYXJnaW46MDtwYWRkaW5nOjE0cHggMjBweDtib3JkZXItYm90dG9tOjFweCBzb2xpZCAjZWVlZWVmO2Rpc3BsYXk6ZmxleDtqdXN0aWZ5LWNvbnRlbnQ6c3BhY2UtYmV0d2VlbjthbGlnbi1pdGVtczpjZW50ZXI7Z2FwOjEycHg7ZmxleC13cmFwOndyYXB9XHJcbi5zbWQtY2FyZD5oMyBzbWFsbHtmb250LXdlaWdodDo0MDA7Y29sb3I6IzZjNmM4YTtmb250LXNpemU6MTNweH1cclxuLnNtZC1zY3JvbGx7b3ZlcmZsb3cteDphdXRvfVxyXG4uc21kIHRhYmxle3dpZHRoOjEwMCU7Ym9yZGVyLWNvbGxhcHNlOmNvbGxhcHNlO2ZvbnQtc2l6ZToxNHB4fVxyXG4uc21kIHRoe3RleHQtYWxpZ246bGVmdDtmb250LXdlaWdodDo1MDA7Y29sb3I6IzZjNmM4YTtmb250LXNpemU6MTNweDtwYWRkaW5nOjEwcHggMTJweDtib3JkZXItYm90dG9tOjFweCBzb2xpZCAjZWVlZWVmO3doaXRlLXNwYWNlOm5vd3JhcH1cclxuLnNtZCB0ZHtwYWRkaW5nOjEwcHggMTJweDtib3JkZXItYm90dG9tOjFweCBzb2xpZCAjZWVlZWVmO3ZlcnRpY2FsLWFsaWduOnRvcH1cclxuLnNtZCB0cjpsYXN0LWNoaWxkIHRke2JvcmRlci1ib3R0b206MH1cclxuLnNtZCAubnt0ZXh0LWFsaWduOnJpZ2h0O2ZvbnQtdmFyaWFudC1udW1lcmljOnRhYnVsYXItbnVtc31cclxuLnNtZC10YWd7ZGlzcGxheTppbmxpbmUtYmxvY2s7Zm9udC1zaXplOjEycHg7Zm9udC13ZWlnaHQ6NTAwO3BhZGRpbmc6MnB4IDhweDtib3JkZXItcmFkaXVzOjEwcHg7d2hpdGUtc3BhY2U6bm93cmFwfVxyXG4uc21kLWZyZXNoe21hcmdpbjowO3BhZGRpbmc6MDtsaXN0LXN0eWxlOm5vbmV9XHJcbi5zbWQtZnJlc2ggbGl7ZGlzcGxheTpncmlkO2dyaWQtdGVtcGxhdGUtY29sdW1uczptaW5tYXgoMCwxZnIpIGF1dG87Z2FwOjJweCAxMnB4O3BhZGRpbmc6MTFweCAyMHB4O2JvcmRlci1ib3R0b206MXB4IHNvbGlkICNlZWVlZWZ9XHJcbi5zbWQtZnJlc2ggbGk6bGFzdC1jaGlsZHtib3JkZXItYm90dG9tOjB9XHJcbi5zbWQtbXV0ZXtmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhfVxyXG4uc21kLWRvdHtkaXNwbGF5OmlubGluZS1ibG9jazt3aWR0aDo4cHg7aGVpZ2h0OjhweDtib3JkZXItcmFkaXVzOjUwJTttYXJnaW4tcmlnaHQ6NnB4O3ZlcnRpY2FsLWFsaWduOjFweH1cclxuLnNtZC1jaGFydHtkaXNwbGF5OmZsZXg7YWxpZ24taXRlbXM6ZmxleC1lbmQ7Z2FwOjZweDtoZWlnaHQ6MTIwcHg7cGFkZGluZzoxNnB4IDIwcHggNHB4fVxyXG4uc21kLWNoYXJ0PmRpdntmbGV4OjE7ZGlzcGxheTpmbGV4O2ZsZXgtZGlyZWN0aW9uOmNvbHVtbi1yZXZlcnNlO2dhcDoycHg7aGVpZ2h0OjEwMCV9XHJcbi5zbWQtY2hhcnQgc3BhbntkaXNwbGF5OmJsb2NrO2JvcmRlci1yYWRpdXM6MnB4IDJweCAwIDB9XHJcbi5zbWQtZGF5c3tkaXNwbGF5OmZsZXg7Z2FwOjZweDtwYWRkaW5nOjAgMjBweCAxMnB4O2ZvbnQtc2l6ZToxMXB4O2NvbG9yOiM2YzZjOGF9XHJcbi5zbWQtZGF5cyBzcGFue2ZsZXg6MTt0ZXh0LWFsaWduOmNlbnRlcn1cclxuLnNtZC1sZWd7ZGlzcGxheTpmbGV4O2dhcDoxNHB4O2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGE7Zm9udC13ZWlnaHQ6NDAwfVxyXG4uc21kLWZpbHRlcnN7ZGlzcGxheTpmbGV4O2dhcDo4cHg7ZmxleC13cmFwOndyYXB9XHJcbi5zbWQtZmlsdGVycyBzZWxlY3R7aGVpZ2h0OjM0cHg7Zm9udC1zaXplOjEzcHh9XHJcbi5zbWQtZXJye2NvbG9yOiNjMjAwMTI7Zm9udC1zaXplOjEzcHg7bWFyZ2luLXRvcDo0cHg7b3ZlcmZsb3ctd3JhcDphbnl3aGVyZX1cclxuLnNtZC1mb290e3BhZGRpbmc6MTJweCAyMHB4O2JvcmRlci10b3A6MXB4IHNvbGlkICNlZWVlZWY7ZGlzcGxheTpmbGV4O2p1c3RpZnktY29udGVudDpzcGFjZS1iZXR3ZWVuO2ZsZXgtd3JhcDp3cmFwO2dhcDo4cHg7Zm9udC1zaXplOjEzcHg7Y29sb3I6IzZjNmM4YX1cclxuLnNtZCBhe2NvbG9yOiMzMDQwZDZ9XHJcbkBtZWRpYShtYXgtd2lkdGg6MTAwMHB4KXsuc21kLXJvd3tncmlkLXRlbXBsYXRlLWNvbHVtbnM6bWlubWF4KDAsMWZyKX19XHJcbkBtZWRpYShtYXgtd2lkdGg6NzAwcHgpey5zbWR7cGFkZGluZzoyMHB4IDE2cHggNDBweH19XHJcbmBcclxuXHJcbmNvbnN0IGR0ID0gKGlzbzogc3RyaW5nIHwgbnVsbCkgPT5cclxuICBpc29cclxuICAgID8gbmV3IERhdGUoaXNvKS50b0xvY2FsZVN0cmluZygncnUtUlUnLCB7XHJcbiAgICAgICAgZGF5OiAnMi1kaWdpdCcsIG1vbnRoOiAnMi1kaWdpdCcsIHllYXI6ICdudW1lcmljJywgaG91cjogJzItZGlnaXQnLCBtaW51dGU6ICcyLWRpZ2l0JyxcclxuICAgICAgfSlcclxuICAgIDogJ+KAlCdcclxuXHJcbmNvbnN0IGR0U2hvcnQgPSAoaXNvOiBzdHJpbmcgfCBudWxsKSA9PlxyXG4gIGlzb1xyXG4gICAgPyBuZXcgRGF0ZShpc28pLnRvTG9jYWxlU3RyaW5nKCdydS1SVScsIHtcclxuICAgICAgICBkYXk6ICcyLWRpZ2l0JywgbW9udGg6ICcyLWRpZ2l0JywgeWVhcjogJzItZGlnaXQnLCBob3VyOiAnMi1kaWdpdCcsIG1pbnV0ZTogJzItZGlnaXQnLFxyXG4gICAgICB9KVxyXG4gICAgOiAn4oCUJ1xyXG5cclxuY29uc3QgQ0lUWV9ST1dTID0gMTBcclxuXHJcbmZ1bmN0aW9uIGFnbyhpc286IHN0cmluZyB8IG51bGwpOiBzdHJpbmcge1xyXG4gIGlmICghaXNvKSByZXR1cm4gJ9C90LUg0LfQsNC/0YPRgdC60LDQu9C+0YHRjCdcclxuICBjb25zdCBtaW4gPSBNYXRoLnJvdW5kKChEYXRlLm5vdygpIC0gbmV3IERhdGUoaXNvKS5nZXRUaW1lKCkpIC8gNjAwMDApXHJcbiAgaWYgKG1pbiA8IDEpIHJldHVybiAn0YLQvtC70YzQutC+INGH0YLQvidcclxuICBpZiAobWluIDwgNjApIHJldHVybiBgJHttaW59INC80LjQvSDQvdCw0LfQsNC0YFxyXG4gIGNvbnN0IGggPSBNYXRoLnJvdW5kKG1pbiAvIDYwKVxyXG4gIGlmIChoIDwgNDgpIHJldHVybiBgJHtofSDRhyDQvdCw0LfQsNC0YFxyXG4gIHJldHVybiBgJHtNYXRoLnJvdW5kKGggLyAyNCl9INC00L0g0L3QsNC30LDQtGBcclxufVxyXG5cclxuZnVuY3Rpb24gZHVyYXRpb24obXM6IG51bWJlciB8IG51bGwpOiBzdHJpbmcge1xyXG4gIGlmIChtcyA9PT0gbnVsbCkgcmV0dXJuICfigJQnXHJcbiAgY29uc3QgcyA9IE1hdGgucm91bmQobXMgLyAxMDAwKVxyXG4gIGlmIChzIDwgNjApIHJldHVybiBgJHtzfSDRgWBcclxuICBjb25zdCBtID0gTWF0aC5mbG9vcihzIC8gNjApXHJcbiAgaWYgKG0gPCA2MCkgcmV0dXJuIGAke219INC80LjQvSAke1N0cmluZyhzICUgNjApLnBhZFN0YXJ0KDIsICcwJyl9INGBYFxyXG4gIHJldHVybiBgJHtNYXRoLmZsb29yKG0gLyA2MCl9INGHICR7U3RyaW5nKG0gJSA2MCkucGFkU3RhcnQoMiwgJzAnKX0g0LzQuNC9YFxyXG59XHJcblxyXG5jb25zdCBUYWcgPSAoeyBzdGF0dXMgfTogeyBzdGF0dXM6IHN0cmluZyB9KSA9PiB7XHJcbiAgY29uc3QgYyA9IFRPTkVbU1RBVFVTX1RPTkVbc3RhdHVzXSA/PyAnbXV0ZWQnXVxyXG4gIHJldHVybiAoXHJcbiAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtdGFnXCIgc3R5bGU9e3sgY29sb3I6IGMsIGJhY2tncm91bmQ6IGAke2N9MWFgIH19PlxyXG4gICAgICB7U1RBVFVTW3N0YXR1c10gPz8gc3RhdHVzfVxyXG4gICAgPC9zcGFuPlxyXG4gIClcclxufVxyXG5cclxuY29uc3Qgam9iTGluayA9IChpZDogc3RyaW5nKSA9PiBgJHtST09UfS9yZXNvdXJjZXMvaW1wb3J0X2pvYnMvcmVjb3Jkcy8ke2lkfS9zaG93YFxyXG5cclxuY29uc3QgRGFzaGJvYXJkID0gKCkgPT4ge1xyXG4gIGNvbnN0IFtkYXRhLCBzZXREYXRhXSA9IHVzZVN0YXRlPGFueT4obnVsbClcclxuICBjb25zdCBbZXJyb3IsIHNldEVycm9yXSA9IHVzZVN0YXRlPHN0cmluZyB8IG51bGw+KG51bGwpXHJcbiAgY29uc3QgW2xvYWRpbmcsIHNldExvYWRpbmddID0gdXNlU3RhdGUoZmFsc2UpXHJcbiAgY29uc3QgW2JyLCBzZXRCcl0gPSB1c2VTdGF0ZSgnJylcclxuICBjb25zdCBbdGFyZ2V0LCBzZXRUYXJnZXRdID0gdXNlU3RhdGUoJycpXHJcbiAgY29uc3QgW2ZUeXBlLCBzZXRGVHlwZV0gPSB1c2VTdGF0ZSgnJylcclxuICBjb25zdCBbZlN0YXR1cywgc2V0RlN0YXR1c10gPSB1c2VTdGF0ZSgnJylcclxuICBjb25zdCBbYWxsQ2l0aWVzLCBzZXRBbGxDaXRpZXNdID0gdXNlU3RhdGUoZmFsc2UpXHJcblxyXG4gIGNvbnN0IGxvYWQgPSB1c2VDYWxsYmFjaygoKSA9PiB7XHJcbiAgICBzZXRMb2FkaW5nKHRydWUpXHJcbiAgICBzZXRFcnJvcihudWxsKVxyXG4gICAgYXBpXHJcbiAgICAgIC5nZXREYXNoYm9hcmQoeyBwYXJhbXM6IHsgLi4uKGJyID8geyBiciB9IDoge30pLCAuLi4odGFyZ2V0ID8geyB0YXJnZXQgfSA6IHt9KSB9IH0pXHJcbiAgICAgIC50aGVuKChyZXM6IGFueSkgPT4gc2V0RGF0YShyZXMuZGF0YSkpXHJcbiAgICAgIC5jYXRjaCgoZTogYW55KSA9PiBzZXRFcnJvcihlPy5tZXNzYWdlID8/ICfQndC1INGD0LTQsNC70L7RgdGMINC30LDQs9GA0YPQt9C40YLRjCDQtNCw0L3QvdGL0LUnKSlcclxuICAgICAgLmZpbmFsbHkoKCkgPT4gc2V0TG9hZGluZyhmYWxzZSkpXHJcbiAgfSwgW2JyLCB0YXJnZXRdKVxyXG5cclxuICB1c2VFZmZlY3QobG9hZCwgW2xvYWRdKVxyXG5cclxuICBjb25zdCBoaXN0b3J5ID0gdXNlTWVtbyhcclxuICAgICgpID0+XHJcbiAgICAgIChkYXRhPy5oaXN0b3J5ID8/IFtdKS5maWx0ZXIoXHJcbiAgICAgICAgKGg6IGFueSkgPT5cclxuICAgICAgICAgICghZlR5cGUgfHwgaC5qb2JUeXBlID09PSBmVHlwZSkgJiZcclxuICAgICAgICAgICghZlN0YXR1cyB8fCAoZlN0YXR1cyA9PT0gJ3N0YWxlJyA/IGguc3RhbGUgOiBoLnN0YXR1cyA9PT0gZlN0YXR1cyAmJiAhaC5zdGFsZSkpLFxyXG4gICAgICApLFxyXG4gICAgW2RhdGEsIGZUeXBlLCBmU3RhdHVzXSxcclxuICApXHJcblxyXG4gIGlmICghZGF0YSkge1xyXG4gICAgcmV0dXJuIChcclxuICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWRcIj5cclxuICAgICAgICA8c3R5bGU+e0NTU308L3N0eWxlPlxyXG4gICAgICAgIDxwIGNsYXNzTmFtZT1cInNtZC1tdXRlXCI+e2Vycm9yID8gYNCe0YjQuNCx0LrQsDogJHtlcnJvcn1gIDogJ9CX0LDQs9GA0YPQttCw0Y4g0LTQsNC90L3Ri9C14oCmJ308L3A+XHJcbiAgICAgICAge2Vycm9yICYmIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIG9uQ2xpY2s9e2xvYWR9PtCf0L7QstGC0L7RgNC40YLRjDwvYnV0dG9uPn1cclxuICAgICAgPC9kaXY+XHJcbiAgICApXHJcbiAgfVxyXG5cclxuICBjb25zdCBjaGFydE1heCA9IE1hdGgubWF4KDEsIC4uLmRhdGEuY2hhcnQubWFwKChjOiBhbnkpID0+IGMuc3VjY2VzcyArIGMucGFydGlhbCArIGMuZmFpbGVkICsgYy5ydW5uaW5nKSlcclxuXHJcbiAgcmV0dXJuIChcclxuICAgIDxkaXYgY2xhc3NOYW1lPVwic21kXCI+XHJcbiAgICAgIDxzdHlsZT57Q1NTfTwvc3R5bGU+XHJcblxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1oZWFkXCI+XHJcbiAgICAgICAgPGRpdj5cclxuICAgICAgICAgIDxoMj57ZGF0YS5oZWFkbGluZX08L2gyPlxyXG4gICAgICAgICAgPHA+0KHQvtGB0YLQvtGP0L3QuNC1INC90LAge2R0KGRhdGEuZ2VuZXJhdGVkQXQpfXtlcnJvciA/IGAgwrcg0L3QtSDRg9C00LDQu9C+0YHRjCDQvtCx0L3QvtCy0LjRgtGMOiAke2Vycm9yfWAgOiAnJ308L3A+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtY3RsXCI+XHJcbiAgICAgICAgICA8c2VsZWN0IGlkPVwic21kLWNpdHlcIiBhcmlhLWxhYmVsPVwi0JPQvtGA0L7QtFwiIHZhbHVlPXticn0gb25DaGFuZ2U9eyhlKSA9PiBzZXRCcihlLnRhcmdldC52YWx1ZSl9PlxyXG4gICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwiXCI+0JLRgdC1INCz0L7RgNC+0LTQsCAoe2RhdGEuY2l0eU9wdGlvbnMubGVuZ3RofSk8L29wdGlvbj5cclxuICAgICAgICAgICAge2RhdGEuY2l0eU9wdGlvbnMubWFwKChjOiBhbnkpID0+IChcclxuICAgICAgICAgICAgICA8b3B0aW9uIGtleT17Yy5icn0gdmFsdWU9e2MuYnJ9PntjLm5hbWV9PC9vcHRpb24+XHJcbiAgICAgICAgICAgICkpfVxyXG4gICAgICAgICAgPC9zZWxlY3Q+XHJcbiAgICAgICAgICA8c2VsZWN0IGlkPVwic21kLXRhcmdldFwiIGFyaWEtbGFiZWw9XCLQn9C70L7RidCw0LTQutCwXCIgdmFsdWU9e3RhcmdldH0gb25DaGFuZ2U9eyhlKSA9PiBzZXRUYXJnZXQoZS50YXJnZXQudmFsdWUpfT5cclxuICAgICAgICAgICAgPG9wdGlvbiB2YWx1ZT1cIlwiPldFQiArIEFQUDwvb3B0aW9uPlxyXG4gICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwiV0VCXCI+V0VCPC9vcHRpb24+XHJcbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJBUFBcIj5BUFA8L29wdGlvbj5cclxuICAgICAgICAgIDwvc2VsZWN0PlxyXG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgb25DbGljaz17bG9hZH0gZGlzYWJsZWQ9e2xvYWRpbmd9Pntsb2FkaW5nID8gJ9Ce0LHQvdC+0LLQu9GP0Y7igKYnIDogJ9Ce0LHQvdC+0LLQuNGC0YwnfTwvYnV0dG9uPlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICA8L2Rpdj5cclxuXHJcbiAgICAgIHtkYXRhLmFsZXJ0cy5tYXAoKGE6IGFueSkgPT4gKFxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWFsZXJ0XCIgcm9sZT1cInN0YXR1c1wiIGtleT17YS5qb2JJZH0+XHJcbiAgICAgICAgICA8Yj57YS5sYWJlbH06IHthLnN0YXR1cyA9PT0gJ3N0YWxlJyA/ICfQt9Cw0L/Rg9GB0Log0LfQsNCy0LjRgScgOiBhLnN0YXR1cyA9PT0gJ2ZhaWxlZCcgPyAn0L/QvtGB0LvQtdC00L3QuNC5INC30LDQv9GD0YHQuiDRgSDQvtGI0LjQsdC60L7QuScgOiAn0L/QvtGB0LvQtdC00L3QuNC5INC30LDQv9GD0YHQuiDQt9Cw0LLQtdGA0YjQuNC70YHRjyDRh9Cw0YHRgtC40YfQvdC+J308L2I+XHJcbiAgICAgICAgICB7JyAnfXtkdChhLnN0YXJ0ZWRBdCl9e2EuZXJyb3IgPyBgIOKAlCAke2EuZXJyb3J9YCA6ICcnfS4gPGEgaHJlZj17am9iTGluayhhLmpvYklkKX0+0J/QvtC00YDQvtCx0L3QtdC1PC9hPlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICApKX1cclxuXHJcbiAgICAgIDxzZWN0aW9uIGNsYXNzTmFtZT1cInNtZC1rcGlzXCI+XHJcbiAgICAgICAge2RhdGEua3Bpcy5tYXAoKGs6IGFueSkgPT4gKFxyXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtY2FyZCBzbWQta1wiIGtleT17ay5rZXl9PlxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cImxcIj57ay5sYWJlbH08L2Rpdj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJ2XCIgc3R5bGU9e2sudG9uZSAmJiBrLnRvbmUgIT09ICdtdXRlZCcgPyB7IGNvbG9yOiBUT05FW2sudG9uZV0gfSA6IHVuZGVmaW5lZH0+e2sudmFsdWV9PC9kaXY+XHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic1wiPntrLm5vdGV9PC9kaXY+XHJcbiAgICAgICAgICAgIHtrLmJhciAmJiAoXHJcbiAgICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtYmFyXCI+XHJcbiAgICAgICAgICAgICAgICB7ay5iYXIubWFwKChiOiBhbnksIGk6IG51bWJlcikgPT4gKFxyXG4gICAgICAgICAgICAgICAgICA8c3BhbiBrZXk9e2l9IHN0eWxlPXt7IHdpZHRoOiBgJHtiLnBjdH0lYCwgYmFja2dyb3VuZDogVE9ORVtiLnRvbmVdIH19IC8+XHJcbiAgICAgICAgICAgICAgICApKX1cclxuICAgICAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgICAgKX1cclxuICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICkpfVxyXG4gICAgICA8L3NlY3Rpb24+XHJcblxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1yb3dcIj5cclxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jYXJkXCI+XHJcbiAgICAgICAgICA8aDM+0JTQsNC90L3Ri9C1INC/0L4g0LPQvtGA0L7QtNCw0LwgPHNtYWxsPtC/0L7Qt9C40YbQuNC4IHt0YXJnZXQgfHwgJ1dFQiArIEFQUCd9PC9zbWFsbD48L2gzPlxyXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtc2Nyb2xsXCI+XHJcbiAgICAgICAgICAgIDx0YWJsZT5cclxuICAgICAgICAgICAgICA8dGhlYWQ+XHJcbiAgICAgICAgICAgICAgICA8dHI+XHJcbiAgICAgICAgICAgICAgICAgIDx0aD7Qk9C+0YDQvtC0PC90aD48dGggY2xhc3NOYW1lPVwiblwiPtCf0L7Qt9C40YbQuNC5PC90aD48dGggY2xhc3NOYW1lPVwiblwiPtCd0LXQstCw0LvQuNC00L3Ri9GFPC90aD5cclxuICAgICAgICAgICAgICAgICAgPHRoIGNsYXNzTmFtZT1cIm5cIj7QndC10YIg0LIg0L3QsNC70LjRh9C40Lg8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+UkFHLCAlPC90aD5cclxuICAgICAgICAgICAgICAgICAgPHRoIGNsYXNzTmFtZT1cIm5cIj7QodGC0YDQsNC90LjRhiDRgdCw0LnRgtCwPC90aD48dGg+0JfQsNCz0YDRg9C20LXQvdC+PC90aD5cclxuICAgICAgICAgICAgICAgIDwvdHI+XHJcbiAgICAgICAgICAgICAgPC90aGVhZD5cclxuICAgICAgICAgICAgICA8dGJvZHk+XHJcbiAgICAgICAgICAgICAgICB7ZGF0YS5jaXRpZXMubGVuZ3RoID09PSAwICYmIChcclxuICAgICAgICAgICAgICAgICAgPHRyPjx0ZCBjb2xTcGFuPXs3fSBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPtCT0L7RgNC+0LTQvtCyINC90LXRgiDigJQg0LfQsNC/0YPRgdGC0LjRgtC1INC40LzQv9C+0YDRgiDQs9C+0YDQvtC00L7QsjwvdGQ+PC90cj5cclxuICAgICAgICAgICAgICAgICl9XHJcbiAgICAgICAgICAgICAgICB7KGFsbENpdGllcyA/IGRhdGEuY2l0aWVzIDogZGF0YS5jaXRpZXMuc2xpY2UoMCwgQ0lUWV9ST1dTKSkubWFwKChjOiBhbnkpID0+IChcclxuICAgICAgICAgICAgICAgICAgPHRyIGtleT17Yy5icn0+XHJcbiAgICAgICAgICAgICAgICAgICAgPHRkPntjLm5hbWV9eyFjLmlzQWN0aXZlICYmIDxzcGFuIGNsYXNzTmFtZT1cInNtZC1tdXRlXCI+ICjQvtGC0LrQu9GO0YfRkdC9KTwvc3Bhbj59PC90ZD5cclxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiPntjLnBvc2l0aW9ucy50b0xvY2FsZVN0cmluZygncnUtUlUnKX08L3RkPlxyXG4gICAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCIgc3R5bGU9e2MuaW52YWxpZCA/IHsgY29sb3I6IFRPTkUuYmFkIH0gOiB1bmRlZmluZWR9PntjLmludmFsaWR9PC90ZD5cclxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiPntjLnVuYXZhaWxhYmxlfTwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgICAgPHRkIGNsYXNzTmFtZT1cIm5cIiBzdHlsZT17eyBjb2xvcjogYy5yYWdQY3QgPT09IG51bGwgPyB1bmRlZmluZWQgOiBUT05FW2MucmFnUGN0ID49IDEwMCA/ICdvaycgOiBjLnJhZ1BjdCA+PSA5MCA/ICd3YXJuJyA6ICdiYWQnXSB9fT5cclxuICAgICAgICAgICAgICAgICAgICAgIHtjLnJhZ1BjdCA9PT0gbnVsbCA/ICfigJQnIDogYy5yYWdQY3QudG9Mb2NhbGVTdHJpbmcoJ3J1LVJVJyl9XHJcbiAgICAgICAgICAgICAgICAgICAgPC90ZD5cclxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiIHN0eWxlPXtjLnNpdGVQYWdlcyA/IHVuZGVmaW5lZCA6IHsgY29sb3I6IFRPTkUud2FybiB9fT57Yy5zaXRlUGFnZXMgfHwgJ9C90LXRgid9PC90ZD5cclxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwic21kLW11dGVcIiBzdHlsZT17eyB3aGl0ZVNwYWNlOiAnbm93cmFwJyB9fT57ZHRTaG9ydChjLmxhc3RJbXBvcnRlZCl9PC90ZD5cclxuICAgICAgICAgICAgICAgICAgPC90cj5cclxuICAgICAgICAgICAgICAgICkpfVxyXG4gICAgICAgICAgICAgIDwvdGJvZHk+XHJcbiAgICAgICAgICAgIDwvdGFibGU+XHJcbiAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgIHtkYXRhLmNpdGllcy5sZW5ndGggPiBDSVRZX1JPV1MgJiYgKFxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1mb290XCI+XHJcbiAgICAgICAgICAgICAgPHNwYW4+e2FsbENpdGllcyA/IGDQktGB0LUgJHtkYXRhLmNpdGllcy5sZW5ndGh9YCA6IGDQn9C10YDQstGL0LUgJHtDSVRZX1JPV1N9INC40LcgJHtkYXRhLmNpdGllcy5sZW5ndGh9YH0sINC/0YDQvtCx0LvQtdC80L3Ri9C1INGB0LLQtdGA0YXRgzwvc3Bhbj5cclxuICAgICAgICAgICAgICA8YSBocmVmPVwiI1wiIG9uQ2xpY2s9eyhlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgc2V0QWxsQ2l0aWVzKCFhbGxDaXRpZXMpIH19PlxyXG4gICAgICAgICAgICAgICAge2FsbENpdGllcyA/ICfQodCy0LXRgNC90YPRgtGMJyA6ICfQn9C+0LrQsNC30LDRgtGMINCy0YHQtSd9XHJcbiAgICAgICAgICAgICAgPC9hPlxyXG4gICAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgICl9XHJcbiAgICAgICAgPC9kaXY+XHJcblxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWNhcmRcIj5cclxuICAgICAgICAgIDxoMz7QodCy0LXQttC10YHRgtGMINC00LDQvdC90YvRhSA8c21hbGw+0L/QvtGB0LvQtdC00L3QuNC5INC30LDQv9GD0YHQujwvc21hbGw+PC9oMz5cclxuICAgICAgICAgIDx1bCBjbGFzc05hbWU9XCJzbWQtZnJlc2hcIj5cclxuICAgICAgICAgICAge2RhdGEuZnJlc2huZXNzLm1hcCgoZjogYW55KSA9PiAoXHJcbiAgICAgICAgICAgICAgPGxpIGtleT17Zi5qb2JUeXBlfT5cclxuICAgICAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FW2YudG9uZV0gfX0gLz57Zi5sYWJlbH08L3NwYW4+XHJcbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiIHN0eWxlPXt7IHRleHRBbGlnbjogJ3JpZ2h0JyB9fT57YWdvKGYubGFzdFJ1bkF0KX08L3NwYW4+XHJcbiAgICAgICAgICAgICAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPlxyXG4gICAgICAgICAgICAgICAgICB7Zi5sYXN0U3RhdHVzID8gU1RBVFVTW2YubGFzdFN0YXR1c10gPz8gZi5sYXN0U3RhdHVzIDogJ9C30LDQv9C40YHQtdC5INC90LXRgid9XHJcbiAgICAgICAgICAgICAgICAgIHtmLmxhc3RTdWNjZXNzQXQgJiYgZi5sYXN0U3RhdHVzICE9PSAnc3VjY2VzcycgPyBgIMK3INGD0YHQv9C10YjQvdC+ICR7YWdvKGYubGFzdFN1Y2Nlc3NBdCl9YCA6ICcnfVxyXG4gICAgICAgICAgICAgICAgPC9zcGFuPlxyXG4gICAgICAgICAgICAgIDwvbGk+XHJcbiAgICAgICAgICAgICkpfVxyXG4gICAgICAgICAgPC91bD5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgPC9kaXY+XHJcblxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jYXJkXCIgc3R5bGU9e3sgbWFyZ2luQm90dG9tOiAyNCB9fT5cclxuICAgICAgICA8aDM+XHJcbiAgICAgICAgICDQl9Cw0L/Rg9GB0LrQuCDQt9CwIDE0INC00L3QtdC5XHJcbiAgICAgICAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbGVnXCI+XHJcbiAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FLm9rIH19IC8+0YPRgdC/0LXRiNC90L48L3NwYW4+XHJcbiAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FLndhcm4gfX0gLz7Rh9Cw0YHRgtC40YfQvdC+PC9zcGFuPlxyXG4gICAgICAgICAgICA8c3Bhbj48c3BhbiBjbGFzc05hbWU9XCJzbWQtZG90XCIgc3R5bGU9e3sgYmFja2dyb3VuZDogVE9ORS5iYWQgfX0gLz7QvtGI0LjQsdC60LA8L3NwYW4+XHJcbiAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FLmluZm8gfX0gLz7QstGL0L/QvtC70L3Rj9C10YLRgdGPPC9zcGFuPlxyXG4gICAgICAgICAgPC9zcGFuPlxyXG4gICAgICAgIDwvaDM+XHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtY2hhcnRcIj5cclxuICAgICAgICAgIHtkYXRhLmNoYXJ0Lm1hcCgoYzogYW55KSA9PiAoXHJcbiAgICAgICAgICAgIDxkaXYga2V5PXtjLmRheX0gdGl0bGU9e2Ake2MuZGF5fTogJHtjLnN1Y2Nlc3N9INGD0YHQv9C10YjQvdC+LCAke2MucGFydGlhbH0g0YfQsNGB0YLQuNGH0L3QviwgJHtjLmZhaWxlZH0g0L7RiNC40LHQvtC6YH0+XHJcbiAgICAgICAgICAgICAge1tbYy5zdWNjZXNzLCBUT05FLm9rXSwgW2MucGFydGlhbCwgVE9ORS53YXJuXSwgW2MuZmFpbGVkLCBUT05FLmJhZF0sIFtjLnJ1bm5pbmcsIFRPTkUuaW5mb11dLm1hcChcclxuICAgICAgICAgICAgICAgIChbdiwgY29sb3JdOiBhbnksIGk6IG51bWJlcikgPT5cclxuICAgICAgICAgICAgICAgICAgdiA/IDxzcGFuIGtleT17aX0gc3R5bGU9e3sgaGVpZ2h0OiBgJHsodiAvIGNoYXJ0TWF4KSAqIDEwMH0lYCwgYmFja2dyb3VuZDogY29sb3IgfX0gLz4gOiBudWxsLFxyXG4gICAgICAgICAgICAgICl9XHJcbiAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgKSl9XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtZGF5c1wiPntkYXRhLmNoYXJ0Lm1hcCgoYzogYW55KSA9PiA8c3BhbiBrZXk9e2MuZGF5fT57Yy5sYWJlbH08L3NwYW4+KX08L2Rpdj5cclxuICAgICAgPC9kaXY+XHJcblxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jYXJkXCI+XHJcbiAgICAgICAgPGgzPlxyXG4gICAgICAgICAg0JjRgdGC0L7RgNC40Y8g0L7QsdC90L7QstC70LXQvdC40LlcclxuICAgICAgICAgIDxzcGFuIGNsYXNzTmFtZT1cInNtZC1maWx0ZXJzXCI+XHJcbiAgICAgICAgICAgIDxzZWxlY3QgaWQ9XCJzbWQtZnR5cGVcIiBhcmlhLWxhYmVsPVwi0KLQuNC/XCIgdmFsdWU9e2ZUeXBlfSBvbkNoYW5nZT17KGUpID0+IHNldEZUeXBlKGUudGFyZ2V0LnZhbHVlKX0+XHJcbiAgICAgICAgICAgICAgPG9wdGlvbiB2YWx1ZT1cIlwiPtCS0YHQtSDRgtC40L/Rizwvb3B0aW9uPlxyXG4gICAgICAgICAgICAgIHtkYXRhLmpvYlR5cGVzLm1hcCgodDogYW55KSA9PiA8b3B0aW9uIGtleT17dC52YWx1ZX0gdmFsdWU9e3QudmFsdWV9Pnt0LmxhYmVsfTwvb3B0aW9uPil9XHJcbiAgICAgICAgICAgIDwvc2VsZWN0PlxyXG4gICAgICAgICAgICA8c2VsZWN0IGlkPVwic21kLWZzdGF0dXNcIiBhcmlhLWxhYmVsPVwi0KHRgtCw0YLRg9GBXCIgdmFsdWU9e2ZTdGF0dXN9IG9uQ2hhbmdlPXsoZSkgPT4gc2V0RlN0YXR1cyhlLnRhcmdldC52YWx1ZSl9PlxyXG4gICAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJcIj7QktGB0LUg0YHRgtCw0YLRg9GB0Ys8L29wdGlvbj5cclxuICAgICAgICAgICAgICB7T2JqZWN0LmVudHJpZXMoU1RBVFVTKS5tYXAoKFt2LCBsXSkgPT4gPG9wdGlvbiBrZXk9e3Z9IHZhbHVlPXt2fT57bH08L29wdGlvbj4pfVxyXG4gICAgICAgICAgICA8L3NlbGVjdD5cclxuICAgICAgICAgIDwvc3Bhbj5cclxuICAgICAgICA8L2gzPlxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLXNjcm9sbFwiPlxyXG4gICAgICAgICAgPHRhYmxlPlxyXG4gICAgICAgICAgICA8dGhlYWQ+XHJcbiAgICAgICAgICAgICAgPHRyPlxyXG4gICAgICAgICAgICAgICAgPHRoPtCd0LDRh9Cw0LvQvjwvdGg+PHRoPtCi0LjQvzwvdGg+PHRoPtCT0L7RgNC+0LQ8L3RoPjx0aD7Qn9C70L7RidCw0LTQutCwPC90aD5cclxuICAgICAgICAgICAgICAgIDx0aD7QodGC0LDRgtGD0YE8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+0JTQu9C40YLQtdC70YzQvdC+0YHRgtGMPC90aD48dGg+0KDQtdC30YPQu9GM0YLQsNGCPC90aD5cclxuICAgICAgICAgICAgICA8L3RyPlxyXG4gICAgICAgICAgICA8L3RoZWFkPlxyXG4gICAgICAgICAgICA8dGJvZHk+XHJcbiAgICAgICAgICAgICAge2hpc3RvcnkubGVuZ3RoID09PSAwICYmIChcclxuICAgICAgICAgICAgICAgIDx0cj48dGQgY29sU3Bhbj17N30gY2xhc3NOYW1lPVwic21kLW11dGVcIj7QndC10YIg0LfQsNC/0YPRgdC60L7QsntmVHlwZSB8fCBmU3RhdHVzID8gJyDQv9C+INGE0LjQu9GM0YLRgNGDJyA6ICcnfTwvdGQ+PC90cj5cclxuICAgICAgICAgICAgICApfVxyXG4gICAgICAgICAgICAgIHtoaXN0b3J5Lm1hcCgoaDogYW55KSA9PiAoXHJcbiAgICAgICAgICAgICAgICA8dHIga2V5PXtoLmlkfT5cclxuICAgICAgICAgICAgICAgICAgPHRkIHN0eWxlPXt7IHdoaXRlU3BhY2U6ICdub3dyYXAnIH19PjxhIGhyZWY9e2pvYkxpbmsoaC5pZCl9PntkdChoLnN0YXJ0ZWRBdCl9PC9hPjwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgIDx0ZD57aC5sYWJlbH08L3RkPlxyXG4gICAgICAgICAgICAgICAgICA8dGQ+e2guY2l0eX08L3RkPlxyXG4gICAgICAgICAgICAgICAgICA8dGQ+e2gudGFyZ2V0fTwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgIDx0ZD48VGFnIHN0YXR1cz17aC5zdGFsZSA/ICdzdGFsZScgOiBoLnN0YXR1c30gLz48L3RkPlxyXG4gICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiIHN0eWxlPXt7IHdoaXRlU3BhY2U6ICdub3dyYXAnIH19PntkdXJhdGlvbihoLmR1cmF0aW9uTXMpfTwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgIDx0ZD5cclxuICAgICAgICAgICAgICAgICAgICA8c3BhbiBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPntoLnN1bW1hcnkgfHwgJ+KAlCd9PC9zcGFuPlxyXG4gICAgICAgICAgICAgICAgICAgIHtoLmVycm9yICYmIDxkaXYgY2xhc3NOYW1lPVwic21kLWVyclwiPntoLmVycm9yLmxlbmd0aCA+IDMwMCA/IGAke2guZXJyb3Iuc2xpY2UoMCwgMzAwKX3igKZgIDogaC5lcnJvcn08L2Rpdj59XHJcbiAgICAgICAgICAgICAgICAgIDwvdGQ+XHJcbiAgICAgICAgICAgICAgICA8L3RyPlxyXG4gICAgICAgICAgICAgICkpfVxyXG4gICAgICAgICAgICA8L3Rib2R5PlxyXG4gICAgICAgICAgPC90YWJsZT5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1mb290XCI+XHJcbiAgICAgICAgICA8c3Bhbj7Qn9C+0LrQsNC30LDQvdC+IHtoaXN0b3J5Lmxlbmd0aH0g0LjQtyB7ZGF0YS5oaXN0b3J5VG90YWx9INC30LDQv9GD0YHQutC+0LI8L3NwYW4+XHJcbiAgICAgICAgICA8YSBocmVmPXtgJHtST09UfS9yZXNvdXJjZXMvaW1wb3J0X2pvYnNgfT7QktGB0LUg0LfQsNC/0LjRgdC4INCyIEltcG9ydCBKb2JzIOKGkjwvYT5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgPC9kaXY+XHJcbiAgICA8L2Rpdj5cclxuICApXHJcbn1cclxuXHJcbmV4cG9ydCBkZWZhdWx0IERhc2hib2FyZFxyXG4iLCJpbXBvcnQgUmVhY3QsIHsgdXNlQ2FsbGJhY2ssIHVzZUVmZmVjdCwgdXNlU3RhdGUgfSBmcm9tICdyZWFjdCdcclxuaW1wb3J0IHsgQXBpQ2xpZW50IH0gZnJvbSAnYWRtaW5qcydcclxuXHJcbi8vIMKr0J3QsNGB0YLRgNC+0LnQutC4IOKGkiDQodC/0YDQsNCy0L7Rh9C90LjQuiDQmtCR0JbQoyDihpIg0JjQvNC/0L7RgNGC0LjRgNC+0LLQsNGC0YzCuyAoc3BlYyAwMjUpLiBTdGF0dXMgY29tZXMgZnJvbSB0aGVcclxuLy8gYGltcG9ydGAgYWN0aW9uIGhhbmRsZXI7IHRoZSBmaWxlIGdvZXMgdG8gUE9TVCAvYWRtaW4vYXBpL251dHJpdGlvbi9pbXBvcnQuXHJcblxyXG5jb25zdCBhcGkgPSBuZXcgQXBpQ2xpZW50KClcclxuY29uc3QgUk9PVCA9ICcvYWRtaW4nXHJcbmNvbnN0IFJFU09VUkNFID0gJ251dHJpdGlvbl9kb2N1bWVudHMnXHJcblxyXG50eXBlIFN0YXRzID0gUmVjb3JkPHN0cmluZywgYW55PlxyXG5pbnRlcmZhY2UgU3RhdHVzIHtcclxuICBjdXJyZW50OiB7XHJcbiAgICBpZDogc3RyaW5nOyB0aXRsZTogc3RyaW5nOyBkYXRlOiBzdHJpbmc7IGl0ZW1zOiBudW1iZXI7IGluY29tcGxldGU6IG51bWJlclxyXG4gICAgaW1wb3J0ZWRBdDogc3RyaW5nIHwgbnVsbDsgZmlsZUhhc2g6IHN0cmluZ1xyXG4gIH0gfCBudWxsXHJcbiAgbGFzdEpvYjoge1xyXG4gICAgc3RhdHVzOiBzdHJpbmc7IHN0YXJ0ZWRBdDogc3RyaW5nIHwgbnVsbDsgZmluaXNoZWRBdDogc3RyaW5nIHwgbnVsbFxyXG4gICAgZXJyb3I6IHN0cmluZyB8IG51bGw7IHN0YXRzOiBTdGF0cyB8IG51bGxcclxuICB9IHwgbnVsbFxyXG4gIHJ1bm5pbmc6IGJvb2xlYW5cclxuICBtYXhCeXRlczogbnVtYmVyXHJcbn1cclxuXHJcbmNvbnN0IENTUyA9IGBcclxuLnNtbntwYWRkaW5nOjI4cHggMzJweCA0OHB4O21heC13aWR0aDoxMTAwcHg7Zm9udDoxNXB4LzEuNSBSb2JvdG8sc3lzdGVtLXVpLHNhbnMtc2VyaWY7Y29sb3I6IzFjMWMzOH1cclxuLnNtbiAqe2JveC1zaXppbmc6Ym9yZGVyLWJveDttaW4td2lkdGg6MH1cclxuLnNtbiBoMntmb250LXNpemU6MzBweDtmb250LXdlaWdodDozMDA7bWFyZ2luOjAgMCA2cHh9XHJcbi5zbW4gcC5zdWJ7bWFyZ2luOjAgMCAyMHB4O2NvbG9yOiM2YzZjOGE7Zm9udC1zaXplOjE0cHh9XHJcbi5zbW4tY2FyZHtiYWNrZ3JvdW5kOiNmZmY7Ym9yZGVyOjFweCBzb2xpZCAjZWVlZWVmO2JvcmRlci1yYWRpdXM6NHB4O2JveC1zaGFkb3c6MCAxcHggNnB4IHJnYmEoNTYsNTYsMTIwLC4wNik7bWFyZ2luLWJvdHRvbToyMHB4fVxyXG4uc21uLWNhcmQ+aDN7Zm9udC1zaXplOjE2cHg7Zm9udC13ZWlnaHQ6NTAwO21hcmdpbjowO3BhZGRpbmc6MTRweCAyMHB4O2JvcmRlci1ib3R0b206MXB4IHNvbGlkICNlZWVlZWZ9XHJcbi5zbW4tYm9keXtwYWRkaW5nOjE2cHggMjBweH1cclxuLnNtbi1ncmlke2Rpc3BsYXk6Z3JpZDtncmlkLXRlbXBsYXRlLWNvbHVtbnM6cmVwZWF0KGF1dG8tZmlsbCxtaW5tYXgoMTgwcHgsMWZyKSk7Z2FwOjEycHggMjBweH1cclxuLnNtbi1ncmlkIC5se2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGF9XHJcbi5zbW4tZ3JpZCAudntmb250LXNpemU6MjBweDtmb250LXdlaWdodDozMDA7b3ZlcmZsb3ctd3JhcDphbnl3aGVyZX1cclxuLnNtbi1mb3Jte2Rpc3BsYXk6ZmxleDtmbGV4LXdyYXA6d3JhcDtnYXA6MTJweDthbGlnbi1pdGVtczpmbGV4LWVuZH1cclxuLnNtbi1mb3JtIGxhYmVse2Rpc3BsYXk6ZmxleDtmbGV4LWRpcmVjdGlvbjpjb2x1bW47Z2FwOjRweDtmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhfVxyXG4uc21uIGlucHV0W3R5cGU9ZGF0ZV0sLnNtbiBpbnB1dFt0eXBlPWZpbGVde2ZvbnQ6aW5oZXJpdDtmb250LXNpemU6MTRweDtoZWlnaHQ6NDBweDtib3JkZXI6MXB4IHNvbGlkICNlMWUxZWE7Ym9yZGVyLXJhZGl1czo0cHg7cGFkZGluZzo2cHggMTBweDtiYWNrZ3JvdW5kOiNmZmY7Y29sb3I6IzFjMWMzOH1cclxuLnNtbiBidXR0b257Zm9udDppbmhlcml0O2ZvbnQtc2l6ZToxNHB4O2hlaWdodDo0MHB4O2JvcmRlcjoxcHggc29saWQgIzMwNDBkNjtiYWNrZ3JvdW5kOiMzMDQwZDY7Y29sb3I6I2ZmZjtib3JkZXItcmFkaXVzOjRweDtwYWRkaW5nOjAgMThweDtjdXJzb3I6cG9pbnRlcn1cclxuLnNtbiBidXR0b246ZGlzYWJsZWR7b3BhY2l0eTouNjtjdXJzb3I6ZGVmYXVsdH1cclxuLnNtbiBidXR0b246Zm9jdXMtdmlzaWJsZSwuc21uIGlucHV0OmZvY3VzLXZpc2libGV7b3V0bGluZToycHggc29saWQgIzMwNDBkNjtvdXRsaW5lLW9mZnNldDoycHh9XHJcbi5zbW4tbm90ZXtmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhO21hcmdpbi10b3A6MTBweH1cclxuLnNtbi1hbGVydHtwYWRkaW5nOjEycHggMTZweDtib3JkZXItcmFkaXVzOjRweDttYXJnaW4tYm90dG9tOjE2cHg7Zm9udC1zaXplOjE0cHg7b3ZlcmZsb3ctd3JhcDphbnl3aGVyZX1cclxuLnNtbi1hbGVydC5iYWR7YmFja2dyb3VuZDojZmRlOGVhO2JvcmRlcjoxcHggc29saWQgI2YzYjViYztjb2xvcjojOGEwMDEwfVxyXG4uc21uLWFsZXJ0Lm9re2JhY2tncm91bmQ6I2U0ZjZlYztib3JkZXI6MXB4IHNvbGlkICNhOWRjYmY7Y29sb3I6IzBiNWMzNX1cclxuLnNtbi1hbGVydC5pbmZve2JhY2tncm91bmQ6I2VjZWVmZDtib3JkZXI6MXB4IHNvbGlkICNjM2M4ZjU7Y29sb3I6IzFkMmE5Y31cclxuLnNtbiBkZXRhaWxze2JvcmRlci10b3A6MXB4IHNvbGlkICNlZWVlZWY7cGFkZGluZzoxMHB4IDIwcHh9XHJcbi5zbW4gc3VtbWFyeXtjdXJzb3I6cG9pbnRlcjtmb250LXNpemU6MTRweH1cclxuLnNtbiB1bHttYXJnaW46OHB4IDAgMDtwYWRkaW5nLWxlZnQ6MjBweDtmb250LXNpemU6MTNweDttYXgtaGVpZ2h0OjMyMHB4O292ZXJmbG93OmF1dG99XHJcbi5zbW4gbGl7bWFyZ2luOjJweCAwfVxyXG4uc21uIC5tdXRle2NvbG9yOiM2YzZjOGF9XHJcbkBtZWRpYShtYXgtd2lkdGg6NzAwcHgpey5zbW57cGFkZGluZzoyMHB4IDE2cHggNDBweH19XHJcbmBcclxuXHJcbmNvbnN0IGR0ID0gKGlzbzogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCkgPT5cclxuICBpc29cclxuICAgID8gbmV3IERhdGUoaXNvKS50b0xvY2FsZVN0cmluZygncnUtUlUnLCB7XHJcbiAgICAgICAgZGF5OiAnMi1kaWdpdCcsIG1vbnRoOiAnMi1kaWdpdCcsIHllYXI6ICdudW1lcmljJywgaG91cjogJzItZGlnaXQnLCBtaW51dGU6ICcyLWRpZ2l0JyxcclxuICAgICAgfSlcclxuICAgIDogJ+KAlCdcclxuY29uc3QgcnVEYXRlID0gKGQ6IHN0cmluZyB8IG51bGwgfCB1bmRlZmluZWQpID0+IChkID8gZC5zcGxpdCgnLScpLnJldmVyc2UoKS5qb2luKCcuJykgOiAn4oCUJylcclxuXHJcbi8qKiBcIuKApiAxNy4wMS4yMDI0LnBkZlwiIG9yIFwiMjAyNC0wMS0xNy5wZGZcIiDihpIgXCIyMDI0LTAxLTE3XCIuICovXHJcbmZ1bmN0aW9uIGRhdGVGcm9tTmFtZShuYW1lOiBzdHJpbmcpOiBzdHJpbmcge1xyXG4gIGNvbnN0IG0gPSBuYW1lLm1hdGNoKC8oXFxkezJ9KVxcLihcXGR7Mn0pXFwuKFxcZHs0fSkvKVxyXG4gIGlmIChtKSByZXR1cm4gYCR7bVszXX0tJHttWzJdfS0ke21bMV19YFxyXG4gIGNvbnN0IGlzbyA9IG5hbWUubWF0Y2goLyhcXGR7NH0pLShcXGR7Mn0pLShcXGR7Mn0pLylcclxuICByZXR1cm4gaXNvID8gYCR7aXNvWzFdfS0ke2lzb1syXX0tJHtpc29bM119YCA6ICcnXHJcbn1cclxuXHJcbmNvbnN0IFJFQVNPTlM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XHJcbiAgbm9fbmFtZTogJ9C90LXRgiDQvdCw0LfQstCw0L3QuNGPJyxcclxuICBub19udW1iZXJzOiAn0L3QtdGCINGG0LjRhNGAJyxcclxuICBub19jb21wb3NpdGlvbjogJ9C90LXRgiDRgdC+0YHRgtCw0LLQsCcsXHJcbiAgY29tcG9zaXRpb25fY3V0OiAn0YHQvtGB0YLQsNCyINC+0LHRgNC10LfQsNC9JyxcclxuICBtYWNyb3Nfb3Zlcl8xMDBnOiAn0JHQltCjINCx0L7Qu9GM0YjQtSAxMDAg0LMnLFxyXG4gIGtjYWxfb3Zlcl85MDA6ICfQsdC+0LvRjNGI0LUgOTAwINC60LrQsNC7JyxcclxuICBrY2FsX21pc21hdGNoOiAn0LrQutCw0Lsg0L3QtSDRgdGF0L7QtNGP0YLRgdGPINGBINCR0JbQoycsXHJcbn1cclxuXHJcbmZ1bmN0aW9uIEZpZyh7IGxhYmVsLCB2YWx1ZSB9OiB7IGxhYmVsOiBzdHJpbmc7IHZhbHVlOiBSZWFjdC5SZWFjdE5vZGUgfSkge1xyXG4gIHJldHVybiAoXHJcbiAgICA8ZGl2PlxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cImxcIj57bGFiZWx9PC9kaXY+XHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwidlwiPnt2YWx1ZSA/PyAn4oCUJ308L2Rpdj5cclxuICAgIDwvZGl2PlxyXG4gIClcclxufVxyXG5cclxuZnVuY3Rpb24gTGlzdCh7IHRpdGxlLCBpdGVtcywgcmVuZGVyIH06IHsgdGl0bGU6IHN0cmluZzsgaXRlbXM/OiBhbnlbXTsgcmVuZGVyOiAoeDogYW55KSA9PiBSZWFjdC5SZWFjdE5vZGUgfSkge1xyXG4gIGlmICghaXRlbXM/Lmxlbmd0aCkgcmV0dXJuIG51bGxcclxuICByZXR1cm4gKFxyXG4gICAgPGRldGFpbHM+XHJcbiAgICAgIDxzdW1tYXJ5Pnt0aXRsZX0gKHtpdGVtcy5sZW5ndGh9KTwvc3VtbWFyeT5cclxuICAgICAgPHVsPntpdGVtcy5tYXAoKHgsIGkpID0+IDxsaSBrZXk9e2l9PntyZW5kZXIoeCl9PC9saT4pfTwvdWw+XHJcbiAgICA8L2RldGFpbHM+XHJcbiAgKVxyXG59XHJcblxyXG5mdW5jdGlvbiBSZXN1bHQoeyBzdGF0cyB9OiB7IHN0YXRzOiBTdGF0cyB9KSB7XHJcbiAgcmV0dXJuIChcclxuICAgIDw+XHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWJvZHlcIj5cclxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1ncmlkXCI+XHJcbiAgICAgICAgICA8RmlnIGxhYmVsPVwi0JfQsNCz0YDRg9C20LXQvdC+INC/0L7Qt9C40YbQuNC5XCIgdmFsdWU9e3N0YXRzLmltcG9ydGVkfSAvPlxyXG4gICAgICAgICAgPEZpZyBsYWJlbD1cItCf0YDQvtC/0YPRidC10L3QviDRgdGC0YDQvtC6XCIgdmFsdWU9e3N0YXRzLnNraXBwZWR9IC8+XHJcbiAgICAgICAgICA8RmlnIGxhYmVsPVwi0J/QvtC00L7Qt9GA0LjRgtC10LvRjNC90YvRhVwiIHZhbHVlPXtzdGF0cy5zdXNwaWNpb3VzfSAvPlxyXG4gICAgICAgICAgPEZpZyBsYWJlbD1cItCi0L7QstCw0YDQvtCyINC60LDRgtCw0LvQvtCz0LBcIiB2YWx1ZT17c3RhdHMucHJvZHVjdHN9IC8+XHJcbiAgICAgICAgICA8RmlnIGxhYmVsPVwi0KHQvtCy0L/QsNC70L4g0YLQvtGH0L3QvlwiIHZhbHVlPXtzdGF0cy5leGFjdH0gLz5cclxuICAgICAgICAgIDxGaWcgbGFiZWw9XCLQn9C+INC/0L7RhdC+0LbQtdC80YMg0L3QsNC30LLQsNC90LjRjlwiIHZhbHVlPXtzdGF0cy5mdXp6eX0gLz5cclxuICAgICAgICAgIDxGaWcgbGFiZWw9XCLQkdC10Lcg0L/QsNGA0YtcIiB2YWx1ZT17c3RhdHMudW5tYXRjaGVkfSAvPlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICAgIHtzdGF0cy5maWxlTmFtZSA/IChcclxuICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLW5vdGVcIj5cclxuICAgICAgICAgICAg0KTQsNC50Ls6IHtzdGF0cy5maWxlTmFtZX0sINC00L7QutGD0LzQtdC90YIg0L3QsCB7cnVEYXRlKHN0YXRzLmRvY3VtZW50RGF0ZSl9XHJcbiAgICAgICAgICAgIHtzdGF0cy5zb3VyY2UgPT09ICdjbGknID8gJyAo0LfQsNCz0YDRg9C20LXQvSDQutC+0LzQsNC90LTQvtC5KScgOiAnJ31cclxuICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICkgOiBudWxsfVxyXG4gICAgICA8L2Rpdj5cclxuICAgICAgPExpc3RcclxuICAgICAgICB0aXRsZT1cItCf0YDQvtC/0YPRidC10L3QvdGL0LUg0YHRgtGA0L7QutC4XCJcclxuICAgICAgICBpdGVtcz17c3RhdHMuc2tpcHBlZFJvd3N9XHJcbiAgICAgICAgcmVuZGVyPXsocykgPT4gPD7RgdGC0YAuIHtzLnBhZ2V9LCB7UkVBU09OU1tzLnJlYXNvbl0gPz8gcy5yZWFzb259OiA8c3BhbiBjbGFzc05hbWU9XCJtdXRlXCI+wqt7cy5yYXd9wrs8L3NwYW4+PC8+fVxyXG4gICAgICAvPlxyXG4gICAgICA8TGlzdFxyXG4gICAgICAgIHRpdGxlPVwi0J/QvtC00L7Qt9GA0LjRgtC10LvRjNC90YvQtSDQv9C+0LfQuNGG0LjQuFwiXHJcbiAgICAgICAgaXRlbXM9e3N0YXRzLnN1c3BpY2lvdXNSb3dzfVxyXG4gICAgICAgIHJlbmRlcj17KHMpID0+IDw+0YHRgtGALiB7cy5wYWdlfSwge1JFQVNPTlNbcy5yZWFzb25dID8/IHMucmVhc29ufTogPHNwYW4gY2xhc3NOYW1lPVwibXV0ZVwiPsKre3MucmF3fcK7PC9zcGFuPjwvPn1cclxuICAgICAgLz5cclxuICAgICAgPExpc3RcclxuICAgICAgICB0aXRsZT1cItCh0L7QstC/0LDQu9C4INC/0L4g0L/QvtGF0L7QttC10LzRgyDQvdCw0LfQstCw0L3QuNGOIOKAlCDQv9GA0L7QstC10YDRjNGC0LVcIlxyXG4gICAgICAgIGl0ZW1zPXtzdGF0cy5mdXp6eVBhaXJzfVxyXG4gICAgICAgIHJlbmRlcj17KHApID0+IDw+wqt7cC5wcm9kdWN0fcK7IOKGkiDCq3twLml0ZW19wrs8Lz59XHJcbiAgICAgIC8+XHJcbiAgICAgIDxMaXN0IHRpdGxlPVwi0KLQvtCy0LDRgNGLINC60LDRgtCw0LvQvtCz0LAg0LHQtdC3INC/0LDRgNGLXCIgaXRlbXM9e3N0YXRzLnVubWF0Y2hlZE5hbWVzfSByZW5kZXI9eyhuKSA9PiBufSAvPlxyXG4gICAgPC8+XHJcbiAgKVxyXG59XHJcblxyXG5jb25zdCBOdXRyaXRpb25JbXBvcnQgPSAoKSA9PiB7XHJcbiAgY29uc3QgW3N0YXR1cywgc2V0U3RhdHVzXSA9IHVzZVN0YXRlPFN0YXR1cyB8IG51bGw+KG51bGwpXHJcbiAgY29uc3QgW2xvYWRFcnJvciwgc2V0TG9hZEVycm9yXSA9IHVzZVN0YXRlPHN0cmluZyB8IG51bGw+KG51bGwpXHJcbiAgY29uc3QgW2ZpbGUsIHNldEZpbGVdID0gdXNlU3RhdGU8RmlsZSB8IG51bGw+KG51bGwpXHJcbiAgY29uc3QgW2RhdGUsIHNldERhdGVdID0gdXNlU3RhdGUoJycpXHJcbiAgY29uc3QgW2J1c3ksIHNldEJ1c3ldID0gdXNlU3RhdGUoZmFsc2UpXHJcbiAgY29uc3QgW21lc3NhZ2UsIHNldE1lc3NhZ2VdID0gdXNlU3RhdGU8eyB0b25lOiAnb2snIHwgJ2JhZCcgfCAnaW5mbyc7IHRleHQ6IHN0cmluZyB9IHwgbnVsbD4obnVsbClcclxuICBjb25zdCBbcmVzdWx0LCBzZXRSZXN1bHRdID0gdXNlU3RhdGU8U3RhdHMgfCBudWxsPihudWxsKVxyXG4gIC8vIEEgbmV3IGtleSBjbGVhcnMgdGhlIGZpbGUgaW5wdXQgYWZ0ZXIgYSBzdWNjZXNzZnVsIGltcG9ydC5cclxuICBjb25zdCBbaW5wdXRLZXksIHNldElucHV0S2V5XSA9IHVzZVN0YXRlKDApXHJcblxyXG4gIGNvbnN0IGxvYWQgPSB1c2VDYWxsYmFjayhhc3luYyAoKSA9PiB7XHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCByZXM6IGFueSA9IGF3YWl0IGFwaS5yZXNvdXJjZUFjdGlvbih7IHJlc291cmNlSWQ6IFJFU09VUkNFLCBhY3Rpb25OYW1lOiAnaW1wb3J0JyB9KVxyXG4gICAgICBzZXRTdGF0dXMocmVzLmRhdGEuc3RhdHVzKVxyXG4gICAgICBzZXRMb2FkRXJyb3IobnVsbClcclxuICAgIH0gY2F0Y2ggKGU6IGFueSkge1xyXG4gICAgICBzZXRMb2FkRXJyb3IoZT8ubWVzc2FnZSA/PyBTdHJpbmcoZSkpXHJcbiAgICB9XHJcbiAgfSwgW10pXHJcblxyXG4gIHVzZUVmZmVjdCgoKSA9PiB7IGxvYWQoKSB9LCBbbG9hZF0pXHJcblxyXG4gIGNvbnN0IG9uRmlsZSA9IChlOiBSZWFjdC5DaGFuZ2VFdmVudDxIVE1MSW5wdXRFbGVtZW50PikgPT4ge1xyXG4gICAgY29uc3QgZiA9IGUudGFyZ2V0LmZpbGVzPy5bMF0gPz8gbnVsbFxyXG4gICAgc2V0RmlsZShmKVxyXG4gICAgc2V0TWVzc2FnZShudWxsKVxyXG4gICAgaWYgKGYpIHNldERhdGUoZGF0ZUZyb21OYW1lKGYubmFtZSkpXHJcbiAgfVxyXG5cclxuICBjb25zdCB0b2RheSA9IG5ldyBEYXRlKCkudG9JU09TdHJpbmcoKS5zbGljZSgwLCAxMClcclxuICBjb25zdCB0b29CaWcgPSAhIShmaWxlICYmIHN0YXR1cyAmJiBmaWxlLnNpemUgPiBzdGF0dXMubWF4Qnl0ZXMpXHJcbiAgY29uc3QgY2FuU3VibWl0ID0gISFmaWxlICYmICEhZGF0ZSAmJiAhYnVzeSAmJiAhdG9vQmlnXHJcblxyXG4gIGNvbnN0IHN1Ym1pdCA9IGFzeW5jICgpID0+IHtcclxuICAgIGlmICghZmlsZSB8fCAhZGF0ZSkgcmV0dXJuXHJcbiAgICBpZiAoc3RhdHVzPy5jdXJyZW50ICYmICF3aW5kb3cuY29uZmlybShcclxuICAgICAgYNCU0LXQudGB0YLQstGD0Y7RidC40Lkg0YHQv9GA0LDQstC+0YfQvdC40Log0L3QsCAke3J1RGF0ZShzdGF0dXMuY3VycmVudC5kYXRlKX0gKCR7c3RhdHVzLmN1cnJlbnQuaXRlbXN9INC/0L7Qt9C40YbQuNC5KSDQsdGD0LTQtdGCINGD0LTQsNC70ZHQvSDQuCDQt9Cw0LzQtdC90ZHQvSDQvdC+0LLRi9C8LiDQn9GA0L7QtNC+0LvQttC40YLRjD9gLFxyXG4gICAgKSkgcmV0dXJuXHJcbiAgICBzZXRCdXN5KHRydWUpXHJcbiAgICBzZXRSZXN1bHQobnVsbClcclxuICAgIHNldE1lc3NhZ2UoeyB0b25lOiAnaW5mbycsIHRleHQ6ICfQmNC80L/QvtGA0YIg0LjQtNGR0YI6INGA0LDQt9Cx0L7RgCBQREYg0LfQsNC90LjQvNCw0LXRgiDQtNC+INC80LjQvdGD0YLRi+KApicgfSlcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IHFzID0gbmV3IFVSTFNlYXJjaFBhcmFtcyh7IGRhdGUsIG5hbWU6IGZpbGUubmFtZSB9KVxyXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChgJHtST09UfS9hcGkvbnV0cml0aW9uL2ltcG9ydD8ke3FzfWAsIHtcclxuICAgICAgICBtZXRob2Q6ICdQT1NUJyxcclxuICAgICAgICBoZWFkZXJzOiB7ICdjb250ZW50LXR5cGUnOiAnYXBwbGljYXRpb24vcGRmJyB9LFxyXG4gICAgICAgIGJvZHk6IGZpbGUsXHJcbiAgICAgICAgY3JlZGVudGlhbHM6ICdzYW1lLW9yaWdpbicsXHJcbiAgICAgIH0pXHJcbiAgICAgIGNvbnN0IGJvZHkgPSBhd2FpdCByZXMuanNvbigpLmNhdGNoKCgpID0+IG51bGwpXHJcbiAgICAgIGlmIChyZXMub2sgJiYgYm9keT8ub2spIHtcclxuICAgICAgICBzZXRSZXN1bHQoYm9keS5yZXN1bHQpXHJcbiAgICAgICAgc2V0TWVzc2FnZSh7IHRvbmU6ICdvaycsIHRleHQ6IGDQk9C+0YLQvtCy0L46INC30LDQs9GA0YPQttC10L3QviAke2JvZHkucmVzdWx0LmltcG9ydGVkfSDQv9C+0LfQuNGG0LjQuSwg0YHRgtCw0YDRi9C5INGB0L/RgNCw0LLQvtGH0L3QuNC6INC30LDQvNC10L3RkdC9LmAgfSlcclxuICAgICAgICBzZXRGaWxlKG51bGwpXHJcbiAgICAgICAgc2V0RGF0ZSgnJylcclxuICAgICAgICBzZXRJbnB1dEtleSgoaykgPT4gayArIDEpXHJcbiAgICAgIH0gZWxzZSBpZiAocmVzLnN0YXR1cyA9PT0gNDEzKSB7XHJcbiAgICAgICAgc2V0TWVzc2FnZSh7IHRvbmU6ICdiYWQnLCB0ZXh0OiAn0KTQsNC50Lsg0YHQu9C40YjQutC+0Lwg0LHQvtC70YzRiNC+0LknIH0pXHJcbiAgICAgIH0gZWxzZSB7XHJcbiAgICAgICAgc2V0TWVzc2FnZSh7IHRvbmU6ICdiYWQnLCB0ZXh0OiBib2R5Py5lcnJvciA/PyBg0J7RiNC40LHQutCwICR7cmVzLnN0YXR1c30uINCS0L7Qt9C80L7QttC90L4sINGB0LXRgdGB0LjRjyDQuNGB0YLQtdC60LvQsCDigJQg0LLQvtC50LTQuNGC0LUg0YHQvdC+0LLQsC5gIH0pXHJcbiAgICAgIH1cclxuICAgIH0gY2F0Y2ggKGU6IGFueSkge1xyXG4gICAgICBzZXRNZXNzYWdlKHsgdG9uZTogJ2JhZCcsIHRleHQ6IGDQodC10YLRjDogJHtlPy5tZXNzYWdlID8/IGV9YCB9KVxyXG4gICAgfSBmaW5hbGx5IHtcclxuICAgICAgc2V0QnVzeShmYWxzZSlcclxuICAgICAgbG9hZCgpXHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBjb25zdCBjdXJyZW50ID0gc3RhdHVzPy5jdXJyZW50XHJcbiAgY29uc3QgbGFzdCA9IHN0YXR1cz8ubGFzdEpvYlxyXG4gIGNvbnN0IHNob3duU3RhdHMgPSByZXN1bHQgPz8gKGxhc3Q/LnN0YXR1cyA9PT0gJ3N1Y2Nlc3MnID8gbGFzdC5zdGF0cyA6IG51bGwpXHJcblxyXG4gIHJldHVybiAoXHJcbiAgICA8ZGl2IGNsYXNzTmFtZT1cInNtblwiPlxyXG4gICAgICA8c3R5bGU+e0NTU308L3N0eWxlPlxyXG4gICAgICA8aDI+0KHQv9GA0LDQstC+0YfQvdC40Log0JrQkdCW0KM8L2gyPlxyXG4gICAgICA8cCBjbGFzc05hbWU9XCJzdWJcIj5cclxuICAgICAgICDQmtCw0LvQvtGA0LjQudC90L7RgdGC0YwsINCR0JbQoyDQuCDRgdC+0YHRgtCw0LIg0LHQu9GO0LQg0LjQtyDQtNC+0LrRg9C80LXQvdGC0LAg0YHQtdGC0LggwqvQmNC90YTQvtGA0LzQsNGG0LjRjyDQtNC70Y8g0L/QvtGC0YDQtdCx0LjRgtC10LvRj8K7LlxyXG4gICAgICAgINCY0LzQv9C+0YDRgiDQv9C+0LvQvdC+0YHRgtGM0Y4g0LfQsNC80LXQvdGP0LXRgiDQtNC10LnRgdGC0LLRg9GO0YnQuNC5INGB0L/RgNCw0LLQvtGH0L3QuNC6LlxyXG4gICAgICA8L3A+XHJcblxyXG4gICAgICB7bG9hZEVycm9yID8gPGRpdiBjbGFzc05hbWU9XCJzbW4tYWxlcnQgYmFkXCI+0J3QtSDRg9C00LDQu9C+0YHRjCDQt9Cw0LPRgNGD0LfQuNGC0Ywg0YHQvtGB0YLQvtGP0L3QuNC1OiB7bG9hZEVycm9yfTwvZGl2PiA6IG51bGx9XHJcblxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1jYXJkXCI+XHJcbiAgICAgICAgPGgzPtCU0LXQudGB0YLQstGD0Y7RidC40Lkg0YHQv9GA0LDQstC+0YfQvdC40Lo8L2gzPlxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWJvZHlcIj5cclxuICAgICAgICAgIHtjdXJyZW50ID8gKFxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1ncmlkXCI+XHJcbiAgICAgICAgICAgICAgPEZpZyBsYWJlbD1cItCU0L7QutGD0LzQtdC90YIg0L3QsFwiIHZhbHVlPXtydURhdGUoY3VycmVudC5kYXRlKX0gLz5cclxuICAgICAgICAgICAgICA8RmlnIGxhYmVsPVwi0J/QvtC30LjRhtC40LlcIiB2YWx1ZT17Y3VycmVudC5pdGVtc30gLz5cclxuICAgICAgICAgICAgICA8RmlnIGxhYmVsPVwi0KEg0L3QtdC/0L7Qu9C90YvQvCDRgdC+0YHRgtCw0LLQvtC8XCIgdmFsdWU9e2N1cnJlbnQuaW5jb21wbGV0ZX0gLz5cclxuICAgICAgICAgICAgICA8RmlnIGxhYmVsPVwi0JfQsNCz0YDRg9C20LXQvVwiIHZhbHVlPXtkdChjdXJyZW50LmltcG9ydGVkQXQpfSAvPlxyXG4gICAgICAgICAgICAgIDxkaXYgc3R5bGU9e3sgZ3JpZENvbHVtbjogJzEgLyAtMScgfX0+XHJcbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cImxcIj7QpNCw0LnQuzwvZGl2PlxyXG4gICAgICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJtdXRlXCIgc3R5bGU9e3sgb3ZlcmZsb3dXcmFwOiAnYW55d2hlcmUnIH19PntjdXJyZW50LnRpdGxlfTwvZGl2PlxyXG4gICAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgICA8L2Rpdj5cclxuICAgICAgICAgICkgOiAoXHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwibXV0ZVwiPntzdGF0dXMgPyAn0KHQv9GA0LDQstC+0YfQvdC40Log0L3QtSDQt9Cw0LPRgNGD0LbQtdC9LicgOiAn0JfQsNCz0YDRg9C30LrQsOKApid9PC9kaXY+XHJcbiAgICAgICAgICApfVxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICA8L2Rpdj5cclxuXHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWNhcmRcIj5cclxuICAgICAgICA8aDM+0JjQvNC/0L7RgNGCINC90L7QstC+0LPQviDRhNCw0LnQu9CwPC9oMz5cclxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1ib2R5XCI+XHJcbiAgICAgICAgICB7bWVzc2FnZSA/IDxkaXYgY2xhc3NOYW1lPXtgc21uLWFsZXJ0ICR7bWVzc2FnZS50b25lfWB9PnttZXNzYWdlLnRleHR9PC9kaXY+IDogbnVsbH1cclxuICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWZvcm1cIj5cclxuICAgICAgICAgICAgPGxhYmVsPlxyXG4gICAgICAgICAgICAgINCk0LDQudC7IFBERlxyXG4gICAgICAgICAgICAgIDxpbnB1dCBrZXk9e2lucHV0S2V5fSB0eXBlPVwiZmlsZVwiIGFjY2VwdD1cImFwcGxpY2F0aW9uL3BkZiwucGRmXCIgb25DaGFuZ2U9e29uRmlsZX0gZGlzYWJsZWQ9e2J1c3l9IC8+XHJcbiAgICAgICAgICAgIDwvbGFiZWw+XHJcbiAgICAgICAgICAgIDxsYWJlbD5cclxuICAgICAgICAgICAgICDQlNCw0YLQsCDQtNC+0LrRg9C80LXQvdGC0LBcclxuICAgICAgICAgICAgICA8aW5wdXQgdHlwZT1cImRhdGVcIiB2YWx1ZT17ZGF0ZX0gbWF4PXt0b2RheX0gb25DaGFuZ2U9eyhlKSA9PiBzZXREYXRlKGUudGFyZ2V0LnZhbHVlKX0gZGlzYWJsZWQ9e2J1c3l9IC8+XHJcbiAgICAgICAgICAgIDwvbGFiZWw+XHJcbiAgICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIG9uQ2xpY2s9e3N1Ym1pdH0gZGlzYWJsZWQ9eyFjYW5TdWJtaXR9PlxyXG4gICAgICAgICAgICAgIHtidXN5ID8gJ9CY0LzQv9C+0YDRgiDQuNC00ZHRguKApicgOiAn0JjQvNC/0L7RgNGC0LjRgNC+0LLQsNGC0YwnfVxyXG4gICAgICAgICAgICA8L2J1dHRvbj5cclxuICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tbm90ZVwiPlxyXG4gICAgICAgICAgICB7dG9vQmlnXHJcbiAgICAgICAgICAgICAgPyBg0KTQsNC50Lsg0LHQvtC70YzRiNC1ICR7TWF0aC5yb3VuZCgoc3RhdHVzPy5tYXhCeXRlcyA/PyAwKSAvIDEwMjQgLyAxMDI0KX0g0JzQkS5gXHJcbiAgICAgICAgICAgICAgOiBmaWxlICYmICFkYXRlXHJcbiAgICAgICAgICAgICAgICA/ICfQkiDQuNC80LXQvdC4INGE0LDQudC70LAg0L3QtdGCINC00LDRgtGLOiDRg9C60LDQttC40YLQtSDQtNCw0YLRgyDQtNC+0LrRg9C80LXQvdGC0LAuJ1xyXG4gICAgICAgICAgICAgICAgOiBgUERGINC00L4gJHtNYXRoLnJvdW5kKChzdGF0dXM/Lm1heEJ5dGVzID8/IDEwNDg1NzYwKSAvIDEwMjQgLyAxMDI0KX0g0JzQkS4g0JXRgdC70Lgg0YTQsNC50Lsg0L3QtSDRgNCw0LfQsdC10YDRkdGC0YHRjywg0LTQtdC50YHRgtCy0YPRjtGJ0LjQuSDRgdC/0YDQsNCy0L7Rh9C90LjQuiDQvtGB0YLQsNC90LXRgtGB0Y8uYH1cclxuICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICA8L2Rpdj5cclxuXHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWNhcmRcIj5cclxuICAgICAgICA8aDM+XHJcbiAgICAgICAgICDQn9C+0YHQu9C10LTQvdC40Lkg0LjQvNC/0L7RgNGCe2xhc3QgPyBgOiAke2R0KGxhc3QuZmluaXNoZWRBdCA/PyBsYXN0LnN0YXJ0ZWRBdCl9YCA6ICcnfVxyXG4gICAgICAgICAge2xhc3Q/LnN0YXR1cyA9PT0gJ2ZhaWxlZCcgPyAnIOKAlCDQvtGI0LjQsdC60LAnIDogJyd9XHJcbiAgICAgICAgICB7bGFzdD8uc3RhdHVzID09PSAncnVubmluZycgPyAnIOKAlCDQstGL0L/QvtC70L3Rj9C10YLRgdGPJyA6ICcnfVxyXG4gICAgICAgIDwvaDM+XHJcbiAgICAgICAge2xhc3Q/LnN0YXR1cyA9PT0gJ2ZhaWxlZCcgJiYgIXJlc3VsdCA/IChcclxuICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWJvZHlcIj48ZGl2IGNsYXNzTmFtZT1cInNtbi1hbGVydCBiYWRcIj57bGFzdC5lcnJvcn08L2Rpdj48L2Rpdj5cclxuICAgICAgICApIDogbnVsbH1cclxuICAgICAgICB7c2hvd25TdGF0cyA/IDxSZXN1bHQgc3RhdHM9e3Nob3duU3RhdHN9IC8+IDogbnVsbH1cclxuICAgICAgICB7IWxhc3QgJiYgIXJlc3VsdCA/IDxkaXYgY2xhc3NOYW1lPVwic21uLWJvZHkgbXV0ZVwiPtCY0LzQv9C+0YDRgtC+0LIg0LXRidGRINC90LUg0LHRi9C70L4uPC9kaXY+IDogbnVsbH1cclxuICAgICAgPC9kaXY+XHJcbiAgICA8L2Rpdj5cclxuICApXHJcbn1cclxuXHJcbmV4cG9ydCBkZWZhdWx0IE51dHJpdGlvbkltcG9ydFxyXG4iLCJpbXBvcnQgUmVhY3QsIHsgdXNlU3RhdGUgfSBmcm9tICdyZWFjdCdcclxuaW1wb3J0IHsgQXBpQ2xpZW50IH0gZnJvbSAnYWRtaW5qcydcclxuXHJcbi8vIMKr0J/QvtC00YHQutCw0LfQutC4wrsgbGlzdDogc3dpdGNoIGluIHRoZSDCq9CQ0LrRgtC40LLQvdCwwrsgY29sdW1uLiBQb3N0cyB0aGUgd2FudGVkIHN0YXRlIHRvIHRoZVxyXG4vLyBoaWRkZW4gYHRvZ2dsZUVuYWJsZWRgIHJlY29yZCBhY3Rpb24gKHN1Z2dlc3Rpb25zLnJlc291cmNlLnRzKS5cclxuXHJcbmNvbnN0IGFwaSA9IG5ldyBBcGlDbGllbnQoKVxyXG5cclxuY29uc3QgaXNPbiA9ICh2OiB1bmtub3duKSA9PiB2ID09PSB0cnVlIHx8IHYgPT09ICd0cnVlJ1xyXG5cclxuY29uc3QgRW5hYmxlZFRvZ2dsZSA9ICh7IHJlY29yZCwgcmVzb3VyY2UsIHByb3BlcnR5IH06IGFueSkgPT4ge1xyXG4gIGNvbnN0IFtlbmFibGVkLCBzZXRFbmFibGVkXSA9IHVzZVN0YXRlPGJvb2xlYW4+KGlzT24ocmVjb3JkPy5wYXJhbXM/Lltwcm9wZXJ0eS5wYXRoXSkpXHJcbiAgY29uc3QgW2J1c3ksIHNldEJ1c3ldID0gdXNlU3RhdGUoZmFsc2UpXHJcbiAgY29uc3QgW2Vycm9yLCBzZXRFcnJvcl0gPSB1c2VTdGF0ZTxzdHJpbmcgfCBudWxsPihudWxsKVxyXG5cclxuICBjb25zdCB0b2dnbGUgPSBhc3luYyAoZXZlbnQ6IFJlYWN0Lk1vdXNlRXZlbnQpID0+IHtcclxuICAgIC8vIFRoZSByb3cgaXRzZWxmIG9wZW5zIHRoZSByZWNvcmQgb24gY2xpY2suXHJcbiAgICBldmVudC5zdG9wUHJvcGFnYXRpb24oKVxyXG4gICAgZXZlbnQucHJldmVudERlZmF1bHQoKVxyXG4gICAgaWYgKGJ1c3kgfHwgIXJlY29yZD8uaWQpIHJldHVyblxyXG4gICAgY29uc3QgbmV4dCA9ICFlbmFibGVkXHJcbiAgICBzZXRCdXN5KHRydWUpXHJcbiAgICBzZXRFcnJvcihudWxsKVxyXG4gICAgc2V0RW5hYmxlZChuZXh0KVxyXG4gICAgdHJ5IHtcclxuICAgICAgY29uc3QgcmVzcG9uc2UgPSBhd2FpdCBhcGkucmVjb3JkQWN0aW9uKHtcclxuICAgICAgICByZXNvdXJjZUlkOiByZXNvdXJjZS5pZCxcclxuICAgICAgICByZWNvcmRJZDogcmVjb3JkLmlkLFxyXG4gICAgICAgIGFjdGlvbk5hbWU6ICd0b2dnbGVFbmFibGVkJyxcclxuICAgICAgICBkYXRhOiB7IGVuYWJsZWQ6IFN0cmluZyhuZXh0KSB9LFxyXG4gICAgICB9KVxyXG4gICAgICBjb25zdCBzYXZlZCA9IHJlc3BvbnNlPy5kYXRhPy5yZWNvcmQ/LnBhcmFtcz8uW3Byb3BlcnR5LnBhdGhdXHJcbiAgICAgIGlmIChzYXZlZCAhPT0gdW5kZWZpbmVkKSBzZXRFbmFibGVkKGlzT24oc2F2ZWQpKVxyXG4gICAgfSBjYXRjaCAoZXJyOiBhbnkpIHtcclxuICAgICAgc2V0RW5hYmxlZCghbmV4dClcclxuICAgICAgc2V0RXJyb3IoZXJyPy5yZXNwb25zZT8uZGF0YT8ubWVzc2FnZSA/PyBlcnI/Lm1lc3NhZ2UgPz8gJ9Cd0LUg0YPQtNCw0LvQvtGB0Ywg0YHQvtGF0YDQsNC90LjRgtGMJylcclxuICAgIH0gZmluYWxseSB7XHJcbiAgICAgIHNldEJ1c3koZmFsc2UpXHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBjb25zdCBsYWJlbCA9IGVuYWJsZWQgPyAn0JLQutC70Y7Rh9C10L3QsCcgOiAn0JLRi9C60LvRjtGH0LXQvdCwJ1xyXG5cclxuICByZXR1cm4gKFxyXG4gICAgPHNwYW4gc3R5bGU9e3sgZGlzcGxheTogJ2lubGluZS1mbGV4JywgYWxpZ25JdGVtczogJ2NlbnRlcicsIGdhcDogOCB9fT5cclxuICAgICAgPGJ1dHRvblxyXG4gICAgICAgIHR5cGU9XCJidXR0b25cIlxyXG4gICAgICAgIHJvbGU9XCJzd2l0Y2hcIlxyXG4gICAgICAgIGFyaWEtY2hlY2tlZD17ZW5hYmxlZH1cclxuICAgICAgICBhcmlhLWxhYmVsPXtgJHtsYWJlbH06ICR7cmVjb3JkPy5wYXJhbXM/LnRpdGxlID8/ICcnfWB9XHJcbiAgICAgICAgdGl0bGU9e2Vycm9yID8/IChlbmFibGVkID8gJ9CS0YvQutC70Y7Rh9C40YLRjCDQv9C+0LTRgdC60LDQt9C60YMnIDogJ9CS0LrQu9GO0YfQuNGC0Ywg0L/QvtC00YHQutCw0LfQutGDJyl9XHJcbiAgICAgICAgZGlzYWJsZWQ9e2J1c3l9XHJcbiAgICAgICAgb25DbGljaz17dG9nZ2xlfVxyXG4gICAgICAgIHN0eWxlPXt7XHJcbiAgICAgICAgICBwb3NpdGlvbjogJ3JlbGF0aXZlJyxcclxuICAgICAgICAgIHdpZHRoOiA0MCxcclxuICAgICAgICAgIGhlaWdodDogMjIsXHJcbiAgICAgICAgICBwYWRkaW5nOiAwLFxyXG4gICAgICAgICAgYm9yZGVyOiAnbm9uZScsXHJcbiAgICAgICAgICBib3JkZXJSYWRpdXM6IDExLFxyXG4gICAgICAgICAgYmFja2dyb3VuZDogZXJyb3IgPyAnI2MyMDAxMicgOiBlbmFibGVkID8gJyMzMDQwZDYnIDogJyNjNGM0ZDQnLFxyXG4gICAgICAgICAgY3Vyc29yOiBidXN5ID8gJ3Byb2dyZXNzJyA6ICdwb2ludGVyJyxcclxuICAgICAgICAgIG9wYWNpdHk6IGJ1c3kgPyAwLjcgOiAxLFxyXG4gICAgICAgICAgdHJhbnNpdGlvbjogJ2JhY2tncm91bmQgLjE1cycsXHJcbiAgICAgICAgICBmbGV4OiAnMCAwIGF1dG8nLFxyXG4gICAgICAgIH19XHJcbiAgICAgID5cclxuICAgICAgICA8c3BhblxyXG4gICAgICAgICAgc3R5bGU9e3tcclxuICAgICAgICAgICAgcG9zaXRpb246ICdhYnNvbHV0ZScsXHJcbiAgICAgICAgICAgIHRvcDogMyxcclxuICAgICAgICAgICAgbGVmdDogZW5hYmxlZCA/IDIxIDogMyxcclxuICAgICAgICAgICAgd2lkdGg6IDE2LFxyXG4gICAgICAgICAgICBoZWlnaHQ6IDE2LFxyXG4gICAgICAgICAgICBib3JkZXJSYWRpdXM6ICc1MCUnLFxyXG4gICAgICAgICAgICBiYWNrZ3JvdW5kOiAnI2ZmZicsXHJcbiAgICAgICAgICAgIGJveFNoYWRvdzogJzAgMXB4IDJweCByZ2JhKDAsMCwwLC4yNSknLFxyXG4gICAgICAgICAgICB0cmFuc2l0aW9uOiAnbGVmdCAuMTVzJyxcclxuICAgICAgICAgICAgcG9pbnRlckV2ZW50czogJ25vbmUnLFxyXG4gICAgICAgICAgfX1cclxuICAgICAgICAvPlxyXG4gICAgICA8L2J1dHRvbj5cclxuICAgICAgPHNwYW4gc3R5bGU9e3sgZm9udFNpemU6IDEzLCBjb2xvcjogZXJyb3IgPyAnI2MyMDAxMicgOiAnIzZjNmM4YScgfX0+XHJcbiAgICAgICAge2Vycm9yID8gJ9Ce0YjQuNCx0LrQsCcgOiBsYWJlbH1cclxuICAgICAgPC9zcGFuPlxyXG4gICAgPC9zcGFuPlxyXG4gIClcclxufVxyXG5cclxuZXhwb3J0IGRlZmF1bHQgRW5hYmxlZFRvZ2dsZVxyXG4iLCJpbXBvcnQgUmVhY3QsIHsgdXNlRWZmZWN0LCB1c2VNZW1vLCB1c2VTdGF0ZSB9IGZyb20gJ3JlYWN0J1xuaW1wb3J0IHsgZmxhdCB9IGZyb20gJ2FkbWluanMnXG5cbi8vIGpzb25iIGNvbHVtbiAocGF5bG9hZCwgYXZhaWxhYmlsaXR5X3J1bGVzLCAuLi4pOiBlZGl0IGFuZCBzaG93IGFzIGZvcm1hdHRlZCBKU09OLlxuLy8gQWRtaW5KUyBmbGF0dGVucyB0aGUgdmFsdWUgaW50byBgcGF5bG9hZC5zbG90cy5idWRnZXRfbWF4YCwgLi4uIHNvIGBwYXJhbXMucGF5bG9hZGAgaXRzZWxmIGlzXG4vLyBnb25lIGFuZCBhIHBsYWluIHRleHRhcmVhIHN0YXlzIGVtcHR5LiBIZXJlIHRoZSB2YWx1ZSBpcyBnYXRoZXJlZCBiYWNrIHdpdGggYGZsYXQuZ2V0YCwgYW5kIHRoZVxuLy8gZm9ybSBnZXRzIHRoZSB3aG9sZSBKU09OIHRleHQgdW5kZXIgdGhlIGNvbHVtbiBuYW1lOyB0aGUgYGJlZm9yZWAgaG9vayBvZiB0aGUgcmVzb3VyY2UgcGFyc2VzXG4vLyBhbmQgY2hlY2tzIGl0IChyZXNvdXJjZXMvanNvbi1maWVsZHMudHMpLlxuXG5jb25zdCB0b1RleHQgPSAodmFsdWU6IHVua25vd24pOiBzdHJpbmcgPT5cbiAgdmFsdWUgPT09IHVuZGVmaW5lZCB8fCB2YWx1ZSA9PT0gbnVsbCA/ICcnIDogSlNPTi5zdHJpbmdpZnkodmFsdWUsIG51bGwsIDIpXG5cbmNvbnN0IHBhcnNlRXJyb3IgPSAodGV4dDogc3RyaW5nKTogc3RyaW5nIHwgbnVsbCA9PiB7XG4gIGlmICghdGV4dC50cmltKCkpIHJldHVybiBudWxsXG4gIHRyeSB7XG4gICAgSlNPTi5wYXJzZSh0ZXh0KVxuICAgIHJldHVybiBudWxsXG4gIH0gY2F0Y2ggKGVycm9yOiBhbnkpIHtcbiAgICByZXR1cm4gZXJyb3I/Lm1lc3NhZ2UgPz8gJ9Cd0LXQstC10YDQvdGL0LkgSlNPTidcbiAgfVxufVxuXG5jb25zdCBjdXJyZW50VmFsdWUgPSAocmVjb3JkOiBhbnksIHBhdGg6IHN0cmluZyk6IHVua25vd24gPT4ge1xuICBjb25zdCBwYXJhbXMgPSByZWNvcmQ/LnBhcmFtcyA/PyB7fVxuICBjb25zdCByYXcgPSBwYXJhbXNbcGF0aF1cbiAgLy8gQWZ0ZXIgYSByZWZ1c2VkIHNhdmUgdGhlIGZvcm0ga2VlcHMgdGhlIHRleHQgdGhhdCB3YXMgc2VudC5cbiAgaWYgKHR5cGVvZiByYXcgPT09ICdzdHJpbmcnKSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBKU09OLnBhcnNlKHJhdylcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiByYXdcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGZsYXQuZ2V0KHBhcmFtcywgcGF0aClcbn1cblxuY29uc3QgbGFiZWxTdHlsZTogUmVhY3QuQ1NTUHJvcGVydGllcyA9IHtcbiAgZGlzcGxheTogJ2Jsb2NrJyxcbiAgbWFyZ2luQm90dG9tOiA4LFxuICBmb250U2l6ZTogMTIsXG4gIGxpbmVIZWlnaHQ6ICcxNnB4JyxcbiAgY29sb3I6ICcjNDU0NjU1Jyxcbn1cblxuY29uc3QgSnNvbkZpZWxkID0gKHsgcHJvcGVydHksIHJlY29yZCwgb25DaGFuZ2UsIHdoZXJlIH06IGFueSkgPT4ge1xuICBjb25zdCBwYXRoOiBzdHJpbmcgPSBwcm9wZXJ0eS5wYXRoXG4gIGNvbnN0IGluaXRpYWwgPSB1c2VNZW1vKCgpID0+IHtcbiAgICBjb25zdCB2YWx1ZSA9IGN1cnJlbnRWYWx1ZShyZWNvcmQsIHBhdGgpXG4gICAgcmV0dXJuIHR5cGVvZiB2YWx1ZSA9PT0gJ3N0cmluZycgPyB2YWx1ZSA6IHRvVGV4dCh2YWx1ZSlcbiAgICAvLyBPbmx5IHRoZSByZWNvcmQgdGhhdCB3YXMgb3BlbmVkOiBsYXRlciBwYXJhbXMgY29tZSBmcm9tIHRoaXMgZmllbGQgaXRzZWxmLlxuICAgIC8vIGVzbGludC1kaXNhYmxlLW5leHQtbGluZSByZWFjdC1ob29rcy9leGhhdXN0aXZlLWRlcHNcbiAgfSwgW3JlY29yZD8uaWRdKVxuICBjb25zdCBbdGV4dCwgc2V0VGV4dF0gPSB1c2VTdGF0ZShpbml0aWFsKVxuXG4gIGNvbnN0IGlzRWRpdCA9IHdoZXJlID09PSAnZWRpdCcgJiYgdHlwZW9mIG9uQ2hhbmdlID09PSAnZnVuY3Rpb24nXG5cbiAgLy8gSGFuZCB0aGUgZm9ybSB0aGUgdGV4dCByaWdodCBhd2F5OiBvdGhlcndpc2UgaXQgc2VuZHMgdGhlIGZsYXQga2V5cyB3aXRoIGV2ZXJ5IG51bWJlciBhc1xuICAvLyBhIHN0cmluZywgYW5kIHRoZSBob29rIGxlYXZlcyB0aGUgY29sdW1uIGFsb25lLlxuICB1c2VFZmZlY3QoKCkgPT4ge1xuICAgIGlmIChpc0VkaXQpIG9uQ2hhbmdlKHBhdGgsIGluaXRpYWwpXG4gICAgc2V0VGV4dChpbml0aWFsKVxuICAgIC8vIGVzbGludC1kaXNhYmxlLW5leHQtbGluZSByZWFjdC1ob29rcy9leGhhdXN0aXZlLWRlcHNcbiAgfSwgW2luaXRpYWxdKVxuXG4gIGNvbnN0IGxhYmVsID0gcHJvcGVydHkubGFiZWwgPz8gcGF0aFxuXG4gIGlmICghaXNFZGl0KSB7XG4gICAgcmV0dXJuIChcbiAgICAgIDxkaXYgc3R5bGU9e3sgbWFyZ2luQm90dG9tOiAyNCB9fT5cbiAgICAgICAgPHNwYW4gc3R5bGU9e2xhYmVsU3R5bGV9PntsYWJlbH08L3NwYW4+XG4gICAgICAgIHt0ZXh0ID8gKFxuICAgICAgICAgIDxwcmVcbiAgICAgICAgICAgIHN0eWxlPXt7XG4gICAgICAgICAgICAgIG1hcmdpbjogMCxcbiAgICAgICAgICAgICAgcGFkZGluZzogMTIsXG4gICAgICAgICAgICAgIGJhY2tncm91bmQ6ICcjZjZmN2ZiJyxcbiAgICAgICAgICAgICAgYm9yZGVyOiAnMXB4IHNvbGlkICNlM2U0ZWYnLFxuICAgICAgICAgICAgICBib3JkZXJSYWRpdXM6IDQsXG4gICAgICAgICAgICAgIGZvbnRTaXplOiAxMixcbiAgICAgICAgICAgICAgbGluZUhlaWdodDogJzE4cHgnLFxuICAgICAgICAgICAgICB3aGl0ZVNwYWNlOiAncHJlLXdyYXAnLFxuICAgICAgICAgICAgICB3b3JkQnJlYWs6ICdicmVhay13b3JkJyxcbiAgICAgICAgICAgIH19XG4gICAgICAgICAgPlxuICAgICAgICAgICAge3RleHR9XG4gICAgICAgICAgPC9wcmU+XG4gICAgICAgICkgOiAoXG4gICAgICAgICAgPHNwYW4gc3R5bGU9e3sgY29sb3I6ICcjOTk5JyB9fT7igJQ8L3NwYW4+XG4gICAgICAgICl9XG4gICAgICA8L2Rpdj5cbiAgICApXG4gIH1cblxuICBjb25zdCBsb2NhbEVycm9yID0gcGFyc2VFcnJvcih0ZXh0KVxuICBjb25zdCBzZXJ2ZXJFcnJvciA9IHJlY29yZD8uZXJyb3JzPy5bcGF0aF0/Lm1lc3NhZ2VcbiAgY29uc3QgZXJyb3IgPSBsb2NhbEVycm9yID8gYNCd0LXQstC10YDQvdGL0LkgSlNPTjogJHtsb2NhbEVycm9yfWAgOiBzZXJ2ZXJFcnJvclxuICBjb25zdCByb3dzID0gTWF0aC5taW4oTWF0aC5tYXgodGV4dC5zcGxpdCgnXFxuJykubGVuZ3RoICsgMSwgNCksIDQwKVxuXG4gIHJldHVybiAoXG4gICAgPGRpdiBzdHlsZT17eyBtYXJnaW5Cb3R0b206IDI0IH19PlxuICAgICAgPGxhYmVsIGh0bWxGb3I9e3BhdGh9IHN0eWxlPXtsYWJlbFN0eWxlfT5cbiAgICAgICAge2xhYmVsfVxuICAgICAgPC9sYWJlbD5cbiAgICAgIDx0ZXh0YXJlYVxuICAgICAgICBpZD17cGF0aH1cbiAgICAgICAgbmFtZT17cGF0aH1cbiAgICAgICAgdmFsdWU9e3RleHR9XG4gICAgICAgIHJvd3M9e3Jvd3N9XG4gICAgICAgIHNwZWxsQ2hlY2s9e2ZhbHNlfVxuICAgICAgICBkaXNhYmxlZD17cHJvcGVydHkuaXNEaXNhYmxlZH1cbiAgICAgICAgb25DaGFuZ2U9eyhldmVudCkgPT4ge1xuICAgICAgICAgIHNldFRleHQoZXZlbnQudGFyZ2V0LnZhbHVlKVxuICAgICAgICAgIG9uQ2hhbmdlKHBhdGgsIGV2ZW50LnRhcmdldC52YWx1ZSlcbiAgICAgICAgfX1cbiAgICAgICAgc3R5bGU9e3tcbiAgICAgICAgICB3aWR0aDogJzEwMCUnLFxuICAgICAgICAgIGJveFNpemluZzogJ2JvcmRlci1ib3gnLFxuICAgICAgICAgIHBhZGRpbmc6IDEyLFxuICAgICAgICAgIGZvbnRGYW1pbHk6ICdTRk1vbm8tUmVndWxhciwgQ29uc29sYXMsIFwiTGliZXJhdGlvbiBNb25vXCIsIE1lbmxvLCBtb25vc3BhY2UnLFxuICAgICAgICAgIGZvbnRTaXplOiAxMixcbiAgICAgICAgICBsaW5lSGVpZ2h0OiAnMThweCcsXG4gICAgICAgICAgYm9yZGVyOiBgMXB4IHNvbGlkICR7ZXJyb3IgPyAnI2MyMDAxMicgOiAnI2MwYzBjYSd9YCxcbiAgICAgICAgICBib3JkZXJSYWRpdXM6IDQsXG4gICAgICAgICAgcmVzaXplOiAndmVydGljYWwnLFxuICAgICAgICB9fVxuICAgICAgLz5cbiAgICAgIHtlcnJvciA/IChcbiAgICAgICAgPGRpdiBzdHlsZT17eyBtYXJnaW5Ub3A6IDQsIGZvbnRTaXplOiAxMiwgY29sb3I6ICcjYzIwMDEyJyB9fT57ZXJyb3J9PC9kaXY+XG4gICAgICApIDogbnVsbH1cbiAgICA8L2Rpdj5cbiAgKVxufVxuXG5leHBvcnQgZGVmYXVsdCBKc29uRmllbGRcbiIsIkFkbWluSlMuVXNlckNvbXBvbmVudHMgPSB7fVxuaW1wb3J0IEltYWdlUHJldmlldyBmcm9tICcuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2ltYWdlLXByZXZpZXcnXG5BZG1pbkpTLlVzZXJDb21wb25lbnRzLkltYWdlUHJldmlldyA9IEltYWdlUHJldmlld1xuaW1wb3J0IEF0dHJpYnV0ZXNTaG93IGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvYXR0cmlidXRlcy1zaG93J1xuQWRtaW5KUy5Vc2VyQ29tcG9uZW50cy5BdHRyaWJ1dGVzU2hvdyA9IEF0dHJpYnV0ZXNTaG93XG5pbXBvcnQgSW5ncmVkaWVudHNTaG93IGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvaW5ncmVkaWVudHMtc2hvdydcbkFkbWluSlMuVXNlckNvbXBvbmVudHMuSW5ncmVkaWVudHNTaG93ID0gSW5ncmVkaWVudHNTaG93XG5pbXBvcnQgRGFzaGJvYXJkIGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvZGFzaGJvYXJkJ1xuQWRtaW5KUy5Vc2VyQ29tcG9uZW50cy5EYXNoYm9hcmQgPSBEYXNoYm9hcmRcbmltcG9ydCBOdXRyaXRpb25JbXBvcnQgZnJvbSAnLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9udXRyaXRpb24taW1wb3J0J1xuQWRtaW5KUy5Vc2VyQ29tcG9uZW50cy5OdXRyaXRpb25JbXBvcnQgPSBOdXRyaXRpb25JbXBvcnRcbmltcG9ydCBFbmFibGVkVG9nZ2xlIGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvZW5hYmxlZC10b2dnbGUnXG5BZG1pbkpTLlVzZXJDb21wb25lbnRzLkVuYWJsZWRUb2dnbGUgPSBFbmFibGVkVG9nZ2xlXG5pbXBvcnQgSnNvbkZpZWxkIGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvanNvbi1maWVsZCdcbkFkbWluSlMuVXNlckNvbXBvbmVudHMuSnNvbkZpZWxkID0gSnNvbkZpZWxkIl0sIm5hbWVzIjpbIkltYWdlUHJldmlldyIsInJlY29yZCIsInByb3BlcnR5IiwidXJsIiwicGFyYW1zIiwicGF0aCIsIlJlYWN0IiwiY3JlYXRlRWxlbWVudCIsInNyYyIsImFsdCIsInN0eWxlIiwibWF4V2lkdGgiLCJtYXhIZWlnaHQiLCJvYmplY3RGaXQiLCJkaXNwbGF5IiwiYm9yZGVyIiwiYm9yZGVyUmFkaXVzIiwibWFyZ2luVG9wIiwiQXR0cmlidXRlc1Nob3ciLCJwcmVmaXgiLCJpbmRpY2VzIiwiU2V0IiwiT2JqZWN0Iiwia2V5cyIsImZvckVhY2giLCJrZXkiLCJzdGFydHNXaXRoIiwiaWR4IiwicGFyc2VJbnQiLCJzbGljZSIsImxlbmd0aCIsInNwbGl0IiwiaXNOYU4iLCJhZGQiLCJhdHRycyIsIkFycmF5IiwiZnJvbSIsInNvcnQiLCJhIiwiYiIsIm1hcCIsImkiLCJpZCIsIm5hbWUiLCJmaWx0ZXIiLCJjb2xvciIsImZsZXhXcmFwIiwiZ2FwIiwiYXR0ciIsInBhZGRpbmciLCJiYWNrZ3JvdW5kIiwiZm9udFNpemUiLCJJbmdyZWRpZW50c1Nob3ciLCJyYXciLCJpdGVtcyIsInBhcnNlZCIsIkpTT04iLCJwYXJzZSIsImlzQXJyYXkiLCJ2Iiwiam9pbiIsImFwaSIsIkFwaUNsaWVudCIsIlJPT1QiLCJTVEFUVVMiLCJzdWNjZXNzIiwiZmFpbGVkIiwicGFydGlhbF9mYWlsZWQiLCJydW5uaW5nIiwic3RhbGUiLCJUT05FIiwib2siLCJ3YXJuIiwiYmFkIiwiaW5mbyIsIm11dGVkIiwiU1RBVFVTX1RPTkUiLCJDU1MiLCJkdCIsImlzbyIsIkRhdGUiLCJ0b0xvY2FsZVN0cmluZyIsImRheSIsIm1vbnRoIiwieWVhciIsImhvdXIiLCJtaW51dGUiLCJkdFNob3J0IiwiQ0lUWV9ST1dTIiwiYWdvIiwibWluIiwiTWF0aCIsInJvdW5kIiwibm93IiwiZ2V0VGltZSIsImgiLCJkdXJhdGlvbiIsIm1zIiwicyIsIm0iLCJmbG9vciIsIlN0cmluZyIsInBhZFN0YXJ0IiwiVGFnIiwic3RhdHVzIiwiYyIsImNsYXNzTmFtZSIsImpvYkxpbmsiLCJEYXNoYm9hcmQiLCJkYXRhIiwic2V0RGF0YSIsInVzZVN0YXRlIiwiZXJyb3IiLCJzZXRFcnJvciIsImxvYWRpbmciLCJzZXRMb2FkaW5nIiwiYnIiLCJzZXRCciIsInRhcmdldCIsInNldFRhcmdldCIsImZUeXBlIiwic2V0RlR5cGUiLCJmU3RhdHVzIiwic2V0RlN0YXR1cyIsImFsbENpdGllcyIsInNldEFsbENpdGllcyIsImxvYWQiLCJ1c2VDYWxsYmFjayIsImdldERhc2hib2FyZCIsInRoZW4iLCJyZXMiLCJjYXRjaCIsImUiLCJtZXNzYWdlIiwiZmluYWxseSIsInVzZUVmZmVjdCIsImhpc3RvcnkiLCJ1c2VNZW1vIiwiam9iVHlwZSIsInR5cGUiLCJvbkNsaWNrIiwiY2hhcnRNYXgiLCJtYXgiLCJjaGFydCIsInBhcnRpYWwiLCJoZWFkbGluZSIsImdlbmVyYXRlZEF0IiwidmFsdWUiLCJvbkNoYW5nZSIsImNpdHlPcHRpb25zIiwiZGlzYWJsZWQiLCJhbGVydHMiLCJyb2xlIiwiam9iSWQiLCJsYWJlbCIsInN0YXJ0ZWRBdCIsImhyZWYiLCJrcGlzIiwiayIsInRvbmUiLCJ1bmRlZmluZWQiLCJub3RlIiwiYmFyIiwid2lkdGgiLCJwY3QiLCJjaXRpZXMiLCJjb2xTcGFuIiwiaXNBY3RpdmUiLCJwb3NpdGlvbnMiLCJpbnZhbGlkIiwidW5hdmFpbGFibGUiLCJyYWdQY3QiLCJzaXRlUGFnZXMiLCJ3aGl0ZVNwYWNlIiwibGFzdEltcG9ydGVkIiwicHJldmVudERlZmF1bHQiLCJmcmVzaG5lc3MiLCJmIiwidGV4dEFsaWduIiwibGFzdFJ1bkF0IiwibGFzdFN0YXR1cyIsImxhc3RTdWNjZXNzQXQiLCJtYXJnaW5Cb3R0b20iLCJ0aXRsZSIsImhlaWdodCIsImpvYlR5cGVzIiwidCIsImVudHJpZXMiLCJsIiwiY2l0eSIsImR1cmF0aW9uTXMiLCJzdW1tYXJ5IiwiaGlzdG9yeVRvdGFsIiwiUkVTT1VSQ0UiLCJydURhdGUiLCJkIiwicmV2ZXJzZSIsImRhdGVGcm9tTmFtZSIsIm1hdGNoIiwiUkVBU09OUyIsIm5vX25hbWUiLCJub19udW1iZXJzIiwibm9fY29tcG9zaXRpb24iLCJjb21wb3NpdGlvbl9jdXQiLCJtYWNyb3Nfb3Zlcl8xMDBnIiwia2NhbF9vdmVyXzkwMCIsImtjYWxfbWlzbWF0Y2giLCJGaWciLCJMaXN0IiwicmVuZGVyIiwieCIsIlJlc3VsdCIsInN0YXRzIiwiRnJhZ21lbnQiLCJpbXBvcnRlZCIsInNraXBwZWQiLCJzdXNwaWNpb3VzIiwicHJvZHVjdHMiLCJleGFjdCIsImZ1enp5IiwidW5tYXRjaGVkIiwiZmlsZU5hbWUiLCJkb2N1bWVudERhdGUiLCJzb3VyY2UiLCJza2lwcGVkUm93cyIsInBhZ2UiLCJyZWFzb24iLCJzdXNwaWNpb3VzUm93cyIsImZ1enp5UGFpcnMiLCJwIiwicHJvZHVjdCIsIml0ZW0iLCJ1bm1hdGNoZWROYW1lcyIsIm4iLCJOdXRyaXRpb25JbXBvcnQiLCJzZXRTdGF0dXMiLCJsb2FkRXJyb3IiLCJzZXRMb2FkRXJyb3IiLCJmaWxlIiwic2V0RmlsZSIsImRhdGUiLCJzZXREYXRlIiwiYnVzeSIsInNldEJ1c3kiLCJzZXRNZXNzYWdlIiwicmVzdWx0Iiwic2V0UmVzdWx0IiwiaW5wdXRLZXkiLCJzZXRJbnB1dEtleSIsInJlc291cmNlQWN0aW9uIiwicmVzb3VyY2VJZCIsImFjdGlvbk5hbWUiLCJvbkZpbGUiLCJmaWxlcyIsInRvZGF5IiwidG9JU09TdHJpbmciLCJ0b29CaWciLCJzaXplIiwibWF4Qnl0ZXMiLCJjYW5TdWJtaXQiLCJzdWJtaXQiLCJjdXJyZW50Iiwid2luZG93IiwiY29uZmlybSIsInRleHQiLCJxcyIsIlVSTFNlYXJjaFBhcmFtcyIsImZldGNoIiwibWV0aG9kIiwiaGVhZGVycyIsImJvZHkiLCJjcmVkZW50aWFscyIsImpzb24iLCJsYXN0IiwibGFzdEpvYiIsInNob3duU3RhdHMiLCJpbmNvbXBsZXRlIiwiaW1wb3J0ZWRBdCIsImdyaWRDb2x1bW4iLCJvdmVyZmxvd1dyYXAiLCJhY2NlcHQiLCJmaW5pc2hlZEF0IiwiaXNPbiIsIkVuYWJsZWRUb2dnbGUiLCJyZXNvdXJjZSIsImVuYWJsZWQiLCJzZXRFbmFibGVkIiwidG9nZ2xlIiwiZXZlbnQiLCJzdG9wUHJvcGFnYXRpb24iLCJuZXh0IiwicmVzcG9uc2UiLCJyZWNvcmRBY3Rpb24iLCJyZWNvcmRJZCIsInNhdmVkIiwiZXJyIiwiYWxpZ25JdGVtcyIsInBvc2l0aW9uIiwiY3Vyc29yIiwib3BhY2l0eSIsInRyYW5zaXRpb24iLCJmbGV4IiwidG9wIiwibGVmdCIsImJveFNoYWRvdyIsInBvaW50ZXJFdmVudHMiLCJ0b1RleHQiLCJzdHJpbmdpZnkiLCJwYXJzZUVycm9yIiwidHJpbSIsImN1cnJlbnRWYWx1ZSIsImZsYXQiLCJnZXQiLCJsYWJlbFN0eWxlIiwibGluZUhlaWdodCIsIkpzb25GaWVsZCIsIndoZXJlIiwiaW5pdGlhbCIsInNldFRleHQiLCJpc0VkaXQiLCJtYXJnaW4iLCJ3b3JkQnJlYWsiLCJsb2NhbEVycm9yIiwic2VydmVyRXJyb3IiLCJlcnJvcnMiLCJyb3dzIiwiaHRtbEZvciIsInNwZWxsQ2hlY2siLCJpc0Rpc2FibGVkIiwiYm94U2l6aW5nIiwiZm9udEZhbWlseSIsInJlc2l6ZSIsIkFkbWluSlMiLCJVc2VyQ29tcG9uZW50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
