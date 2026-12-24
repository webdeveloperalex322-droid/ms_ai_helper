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

  AdminJS.UserComponents = {};
  AdminJS.UserComponents.ImagePreview = ImagePreview;
  AdminJS.UserComponents.AttributesShow = AttributesShow;
  AdminJS.UserComponents.IngredientsShow = IngredientsShow;
  AdminJS.UserComponents.Dashboard = Dashboard;
  AdminJS.UserComponents.NutritionImport = NutritionImport;
  AdminJS.UserComponents.EnabledToggle = EnabledToggle;

})(React, AdminJS);
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiYnVuZGxlLmpzIiwic291cmNlcyI6WyIuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2ltYWdlLXByZXZpZXcudHN4IiwiLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9hdHRyaWJ1dGVzLXNob3cudHN4IiwiLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9pbmdyZWRpZW50cy1zaG93LnRzeCIsIi4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvZGFzaGJvYXJkLnRzeCIsIi4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvbnV0cml0aW9uLWltcG9ydC50c3giLCIuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2VuYWJsZWQtdG9nZ2xlLnRzeCIsImVudHJ5LmpzIl0sInNvdXJjZXNDb250ZW50IjpbImltcG9ydCBSZWFjdCBmcm9tICdyZWFjdCdcblxuY29uc3QgSW1hZ2VQcmV2aWV3ID0gKHsgcmVjb3JkLCBwcm9wZXJ0eSB9OiBhbnkpID0+IHtcbiAgY29uc3QgdXJsID0gcmVjb3JkPy5wYXJhbXM/Lltwcm9wZXJ0eS5wYXRoXVxuICBpZiAoIXVybCkgcmV0dXJuIDxzcGFuPuKAlDwvc3Bhbj5cbiAgcmV0dXJuIChcbiAgICA8aW1nXG4gICAgICBzcmM9e3VybH1cbiAgICAgIGFsdD1cInByb2R1Y3RcIlxuICAgICAgc3R5bGU9e3tcbiAgICAgICAgbWF4V2lkdGg6ICczMDBweCcsXG4gICAgICAgIG1heEhlaWdodDogJzMwMHB4JyxcbiAgICAgICAgb2JqZWN0Rml0OiAnY29udGFpbicsXG4gICAgICAgIGRpc3BsYXk6ICdibG9jaycsXG4gICAgICAgIGJvcmRlcjogJzFweCBzb2xpZCAjZTBlMGUwJyxcbiAgICAgICAgYm9yZGVyUmFkaXVzOiAnNHB4JyxcbiAgICAgICAgbWFyZ2luVG9wOiAnNHB4JyxcbiAgICAgIH19XG4gICAgLz5cbiAgKVxufVxuXG5leHBvcnQgZGVmYXVsdCBJbWFnZVByZXZpZXdcbiIsImltcG9ydCBSZWFjdCBmcm9tICdyZWFjdCdcblxuY29uc3QgQXR0cmlidXRlc1Nob3cgPSAoeyByZWNvcmQsIHByb3BlcnR5IH06IGFueSkgPT4ge1xuICBjb25zdCBwYXJhbXM6IFJlY29yZDxzdHJpbmcsIGFueT4gPSByZWNvcmQ/LnBhcmFtcyA/PyB7fVxuICBjb25zdCBwcmVmaXggPSBgJHtwcm9wZXJ0eS5wYXRofS5gXG5cbiAgLy8gcGFyYW1zIGFyZSBmbGF0OiBhdHRyaWJ1dGVzLjAuaWQsIGF0dHJpYnV0ZXMuMC5uYW1lLCBhdHRyaWJ1dGVzLjEubmFtZSwgZXRjLlxuICBjb25zdCBpbmRpY2VzID0gbmV3IFNldDxudW1iZXI+KClcbiAgT2JqZWN0LmtleXMocGFyYW1zKS5mb3JFYWNoKChrZXkpID0+IHtcbiAgICBpZiAoa2V5LnN0YXJ0c1dpdGgocHJlZml4KSkge1xuICAgICAgY29uc3QgaWR4ID0gcGFyc2VJbnQoa2V5LnNsaWNlKHByZWZpeC5sZW5ndGgpLnNwbGl0KCcuJylbMF0sIDEwKVxuICAgICAgaWYgKCFpc05hTihpZHgpKSBpbmRpY2VzLmFkZChpZHgpXG4gICAgfVxuICB9KVxuXG4gIGNvbnN0IGF0dHJzID0gQXJyYXkuZnJvbShpbmRpY2VzKVxuICAgIC5zb3J0KChhLCBiKSA9PiBhIC0gYilcbiAgICAubWFwKChpKSA9PiAoe1xuICAgICAgaWQ6IHBhcmFtc1tgJHtwcmVmaXh9JHtpfS5pZGBdIGFzIHN0cmluZyxcbiAgICAgIG5hbWU6IHBhcmFtc1tgJHtwcmVmaXh9JHtpfS5uYW1lYF0gYXMgc3RyaW5nLFxuICAgIH0pKVxuICAgIC5maWx0ZXIoKGEpID0+IGEubmFtZSlcblxuICBpZiAoYXR0cnMubGVuZ3RoID09PSAwKSB7XG4gICAgcmV0dXJuIDxzcGFuIHN0eWxlPXt7IGNvbG9yOiAnIzk5OScgfX0+4oCUPC9zcGFuPlxuICB9XG5cbiAgcmV0dXJuIChcbiAgICA8ZGl2IHN0eWxlPXt7IGRpc3BsYXk6ICdmbGV4JywgZmxleFdyYXA6ICd3cmFwJywgZ2FwOiAnNnB4JywgbWFyZ2luVG9wOiAnNHB4JyB9fT5cbiAgICAgIHthdHRycy5tYXAoKGF0dHIsIGkpID0+IChcbiAgICAgICAgPHNwYW5cbiAgICAgICAgICBrZXk9e2F0dHIuaWQgPz8gaX1cbiAgICAgICAgICBzdHlsZT17e1xuICAgICAgICAgICAgZGlzcGxheTogJ2lubGluZS1ibG9jaycsXG4gICAgICAgICAgICBwYWRkaW5nOiAnMnB4IDEwcHgnLFxuICAgICAgICAgICAgYmFja2dyb3VuZDogJyNmMGY0ZmYnLFxuICAgICAgICAgICAgYm9yZGVyOiAnMXB4IHNvbGlkICNjN2Q0ZjAnLFxuICAgICAgICAgICAgYm9yZGVyUmFkaXVzOiAnMTJweCcsXG4gICAgICAgICAgICBmb250U2l6ZTogJzEzcHgnLFxuICAgICAgICAgICAgY29sb3I6ICcjMmQ0YThhJyxcbiAgICAgICAgICB9fVxuICAgICAgICA+XG4gICAgICAgICAge2F0dHIubmFtZX1cbiAgICAgICAgPC9zcGFuPlxuICAgICAgKSl9XG4gICAgPC9kaXY+XG4gIClcbn1cblxuZXhwb3J0IGRlZmF1bHQgQXR0cmlidXRlc1Nob3dcbiIsImltcG9ydCBSZWFjdCBmcm9tICdyZWFjdCdcblxuY29uc3QgSW5ncmVkaWVudHNTaG93ID0gKHsgcmVjb3JkLCBwcm9wZXJ0eSB9OiBhbnkpID0+IHtcbiAgY29uc3QgcmF3ID0gcmVjb3JkPy5wYXJhbXM/Lltwcm9wZXJ0eS5wYXRoXVxuXG4gIGxldCBpdGVtczogc3RyaW5nW10gPSBbXVxuICB0cnkge1xuICAgIGNvbnN0IHBhcnNlZCA9IHR5cGVvZiByYXcgPT09ICdzdHJpbmcnID8gSlNPTi5wYXJzZShyYXcpIDogcmF3XG4gICAgaWYgKEFycmF5LmlzQXJyYXkocGFyc2VkKSkge1xuICAgICAgaXRlbXMgPSBwYXJzZWQuZmlsdGVyKCh2OiBhbnkpID0+IHR5cGVvZiB2ID09PSAnc3RyaW5nJylcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiA8c3BhbiBzdHlsZT17eyBjb2xvcjogJyM5OTknIH19PuKAlDwvc3Bhbj5cbiAgfVxuXG4gIGlmIChpdGVtcy5sZW5ndGggPT09IDApIHtcbiAgICByZXR1cm4gPHNwYW4gc3R5bGU9e3sgY29sb3I6ICcjOTk5JyB9fT7igJQ8L3NwYW4+XG4gIH1cblxuICByZXR1cm4gPHNwYW4+e2l0ZW1zLmpvaW4oJywgJyl9PC9zcGFuPlxufVxuXG5leHBvcnQgZGVmYXVsdCBJbmdyZWRpZW50c1Nob3dcbiIsImltcG9ydCBSZWFjdCwgeyB1c2VDYWxsYmFjaywgdXNlRWZmZWN0LCB1c2VNZW1vLCB1c2VTdGF0ZSB9IGZyb20gJ3JlYWN0J1xyXG5pbXBvcnQgeyBBcGlDbGllbnQgfSBmcm9tICdhZG1pbmpzJ1xyXG5cclxuLy8gSG9tZSBwYWdlIG9mIHRoZSBhZG1pbiBwYW5lbCAoc3BlYyAwMjMpLiBEYXRhIGNvbWVzIGZyb20gQWRtaW5EYXNoYm9hcmRTZXJ2aWNlXHJcbi8vIHRocm91Z2ggdGhlIEFkbWluSlMgZGFzaGJvYXJkIGhhbmRsZXI7IHNoYXBlcyBhcmUgaW4gZGFzaGJvYXJkL2Rhc2hib2FyZC50eXBlcy50cy5cclxuXHJcbmNvbnN0IGFwaSA9IG5ldyBBcGlDbGllbnQoKVxyXG5jb25zdCBST09UID0gJy9hZG1pbidcclxuXHJcbmNvbnN0IFNUQVRVUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcclxuICBzdWNjZXNzOiAn0KPRgdC/0LXRiNC90L4nLFxyXG4gIGZhaWxlZDogJ9Ce0YjQuNCx0LrQsCcsXHJcbiAgcGFydGlhbF9mYWlsZWQ6ICfQp9Cw0YHRgtC40YfQvdC+JyxcclxuICBydW5uaW5nOiAn0JLRi9C/0L7Qu9C90Y/QtdGC0YHRjycsXHJcbiAgc3RhbGU6ICfQndC10YIg0L7RgtCy0LXRgtCwJyxcclxufVxyXG5jb25zdCBUT05FOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge1xyXG4gIG9rOiAnIzBmOGE0ZicsIHdhcm46ICcjYTg2NDAwJywgYmFkOiAnI2MyMDAxMicsIGluZm86ICcjMzA0MGQ2JywgbXV0ZWQ6ICcjOWE5YmIzJyxcclxufVxyXG5jb25zdCBTVEFUVVNfVE9ORTogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcclxuICBzdWNjZXNzOiAnb2snLCBmYWlsZWQ6ICdiYWQnLCBwYXJ0aWFsX2ZhaWxlZDogJ3dhcm4nLCBydW5uaW5nOiAnaW5mbycsIHN0YWxlOiAnYmFkJyxcclxufVxyXG5cclxuY29uc3QgQ1NTID0gYFxyXG4uc21ke3BhZGRpbmc6MjhweCAzMnB4IDQ4cHg7bWF4LXdpZHRoOjE0MDBweDtmb250OjE1cHgvMS41IFJvYm90byxzeXN0ZW0tdWksc2Fucy1zZXJpZjtjb2xvcjojMWMxYzM4fVxyXG4uc21kICp7Ym94LXNpemluZzpib3JkZXItYm94O21pbi13aWR0aDowfVxyXG4uc21kLWhlYWR7ZGlzcGxheTpmbGV4O2ZsZXgtd3JhcDp3cmFwO2dhcDoxNnB4O2FsaWduLWl0ZW1zOmZsZXgtZW5kO2p1c3RpZnktY29udGVudDpzcGFjZS1iZXR3ZWVuO21hcmdpbi1ib3R0b206MjBweH1cclxuLnNtZC1oZWFkIGgye2ZvbnQtc2l6ZTozMHB4O2ZvbnQtd2VpZ2h0OjMwMDttYXJnaW46MDtsaW5lLWhlaWdodDoxLjE1fVxyXG4uc21kLWhlYWQgcHttYXJnaW46NnB4IDAgMDtjb2xvcjojNmM2YzhhO2ZvbnQtc2l6ZToxNHB4fVxyXG4uc21kLWN0bHtkaXNwbGF5OmZsZXg7Z2FwOjEwcHg7ZmxleC13cmFwOndyYXB9XHJcbi5zbWQgc2VsZWN0LC5zbWQgYnV0dG9ue2ZvbnQ6aW5oZXJpdDtmb250LXNpemU6MTRweDtoZWlnaHQ6NDBweDtib3JkZXI6MXB4IHNvbGlkICNlMWUxZWE7YmFja2dyb3VuZDojZmZmO2NvbG9yOiMxYzFjMzg7Ym9yZGVyLXJhZGl1czo0cHg7cGFkZGluZzowIDEycHh9XHJcbi5zbWQgYnV0dG9ue2JhY2tncm91bmQ6IzMwNDBkNjtjb2xvcjojZmZmO2JvcmRlci1jb2xvcjojMzA0MGQ2O2N1cnNvcjpwb2ludGVyfVxyXG4uc21kIGJ1dHRvbjpkaXNhYmxlZHtvcGFjaXR5Oi42O2N1cnNvcjpkZWZhdWx0fVxyXG4uc21kIHNlbGVjdDpmb2N1cy12aXNpYmxlLC5zbWQgYnV0dG9uOmZvY3VzLXZpc2libGV7b3V0bGluZToycHggc29saWQgIzMwNDBkNjtvdXRsaW5lLW9mZnNldDoycHh9XHJcbi5zbWQtYWxlcnR7YmFja2dyb3VuZDojZmRlOGVhO2JvcmRlcjoxcHggc29saWQgI2YzYjViYztwYWRkaW5nOjEycHggMTZweDtib3JkZXItcmFkaXVzOjRweDttYXJnaW4tYm90dG9tOjEycHg7Zm9udC1zaXplOjE0cHh9XHJcbi5zbWQtYWxlcnQgYntjb2xvcjojYzIwMDEyfVxyXG4uc21kLWtwaXN7ZGlzcGxheTpncmlkO2dyaWQtdGVtcGxhdGUtY29sdW1uczpyZXBlYXQoYXV0by1maWxsLG1pbm1heCgyMTBweCwxZnIpKTtnYXA6MTZweDttYXJnaW46MjBweCAwIDI0cHh9XHJcbi5zbWQtY2FyZHtiYWNrZ3JvdW5kOiNmZmY7Ym9yZGVyOjFweCBzb2xpZCAjZWVlZWVmO2JvcmRlci1yYWRpdXM6NHB4O2JveC1zaGFkb3c6MCAxcHggNnB4IHJnYmEoNTYsNTYsMTIwLC4wNil9XHJcbi5zbWQta3twYWRkaW5nOjE2cHggMThweH1cclxuLnNtZC1rIC5se2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGF9XHJcbi5zbWQtayAudntmb250LXNpemU6MzBweDtmb250LXdlaWdodDozMDA7bGluZS1oZWlnaHQ6MS4yO21hcmdpbjo0cHggMH1cclxuLnNtZC1rIC5ze2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGF9XHJcbi5zbWQtYmFye2hlaWdodDo2cHg7Ym9yZGVyLXJhZGl1czozcHg7YmFja2dyb3VuZDojZWVlZWVmO292ZXJmbG93OmhpZGRlbjttYXJnaW4tdG9wOjhweDtkaXNwbGF5OmZsZXh9XHJcbi5zbWQtcm93e2Rpc3BsYXk6Z3JpZDtncmlkLXRlbXBsYXRlLWNvbHVtbnM6bWlubWF4KDAsMS43ZnIpIG1pbm1heCgwLDFmcik7Z2FwOjE2cHg7bWFyZ2luLWJvdHRvbToyNHB4fVxyXG4uc21kLWNhcmQ+aDN7Zm9udC1zaXplOjE2cHg7Zm9udC13ZWlnaHQ6NTAwO21hcmdpbjowO3BhZGRpbmc6MTRweCAyMHB4O2JvcmRlci1ib3R0b206MXB4IHNvbGlkICNlZWVlZWY7ZGlzcGxheTpmbGV4O2p1c3RpZnktY29udGVudDpzcGFjZS1iZXR3ZWVuO2FsaWduLWl0ZW1zOmNlbnRlcjtnYXA6MTJweDtmbGV4LXdyYXA6d3JhcH1cclxuLnNtZC1jYXJkPmgzIHNtYWxse2ZvbnQtd2VpZ2h0OjQwMDtjb2xvcjojNmM2YzhhO2ZvbnQtc2l6ZToxM3B4fVxyXG4uc21kLXNjcm9sbHtvdmVyZmxvdy14OmF1dG99XHJcbi5zbWQgdGFibGV7d2lkdGg6MTAwJTtib3JkZXItY29sbGFwc2U6Y29sbGFwc2U7Zm9udC1zaXplOjE0cHh9XHJcbi5zbWQgdGh7dGV4dC1hbGlnbjpsZWZ0O2ZvbnQtd2VpZ2h0OjUwMDtjb2xvcjojNmM2YzhhO2ZvbnQtc2l6ZToxM3B4O3BhZGRpbmc6MTBweCAxMnB4O2JvcmRlci1ib3R0b206MXB4IHNvbGlkICNlZWVlZWY7d2hpdGUtc3BhY2U6bm93cmFwfVxyXG4uc21kIHRke3BhZGRpbmc6MTBweCAxMnB4O2JvcmRlci1ib3R0b206MXB4IHNvbGlkICNlZWVlZWY7dmVydGljYWwtYWxpZ246dG9wfVxyXG4uc21kIHRyOmxhc3QtY2hpbGQgdGR7Ym9yZGVyLWJvdHRvbTowfVxyXG4uc21kIC5ue3RleHQtYWxpZ246cmlnaHQ7Zm9udC12YXJpYW50LW51bWVyaWM6dGFidWxhci1udW1zfVxyXG4uc21kLXRhZ3tkaXNwbGF5OmlubGluZS1ibG9jaztmb250LXNpemU6MTJweDtmb250LXdlaWdodDo1MDA7cGFkZGluZzoycHggOHB4O2JvcmRlci1yYWRpdXM6MTBweDt3aGl0ZS1zcGFjZTpub3dyYXB9XHJcbi5zbWQtZnJlc2h7bWFyZ2luOjA7cGFkZGluZzowO2xpc3Qtc3R5bGU6bm9uZX1cclxuLnNtZC1mcmVzaCBsaXtkaXNwbGF5OmdyaWQ7Z3JpZC10ZW1wbGF0ZS1jb2x1bW5zOm1pbm1heCgwLDFmcikgYXV0bztnYXA6MnB4IDEycHg7cGFkZGluZzoxMXB4IDIwcHg7Ym9yZGVyLWJvdHRvbToxcHggc29saWQgI2VlZWVlZn1cclxuLnNtZC1mcmVzaCBsaTpsYXN0LWNoaWxke2JvcmRlci1ib3R0b206MH1cclxuLnNtZC1tdXRle2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGF9XHJcbi5zbWQtZG90e2Rpc3BsYXk6aW5saW5lLWJsb2NrO3dpZHRoOjhweDtoZWlnaHQ6OHB4O2JvcmRlci1yYWRpdXM6NTAlO21hcmdpbi1yaWdodDo2cHg7dmVydGljYWwtYWxpZ246MXB4fVxyXG4uc21kLWNoYXJ0e2Rpc3BsYXk6ZmxleDthbGlnbi1pdGVtczpmbGV4LWVuZDtnYXA6NnB4O2hlaWdodDoxMjBweDtwYWRkaW5nOjE2cHggMjBweCA0cHh9XHJcbi5zbWQtY2hhcnQ+ZGl2e2ZsZXg6MTtkaXNwbGF5OmZsZXg7ZmxleC1kaXJlY3Rpb246Y29sdW1uLXJldmVyc2U7Z2FwOjJweDtoZWlnaHQ6MTAwJX1cclxuLnNtZC1jaGFydCBzcGFue2Rpc3BsYXk6YmxvY2s7Ym9yZGVyLXJhZGl1czoycHggMnB4IDAgMH1cclxuLnNtZC1kYXlze2Rpc3BsYXk6ZmxleDtnYXA6NnB4O3BhZGRpbmc6MCAyMHB4IDEycHg7Zm9udC1zaXplOjExcHg7Y29sb3I6IzZjNmM4YX1cclxuLnNtZC1kYXlzIHNwYW57ZmxleDoxO3RleHQtYWxpZ246Y2VudGVyfVxyXG4uc21kLWxlZ3tkaXNwbGF5OmZsZXg7Z2FwOjE0cHg7Zm9udC1zaXplOjEzcHg7Y29sb3I6IzZjNmM4YTtmb250LXdlaWdodDo0MDB9XHJcbi5zbWQtZmlsdGVyc3tkaXNwbGF5OmZsZXg7Z2FwOjhweDtmbGV4LXdyYXA6d3JhcH1cclxuLnNtZC1maWx0ZXJzIHNlbGVjdHtoZWlnaHQ6MzRweDtmb250LXNpemU6MTNweH1cclxuLnNtZC1lcnJ7Y29sb3I6I2MyMDAxMjtmb250LXNpemU6MTNweDttYXJnaW4tdG9wOjRweDtvdmVyZmxvdy13cmFwOmFueXdoZXJlfVxyXG4uc21kLWZvb3R7cGFkZGluZzoxMnB4IDIwcHg7Ym9yZGVyLXRvcDoxcHggc29saWQgI2VlZWVlZjtkaXNwbGF5OmZsZXg7anVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47ZmxleC13cmFwOndyYXA7Z2FwOjhweDtmb250LXNpemU6MTNweDtjb2xvcjojNmM2YzhhfVxyXG4uc21kIGF7Y29sb3I6IzMwNDBkNn1cclxuQG1lZGlhKG1heC13aWR0aDoxMDAwcHgpey5zbWQtcm93e2dyaWQtdGVtcGxhdGUtY29sdW1uczptaW5tYXgoMCwxZnIpfX1cclxuQG1lZGlhKG1heC13aWR0aDo3MDBweCl7LnNtZHtwYWRkaW5nOjIwcHggMTZweCA0MHB4fX1cclxuYFxyXG5cclxuY29uc3QgZHQgPSAoaXNvOiBzdHJpbmcgfCBudWxsKSA9PlxyXG4gIGlzb1xyXG4gICAgPyBuZXcgRGF0ZShpc28pLnRvTG9jYWxlU3RyaW5nKCdydS1SVScsIHtcclxuICAgICAgICBkYXk6ICcyLWRpZ2l0JywgbW9udGg6ICcyLWRpZ2l0JywgeWVhcjogJ251bWVyaWMnLCBob3VyOiAnMi1kaWdpdCcsIG1pbnV0ZTogJzItZGlnaXQnLFxyXG4gICAgICB9KVxyXG4gICAgOiAn4oCUJ1xyXG5cclxuY29uc3QgZHRTaG9ydCA9IChpc286IHN0cmluZyB8IG51bGwpID0+XHJcbiAgaXNvXHJcbiAgICA/IG5ldyBEYXRlKGlzbykudG9Mb2NhbGVTdHJpbmcoJ3J1LVJVJywge1xyXG4gICAgICAgIGRheTogJzItZGlnaXQnLCBtb250aDogJzItZGlnaXQnLCB5ZWFyOiAnMi1kaWdpdCcsIGhvdXI6ICcyLWRpZ2l0JywgbWludXRlOiAnMi1kaWdpdCcsXHJcbiAgICAgIH0pXHJcbiAgICA6ICfigJQnXHJcblxyXG5jb25zdCBDSVRZX1JPV1MgPSAxMFxyXG5cclxuZnVuY3Rpb24gYWdvKGlzbzogc3RyaW5nIHwgbnVsbCk6IHN0cmluZyB7XHJcbiAgaWYgKCFpc28pIHJldHVybiAn0L3QtSDQt9Cw0L/Rg9GB0LrQsNC70L7RgdGMJ1xyXG4gIGNvbnN0IG1pbiA9IE1hdGgucm91bmQoKERhdGUubm93KCkgLSBuZXcgRGF0ZShpc28pLmdldFRpbWUoKSkgLyA2MDAwMClcclxuICBpZiAobWluIDwgMSkgcmV0dXJuICfRgtC+0LvRjNC60L4g0YfRgtC+J1xyXG4gIGlmIChtaW4gPCA2MCkgcmV0dXJuIGAke21pbn0g0LzQuNC9INC90LDQt9Cw0LRgXHJcbiAgY29uc3QgaCA9IE1hdGgucm91bmQobWluIC8gNjApXHJcbiAgaWYgKGggPCA0OCkgcmV0dXJuIGAke2h9INGHINC90LDQt9Cw0LRgXHJcbiAgcmV0dXJuIGAke01hdGgucm91bmQoaCAvIDI0KX0g0LTQvSDQvdCw0LfQsNC0YFxyXG59XHJcblxyXG5mdW5jdGlvbiBkdXJhdGlvbihtczogbnVtYmVyIHwgbnVsbCk6IHN0cmluZyB7XHJcbiAgaWYgKG1zID09PSBudWxsKSByZXR1cm4gJ+KAlCdcclxuICBjb25zdCBzID0gTWF0aC5yb3VuZChtcyAvIDEwMDApXHJcbiAgaWYgKHMgPCA2MCkgcmV0dXJuIGAke3N9INGBYFxyXG4gIGNvbnN0IG0gPSBNYXRoLmZsb29yKHMgLyA2MClcclxuICBpZiAobSA8IDYwKSByZXR1cm4gYCR7bX0g0LzQuNC9ICR7U3RyaW5nKHMgJSA2MCkucGFkU3RhcnQoMiwgJzAnKX0g0YFgXHJcbiAgcmV0dXJuIGAke01hdGguZmxvb3IobSAvIDYwKX0g0YcgJHtTdHJpbmcobSAlIDYwKS5wYWRTdGFydCgyLCAnMCcpfSDQvNC40L1gXHJcbn1cclxuXHJcbmNvbnN0IFRhZyA9ICh7IHN0YXR1cyB9OiB7IHN0YXR1czogc3RyaW5nIH0pID0+IHtcclxuICBjb25zdCBjID0gVE9ORVtTVEFUVVNfVE9ORVtzdGF0dXNdID8/ICdtdXRlZCddXHJcbiAgcmV0dXJuIChcclxuICAgIDxzcGFuIGNsYXNzTmFtZT1cInNtZC10YWdcIiBzdHlsZT17eyBjb2xvcjogYywgYmFja2dyb3VuZDogYCR7Y30xYWAgfX0+XHJcbiAgICAgIHtTVEFUVVNbc3RhdHVzXSA/PyBzdGF0dXN9XHJcbiAgICA8L3NwYW4+XHJcbiAgKVxyXG59XHJcblxyXG5jb25zdCBqb2JMaW5rID0gKGlkOiBzdHJpbmcpID0+IGAke1JPT1R9L3Jlc291cmNlcy9pbXBvcnRfam9icy9yZWNvcmRzLyR7aWR9L3Nob3dgXHJcblxyXG5jb25zdCBEYXNoYm9hcmQgPSAoKSA9PiB7XHJcbiAgY29uc3QgW2RhdGEsIHNldERhdGFdID0gdXNlU3RhdGU8YW55PihudWxsKVxyXG4gIGNvbnN0IFtlcnJvciwgc2V0RXJyb3JdID0gdXNlU3RhdGU8c3RyaW5nIHwgbnVsbD4obnVsbClcclxuICBjb25zdCBbbG9hZGluZywgc2V0TG9hZGluZ10gPSB1c2VTdGF0ZShmYWxzZSlcclxuICBjb25zdCBbYnIsIHNldEJyXSA9IHVzZVN0YXRlKCcnKVxyXG4gIGNvbnN0IFt0YXJnZXQsIHNldFRhcmdldF0gPSB1c2VTdGF0ZSgnJylcclxuICBjb25zdCBbZlR5cGUsIHNldEZUeXBlXSA9IHVzZVN0YXRlKCcnKVxyXG4gIGNvbnN0IFtmU3RhdHVzLCBzZXRGU3RhdHVzXSA9IHVzZVN0YXRlKCcnKVxyXG4gIGNvbnN0IFthbGxDaXRpZXMsIHNldEFsbENpdGllc10gPSB1c2VTdGF0ZShmYWxzZSlcclxuXHJcbiAgY29uc3QgbG9hZCA9IHVzZUNhbGxiYWNrKCgpID0+IHtcclxuICAgIHNldExvYWRpbmcodHJ1ZSlcclxuICAgIHNldEVycm9yKG51bGwpXHJcbiAgICBhcGlcclxuICAgICAgLmdldERhc2hib2FyZCh7IHBhcmFtczogeyAuLi4oYnIgPyB7IGJyIH0gOiB7fSksIC4uLih0YXJnZXQgPyB7IHRhcmdldCB9IDoge30pIH0gfSlcclxuICAgICAgLnRoZW4oKHJlczogYW55KSA9PiBzZXREYXRhKHJlcy5kYXRhKSlcclxuICAgICAgLmNhdGNoKChlOiBhbnkpID0+IHNldEVycm9yKGU/Lm1lc3NhZ2UgPz8gJ9Cd0LUg0YPQtNCw0LvQvtGB0Ywg0LfQsNCz0YDRg9C30LjRgtGMINC00LDQvdC90YvQtScpKVxyXG4gICAgICAuZmluYWxseSgoKSA9PiBzZXRMb2FkaW5nKGZhbHNlKSlcclxuICB9LCBbYnIsIHRhcmdldF0pXHJcblxyXG4gIHVzZUVmZmVjdChsb2FkLCBbbG9hZF0pXHJcblxyXG4gIGNvbnN0IGhpc3RvcnkgPSB1c2VNZW1vKFxyXG4gICAgKCkgPT5cclxuICAgICAgKGRhdGE/Lmhpc3RvcnkgPz8gW10pLmZpbHRlcihcclxuICAgICAgICAoaDogYW55KSA9PlxyXG4gICAgICAgICAgKCFmVHlwZSB8fCBoLmpvYlR5cGUgPT09IGZUeXBlKSAmJlxyXG4gICAgICAgICAgKCFmU3RhdHVzIHx8IChmU3RhdHVzID09PSAnc3RhbGUnID8gaC5zdGFsZSA6IGguc3RhdHVzID09PSBmU3RhdHVzICYmICFoLnN0YWxlKSksXHJcbiAgICAgICksXHJcbiAgICBbZGF0YSwgZlR5cGUsIGZTdGF0dXNdLFxyXG4gIClcclxuXHJcbiAgaWYgKCFkYXRhKSB7XHJcbiAgICByZXR1cm4gKFxyXG4gICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZFwiPlxyXG4gICAgICAgIDxzdHlsZT57Q1NTfTwvc3R5bGU+XHJcbiAgICAgICAgPHAgY2xhc3NOYW1lPVwic21kLW11dGVcIj57ZXJyb3IgPyBg0J7RiNC40LHQutCwOiAke2Vycm9yfWAgOiAn0JfQsNCz0YDRg9C20LDRjiDQtNCw0L3QvdGL0LXigKYnfTwvcD5cclxuICAgICAgICB7ZXJyb3IgJiYgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgb25DbGljaz17bG9hZH0+0J/QvtCy0YLQvtGA0LjRgtGMPC9idXR0b24+fVxyXG4gICAgICA8L2Rpdj5cclxuICAgIClcclxuICB9XHJcblxyXG4gIGNvbnN0IGNoYXJ0TWF4ID0gTWF0aC5tYXgoMSwgLi4uZGF0YS5jaGFydC5tYXAoKGM6IGFueSkgPT4gYy5zdWNjZXNzICsgYy5wYXJ0aWFsICsgYy5mYWlsZWQgKyBjLnJ1bm5pbmcpKVxyXG5cclxuICByZXR1cm4gKFxyXG4gICAgPGRpdiBjbGFzc05hbWU9XCJzbWRcIj5cclxuICAgICAgPHN0eWxlPntDU1N9PC9zdHlsZT5cclxuXHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWhlYWRcIj5cclxuICAgICAgICA8ZGl2PlxyXG4gICAgICAgICAgPGgyPntkYXRhLmhlYWRsaW5lfTwvaDI+XHJcbiAgICAgICAgICA8cD7QodC+0YHRgtC+0Y/QvdC40LUg0L3QsCB7ZHQoZGF0YS5nZW5lcmF0ZWRBdCl9e2Vycm9yID8gYCDCtyDQvdC1INGD0LTQsNC70L7RgdGMINC+0LHQvdC+0LLQuNGC0Yw6ICR7ZXJyb3J9YCA6ICcnfTwvcD5cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jdGxcIj5cclxuICAgICAgICAgIDxzZWxlY3QgaWQ9XCJzbWQtY2l0eVwiIGFyaWEtbGFiZWw9XCLQk9C+0YDQvtC0XCIgdmFsdWU9e2JyfSBvbkNoYW5nZT17KGUpID0+IHNldEJyKGUudGFyZ2V0LnZhbHVlKX0+XHJcbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJcIj7QktGB0LUg0LPQvtGA0L7QtNCwICh7ZGF0YS5jaXR5T3B0aW9ucy5sZW5ndGh9KTwvb3B0aW9uPlxyXG4gICAgICAgICAgICB7ZGF0YS5jaXR5T3B0aW9ucy5tYXAoKGM6IGFueSkgPT4gKFxyXG4gICAgICAgICAgICAgIDxvcHRpb24ga2V5PXtjLmJyfSB2YWx1ZT17Yy5icn0+e2MubmFtZX08L29wdGlvbj5cclxuICAgICAgICAgICAgKSl9XHJcbiAgICAgICAgICA8L3NlbGVjdD5cclxuICAgICAgICAgIDxzZWxlY3QgaWQ9XCJzbWQtdGFyZ2V0XCIgYXJpYS1sYWJlbD1cItCf0LvQvtGJ0LDQtNC60LBcIiB2YWx1ZT17dGFyZ2V0fSBvbkNoYW5nZT17KGUpID0+IHNldFRhcmdldChlLnRhcmdldC52YWx1ZSl9PlxyXG4gICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwiXCI+V0VCICsgQVBQPC9vcHRpb24+XHJcbiAgICAgICAgICAgIDxvcHRpb24gdmFsdWU9XCJXRUJcIj5XRUI8L29wdGlvbj5cclxuICAgICAgICAgICAgPG9wdGlvbiB2YWx1ZT1cIkFQUFwiPkFQUDwvb3B0aW9uPlxyXG4gICAgICAgICAgPC9zZWxlY3Q+XHJcbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBvbkNsaWNrPXtsb2FkfSBkaXNhYmxlZD17bG9hZGluZ30+e2xvYWRpbmcgPyAn0J7QsdC90L7QstC70Y/RjuKApicgOiAn0J7QsdC90L7QstC40YLRjCd9PC9idXR0b24+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgIDwvZGl2PlxyXG5cclxuICAgICAge2RhdGEuYWxlcnRzLm1hcCgoYTogYW55KSA9PiAoXHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtYWxlcnRcIiByb2xlPVwic3RhdHVzXCIga2V5PXthLmpvYklkfT5cclxuICAgICAgICAgIDxiPnthLmxhYmVsfToge2Euc3RhdHVzID09PSAnc3RhbGUnID8gJ9C30LDQv9GD0YHQuiDQt9Cw0LLQuNGBJyA6IGEuc3RhdHVzID09PSAnZmFpbGVkJyA/ICfQv9C+0YHQu9C10LTQvdC40Lkg0LfQsNC/0YPRgdC6INGBINC+0YjQuNCx0LrQvtC5JyA6ICfQv9C+0YHQu9C10LTQvdC40Lkg0LfQsNC/0YPRgdC6INC30LDQstC10YDRiNC40LvRgdGPINGH0LDRgdGC0LjRh9C90L4nfTwvYj5cclxuICAgICAgICAgIHsnICd9e2R0KGEuc3RhcnRlZEF0KX17YS5lcnJvciA/IGAg4oCUICR7YS5lcnJvcn1gIDogJyd9LiA8YSBocmVmPXtqb2JMaW5rKGEuam9iSWQpfT7Qn9C+0LTRgNC+0LHQvdC10LU8L2E+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICkpfVxyXG5cclxuICAgICAgPHNlY3Rpb24gY2xhc3NOYW1lPVwic21kLWtwaXNcIj5cclxuICAgICAgICB7ZGF0YS5rcGlzLm1hcCgoazogYW55KSA9PiAoXHJcbiAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jYXJkIHNtZC1rXCIga2V5PXtrLmtleX0+XHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwibFwiPntrLmxhYmVsfTwvZGl2PlxyXG4gICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInZcIiBzdHlsZT17ay50b25lICYmIGsudG9uZSAhPT0gJ211dGVkJyA/IHsgY29sb3I6IFRPTkVbay50b25lXSB9IDogdW5kZWZpbmVkfT57ay52YWx1ZX08L2Rpdj5cclxuICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzXCI+e2subm90ZX08L2Rpdj5cclxuICAgICAgICAgICAge2suYmFyICYmIChcclxuICAgICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1iYXJcIj5cclxuICAgICAgICAgICAgICAgIHtrLmJhci5tYXAoKGI6IGFueSwgaTogbnVtYmVyKSA9PiAoXHJcbiAgICAgICAgICAgICAgICAgIDxzcGFuIGtleT17aX0gc3R5bGU9e3sgd2lkdGg6IGAke2IucGN0fSVgLCBiYWNrZ3JvdW5kOiBUT05FW2IudG9uZV0gfX0gLz5cclxuICAgICAgICAgICAgICAgICkpfVxyXG4gICAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgICApfVxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgKSl9XHJcbiAgICAgIDwvc2VjdGlvbj5cclxuXHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLXJvd1wiPlxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWNhcmRcIj5cclxuICAgICAgICAgIDxoMz7QlNCw0L3QvdGL0LUg0L/QviDQs9C+0YDQvtC00LDQvCA8c21hbGw+0L/QvtC30LjRhtC40Lgge3RhcmdldCB8fCAnV0VCICsgQVBQJ308L3NtYWxsPjwvaDM+XHJcbiAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1zY3JvbGxcIj5cclxuICAgICAgICAgICAgPHRhYmxlPlxyXG4gICAgICAgICAgICAgIDx0aGVhZD5cclxuICAgICAgICAgICAgICAgIDx0cj5cclxuICAgICAgICAgICAgICAgICAgPHRoPtCT0L7RgNC+0LQ8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+0J/QvtC30LjRhtC40Lk8L3RoPjx0aCBjbGFzc05hbWU9XCJuXCI+0J3QtdCy0LDQu9C40LTQvdGL0YU8L3RoPlxyXG4gICAgICAgICAgICAgICAgICA8dGggY2xhc3NOYW1lPVwiblwiPtCd0LXRgiDQsiDQvdCw0LvQuNGH0LjQuDwvdGg+PHRoIGNsYXNzTmFtZT1cIm5cIj5SQUcsICU8L3RoPlxyXG4gICAgICAgICAgICAgICAgICA8dGggY2xhc3NOYW1lPVwiblwiPtCh0YLRgNCw0L3QuNGGINGB0LDQudGC0LA8L3RoPjx0aD7Ql9Cw0LPRgNGD0LbQtdC90L48L3RoPlxyXG4gICAgICAgICAgICAgICAgPC90cj5cclxuICAgICAgICAgICAgICA8L3RoZWFkPlxyXG4gICAgICAgICAgICAgIDx0Ym9keT5cclxuICAgICAgICAgICAgICAgIHtkYXRhLmNpdGllcy5sZW5ndGggPT09IDAgJiYgKFxyXG4gICAgICAgICAgICAgICAgICA8dHI+PHRkIGNvbFNwYW49ezd9IGNsYXNzTmFtZT1cInNtZC1tdXRlXCI+0JPQvtGA0L7QtNC+0LIg0L3QtdGCIOKAlCDQt9Cw0L/Rg9GB0YLQuNGC0LUg0LjQvNC/0L7RgNGCINCz0L7RgNC+0LTQvtCyPC90ZD48L3RyPlxyXG4gICAgICAgICAgICAgICAgKX1cclxuICAgICAgICAgICAgICAgIHsoYWxsQ2l0aWVzID8gZGF0YS5jaXRpZXMgOiBkYXRhLmNpdGllcy5zbGljZSgwLCBDSVRZX1JPV1MpKS5tYXAoKGM6IGFueSkgPT4gKFxyXG4gICAgICAgICAgICAgICAgICA8dHIga2V5PXtjLmJyfT5cclxuICAgICAgICAgICAgICAgICAgICA8dGQ+e2MubmFtZX17IWMuaXNBY3RpdmUgJiYgPHNwYW4gY2xhc3NOYW1lPVwic21kLW11dGVcIj4gKNC+0YLQutC70Y7Rh9GR0L0pPC9zcGFuPn08L3RkPlxyXG4gICAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCI+e2MucG9zaXRpb25zLnRvTG9jYWxlU3RyaW5nKCdydS1SVScpfTwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgICAgPHRkIGNsYXNzTmFtZT1cIm5cIiBzdHlsZT17Yy5pbnZhbGlkID8geyBjb2xvcjogVE9ORS5iYWQgfSA6IHVuZGVmaW5lZH0+e2MuaW52YWxpZH08L3RkPlxyXG4gICAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCI+e2MudW5hdmFpbGFibGV9PC90ZD5cclxuICAgICAgICAgICAgICAgICAgICA8dGQgY2xhc3NOYW1lPVwiblwiIHN0eWxlPXt7IGNvbG9yOiBjLnJhZ1BjdCA9PT0gbnVsbCA/IHVuZGVmaW5lZCA6IFRPTkVbYy5yYWdQY3QgPj0gMTAwID8gJ29rJyA6IGMucmFnUGN0ID49IDkwID8gJ3dhcm4nIDogJ2JhZCddIH19PlxyXG4gICAgICAgICAgICAgICAgICAgICAge2MucmFnUGN0ID09PSBudWxsID8gJ+KAlCcgOiBjLnJhZ1BjdC50b0xvY2FsZVN0cmluZygncnUtUlUnKX1cclxuICAgICAgICAgICAgICAgICAgICA8L3RkPlxyXG4gICAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCIgc3R5bGU9e2Muc2l0ZVBhZ2VzID8gdW5kZWZpbmVkIDogeyBjb2xvcjogVE9ORS53YXJuIH19PntjLnNpdGVQYWdlcyB8fCAn0L3QtdGCJ308L3RkPlxyXG4gICAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiIHN0eWxlPXt7IHdoaXRlU3BhY2U6ICdub3dyYXAnIH19PntkdFNob3J0KGMubGFzdEltcG9ydGVkKX08L3RkPlxyXG4gICAgICAgICAgICAgICAgICA8L3RyPlxyXG4gICAgICAgICAgICAgICAgKSl9XHJcbiAgICAgICAgICAgICAgPC90Ym9keT5cclxuICAgICAgICAgICAgPC90YWJsZT5cclxuICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAge2RhdGEuY2l0aWVzLmxlbmd0aCA+IENJVFlfUk9XUyAmJiAoXHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWZvb3RcIj5cclxuICAgICAgICAgICAgICA8c3Bhbj57YWxsQ2l0aWVzID8gYNCS0YHQtSAke2RhdGEuY2l0aWVzLmxlbmd0aH1gIDogYNCf0LXRgNCy0YvQtSAke0NJVFlfUk9XU30g0LjQtyAke2RhdGEuY2l0aWVzLmxlbmd0aH1gfSwg0L/RgNC+0LHQu9C10LzQvdGL0LUg0YHQstC10YDRhdGDPC9zcGFuPlxyXG4gICAgICAgICAgICAgIDxhIGhyZWY9XCIjXCIgb25DbGljaz17KGUpID0+IHsgZS5wcmV2ZW50RGVmYXVsdCgpOyBzZXRBbGxDaXRpZXMoIWFsbENpdGllcykgfX0+XHJcbiAgICAgICAgICAgICAgICB7YWxsQ2l0aWVzID8gJ9Ch0LLQtdGA0L3Rg9GC0YwnIDogJ9Cf0L7QutCw0LfQsNGC0Ywg0LLRgdC1J31cclxuICAgICAgICAgICAgICA8L2E+XHJcbiAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgKX1cclxuICAgICAgICA8L2Rpdj5cclxuXHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtY2FyZFwiPlxyXG4gICAgICAgICAgPGgzPtCh0LLQtdC20LXRgdGC0Ywg0LTQsNC90L3Ri9GFIDxzbWFsbD7Qv9C+0YHQu9C10LTQvdC40Lkg0LfQsNC/0YPRgdC6PC9zbWFsbD48L2gzPlxyXG4gICAgICAgICAgPHVsIGNsYXNzTmFtZT1cInNtZC1mcmVzaFwiPlxyXG4gICAgICAgICAgICB7ZGF0YS5mcmVzaG5lc3MubWFwKChmOiBhbnkpID0+IChcclxuICAgICAgICAgICAgICA8bGkga2V5PXtmLmpvYlR5cGV9PlxyXG4gICAgICAgICAgICAgICAgPHNwYW4+PHNwYW4gY2xhc3NOYW1lPVwic21kLWRvdFwiIHN0eWxlPXt7IGJhY2tncm91bmQ6IFRPTkVbZi50b25lXSB9fSAvPntmLmxhYmVsfTwvc3Bhbj5cclxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzTmFtZT1cInNtZC1tdXRlXCIgc3R5bGU9e3sgdGV4dEFsaWduOiAncmlnaHQnIH19PnthZ28oZi5sYXN0UnVuQXQpfTwvc3Bhbj5cclxuICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzTmFtZT1cInNtZC1tdXRlXCI+XHJcbiAgICAgICAgICAgICAgICAgIHtmLmxhc3RTdGF0dXMgPyBTVEFUVVNbZi5sYXN0U3RhdHVzXSA/PyBmLmxhc3RTdGF0dXMgOiAn0LfQsNC/0LjRgdC10Lkg0L3QtdGCJ31cclxuICAgICAgICAgICAgICAgICAge2YubGFzdFN1Y2Nlc3NBdCAmJiBmLmxhc3RTdGF0dXMgIT09ICdzdWNjZXNzJyA/IGAgwrcg0YPRgdC/0LXRiNC90L4gJHthZ28oZi5sYXN0U3VjY2Vzc0F0KX1gIDogJyd9XHJcbiAgICAgICAgICAgICAgICA8L3NwYW4+XHJcbiAgICAgICAgICAgICAgPC9saT5cclxuICAgICAgICAgICAgKSl9XHJcbiAgICAgICAgICA8L3VsPlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICA8L2Rpdj5cclxuXHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWNhcmRcIiBzdHlsZT17eyBtYXJnaW5Cb3R0b206IDI0IH19PlxyXG4gICAgICAgIDxoMz5cclxuICAgICAgICAgINCX0LDQv9GD0YHQutC4INC30LAgMTQg0LTQvdC10LlcclxuICAgICAgICAgIDxzcGFuIGNsYXNzTmFtZT1cInNtZC1sZWdcIj5cclxuICAgICAgICAgICAgPHNwYW4+PHNwYW4gY2xhc3NOYW1lPVwic21kLWRvdFwiIHN0eWxlPXt7IGJhY2tncm91bmQ6IFRPTkUub2sgfX0gLz7Rg9GB0L/QtdGI0L3Qvjwvc3Bhbj5cclxuICAgICAgICAgICAgPHNwYW4+PHNwYW4gY2xhc3NOYW1lPVwic21kLWRvdFwiIHN0eWxlPXt7IGJhY2tncm91bmQ6IFRPTkUud2FybiB9fSAvPtGH0LDRgdGC0LjRh9C90L48L3NwYW4+XHJcbiAgICAgICAgICAgIDxzcGFuPjxzcGFuIGNsYXNzTmFtZT1cInNtZC1kb3RcIiBzdHlsZT17eyBiYWNrZ3JvdW5kOiBUT05FLmJhZCB9fSAvPtC+0YjQuNCx0LrQsDwvc3Bhbj5cclxuICAgICAgICAgICAgPHNwYW4+PHNwYW4gY2xhc3NOYW1lPVwic21kLWRvdFwiIHN0eWxlPXt7IGJhY2tncm91bmQ6IFRPTkUuaW5mbyB9fSAvPtCy0YvQv9C+0LvQvdGP0LXRgtGB0Y88L3NwYW4+XHJcbiAgICAgICAgICA8L3NwYW4+XHJcbiAgICAgICAgPC9oMz5cclxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1jaGFydFwiPlxyXG4gICAgICAgICAge2RhdGEuY2hhcnQubWFwKChjOiBhbnkpID0+IChcclxuICAgICAgICAgICAgPGRpdiBrZXk9e2MuZGF5fSB0aXRsZT17YCR7Yy5kYXl9OiAke2Muc3VjY2Vzc30g0YPRgdC/0LXRiNC90L4sICR7Yy5wYXJ0aWFsfSDRh9Cw0YHRgtC40YfQvdC+LCAke2MuZmFpbGVkfSDQvtGI0LjQsdC+0LpgfT5cclxuICAgICAgICAgICAgICB7W1tjLnN1Y2Nlc3MsIFRPTkUub2tdLCBbYy5wYXJ0aWFsLCBUT05FLndhcm5dLCBbYy5mYWlsZWQsIFRPTkUuYmFkXSwgW2MucnVubmluZywgVE9ORS5pbmZvXV0ubWFwKFxyXG4gICAgICAgICAgICAgICAgKFt2LCBjb2xvcl06IGFueSwgaTogbnVtYmVyKSA9PlxyXG4gICAgICAgICAgICAgICAgICB2ID8gPHNwYW4ga2V5PXtpfSBzdHlsZT17eyBoZWlnaHQ6IGAkeyh2IC8gY2hhcnRNYXgpICogMTAwfSVgLCBiYWNrZ3JvdW5kOiBjb2xvciB9fSAvPiA6IG51bGwsXHJcbiAgICAgICAgICAgICAgKX1cclxuICAgICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICApKX1cclxuICAgICAgICA8L2Rpdj5cclxuICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtZC1kYXlzXCI+e2RhdGEuY2hhcnQubWFwKChjOiBhbnkpID0+IDxzcGFuIGtleT17Yy5kYXl9PntjLmxhYmVsfTwvc3Bhbj4pfTwvZGl2PlxyXG4gICAgICA8L2Rpdj5cclxuXHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWNhcmRcIj5cclxuICAgICAgICA8aDM+XHJcbiAgICAgICAgICDQmNGB0YLQvtGA0LjRjyDQvtCx0L3QvtCy0LvQtdC90LjQuVxyXG4gICAgICAgICAgPHNwYW4gY2xhc3NOYW1lPVwic21kLWZpbHRlcnNcIj5cclxuICAgICAgICAgICAgPHNlbGVjdCBpZD1cInNtZC1mdHlwZVwiIGFyaWEtbGFiZWw9XCLQotC40L9cIiB2YWx1ZT17ZlR5cGV9IG9uQ2hhbmdlPXsoZSkgPT4gc2V0RlR5cGUoZS50YXJnZXQudmFsdWUpfT5cclxuICAgICAgICAgICAgICA8b3B0aW9uIHZhbHVlPVwiXCI+0JLRgdC1INGC0LjQv9GLPC9vcHRpb24+XHJcbiAgICAgICAgICAgICAge2RhdGEuam9iVHlwZXMubWFwKCh0OiBhbnkpID0+IDxvcHRpb24ga2V5PXt0LnZhbHVlfSB2YWx1ZT17dC52YWx1ZX0+e3QubGFiZWx9PC9vcHRpb24+KX1cclxuICAgICAgICAgICAgPC9zZWxlY3Q+XHJcbiAgICAgICAgICAgIDxzZWxlY3QgaWQ9XCJzbWQtZnN0YXR1c1wiIGFyaWEtbGFiZWw9XCLQodGC0LDRgtGD0YFcIiB2YWx1ZT17ZlN0YXR1c30gb25DaGFuZ2U9eyhlKSA9PiBzZXRGU3RhdHVzKGUudGFyZ2V0LnZhbHVlKX0+XHJcbiAgICAgICAgICAgICAgPG9wdGlvbiB2YWx1ZT1cIlwiPtCS0YHQtSDRgdGC0LDRgtGD0YHRizwvb3B0aW9uPlxyXG4gICAgICAgICAgICAgIHtPYmplY3QuZW50cmllcyhTVEFUVVMpLm1hcCgoW3YsIGxdKSA9PiA8b3B0aW9uIGtleT17dn0gdmFsdWU9e3Z9PntsfTwvb3B0aW9uPil9XHJcbiAgICAgICAgICAgIDwvc2VsZWN0PlxyXG4gICAgICAgICAgPC9zcGFuPlxyXG4gICAgICAgIDwvaDM+XHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbWQtc2Nyb2xsXCI+XHJcbiAgICAgICAgICA8dGFibGU+XHJcbiAgICAgICAgICAgIDx0aGVhZD5cclxuICAgICAgICAgICAgICA8dHI+XHJcbiAgICAgICAgICAgICAgICA8dGg+0J3QsNGH0LDQu9C+PC90aD48dGg+0KLQuNC/PC90aD48dGg+0JPQvtGA0L7QtDwvdGg+PHRoPtCf0LvQvtGJ0LDQtNC60LA8L3RoPlxyXG4gICAgICAgICAgICAgICAgPHRoPtCh0YLQsNGC0YPRgTwvdGg+PHRoIGNsYXNzTmFtZT1cIm5cIj7QlNC70LjRgtC10LvRjNC90L7RgdGC0Yw8L3RoPjx0aD7QoNC10LfRg9C70YzRgtCw0YI8L3RoPlxyXG4gICAgICAgICAgICAgIDwvdHI+XHJcbiAgICAgICAgICAgIDwvdGhlYWQ+XHJcbiAgICAgICAgICAgIDx0Ym9keT5cclxuICAgICAgICAgICAgICB7aGlzdG9yeS5sZW5ndGggPT09IDAgJiYgKFxyXG4gICAgICAgICAgICAgICAgPHRyPjx0ZCBjb2xTcGFuPXs3fSBjbGFzc05hbWU9XCJzbWQtbXV0ZVwiPtCd0LXRgiDQt9Cw0L/Rg9GB0LrQvtCye2ZUeXBlIHx8IGZTdGF0dXMgPyAnINC/0L4g0YTQuNC70YzRgtGA0YMnIDogJyd9PC90ZD48L3RyPlxyXG4gICAgICAgICAgICAgICl9XHJcbiAgICAgICAgICAgICAge2hpc3RvcnkubWFwKChoOiBhbnkpID0+IChcclxuICAgICAgICAgICAgICAgIDx0ciBrZXk9e2guaWR9PlxyXG4gICAgICAgICAgICAgICAgICA8dGQgc3R5bGU9e3sgd2hpdGVTcGFjZTogJ25vd3JhcCcgfX0+PGEgaHJlZj17am9iTGluayhoLmlkKX0+e2R0KGguc3RhcnRlZEF0KX08L2E+PC90ZD5cclxuICAgICAgICAgICAgICAgICAgPHRkPntoLmxhYmVsfTwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgIDx0ZD57aC5jaXR5fTwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgIDx0ZD57aC50YXJnZXR9PC90ZD5cclxuICAgICAgICAgICAgICAgICAgPHRkPjxUYWcgc3RhdHVzPXtoLnN0YWxlID8gJ3N0YWxlJyA6IGguc3RhdHVzfSAvPjwvdGQ+XHJcbiAgICAgICAgICAgICAgICAgIDx0ZCBjbGFzc05hbWU9XCJuXCIgc3R5bGU9e3sgd2hpdGVTcGFjZTogJ25vd3JhcCcgfX0+e2R1cmF0aW9uKGguZHVyYXRpb25Ncyl9PC90ZD5cclxuICAgICAgICAgICAgICAgICAgPHRkPlxyXG4gICAgICAgICAgICAgICAgICAgIDxzcGFuIGNsYXNzTmFtZT1cInNtZC1tdXRlXCI+e2guc3VtbWFyeSB8fCAn4oCUJ308L3NwYW4+XHJcbiAgICAgICAgICAgICAgICAgICAge2guZXJyb3IgJiYgPGRpdiBjbGFzc05hbWU9XCJzbWQtZXJyXCI+e2guZXJyb3IubGVuZ3RoID4gMzAwID8gYCR7aC5lcnJvci5zbGljZSgwLCAzMDApfeKApmAgOiBoLmVycm9yfTwvZGl2Pn1cclxuICAgICAgICAgICAgICAgICAgPC90ZD5cclxuICAgICAgICAgICAgICAgIDwvdHI+XHJcbiAgICAgICAgICAgICAgKSl9XHJcbiAgICAgICAgICAgIDwvdGJvZHk+XHJcbiAgICAgICAgICA8L3RhYmxlPlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21kLWZvb3RcIj5cclxuICAgICAgICAgIDxzcGFuPtCf0L7QutCw0LfQsNC90L4ge2hpc3RvcnkubGVuZ3RofSDQuNC3IHtkYXRhLmhpc3RvcnlUb3RhbH0g0LfQsNC/0YPRgdC60L7Qsjwvc3Bhbj5cclxuICAgICAgICAgIDxhIGhyZWY9e2Ake1JPT1R9L3Jlc291cmNlcy9pbXBvcnRfam9ic2B9PtCS0YHQtSDQt9Cw0L/QuNGB0Lgg0LIgSW1wb3J0IEpvYnMg4oaSPC9hPlxyXG4gICAgICAgIDwvZGl2PlxyXG4gICAgICA8L2Rpdj5cclxuICAgIDwvZGl2PlxyXG4gIClcclxufVxyXG5cclxuZXhwb3J0IGRlZmF1bHQgRGFzaGJvYXJkXHJcbiIsImltcG9ydCBSZWFjdCwgeyB1c2VDYWxsYmFjaywgdXNlRWZmZWN0LCB1c2VTdGF0ZSB9IGZyb20gJ3JlYWN0J1xyXG5pbXBvcnQgeyBBcGlDbGllbnQgfSBmcm9tICdhZG1pbmpzJ1xyXG5cclxuLy8gwqvQndCw0YHRgtGA0L7QudC60Lgg4oaSINCh0L/RgNCw0LLQvtGH0L3QuNC6INCa0JHQltCjIOKGkiDQmNC80L/QvtGA0YLQuNGA0L7QstCw0YLRjMK7IChzcGVjIDAyNSkuIFN0YXR1cyBjb21lcyBmcm9tIHRoZVxyXG4vLyBgaW1wb3J0YCBhY3Rpb24gaGFuZGxlcjsgdGhlIGZpbGUgZ29lcyB0byBQT1NUIC9hZG1pbi9hcGkvbnV0cml0aW9uL2ltcG9ydC5cclxuXHJcbmNvbnN0IGFwaSA9IG5ldyBBcGlDbGllbnQoKVxyXG5jb25zdCBST09UID0gJy9hZG1pbidcclxuY29uc3QgUkVTT1VSQ0UgPSAnbnV0cml0aW9uX2RvY3VtZW50cydcclxuXHJcbnR5cGUgU3RhdHMgPSBSZWNvcmQ8c3RyaW5nLCBhbnk+XHJcbmludGVyZmFjZSBTdGF0dXMge1xyXG4gIGN1cnJlbnQ6IHtcclxuICAgIGlkOiBzdHJpbmc7IHRpdGxlOiBzdHJpbmc7IGRhdGU6IHN0cmluZzsgaXRlbXM6IG51bWJlcjsgaW5jb21wbGV0ZTogbnVtYmVyXHJcbiAgICBpbXBvcnRlZEF0OiBzdHJpbmcgfCBudWxsOyBmaWxlSGFzaDogc3RyaW5nXHJcbiAgfSB8IG51bGxcclxuICBsYXN0Sm9iOiB7XHJcbiAgICBzdGF0dXM6IHN0cmluZzsgc3RhcnRlZEF0OiBzdHJpbmcgfCBudWxsOyBmaW5pc2hlZEF0OiBzdHJpbmcgfCBudWxsXHJcbiAgICBlcnJvcjogc3RyaW5nIHwgbnVsbDsgc3RhdHM6IFN0YXRzIHwgbnVsbFxyXG4gIH0gfCBudWxsXHJcbiAgcnVubmluZzogYm9vbGVhblxyXG4gIG1heEJ5dGVzOiBudW1iZXJcclxufVxyXG5cclxuY29uc3QgQ1NTID0gYFxyXG4uc21ue3BhZGRpbmc6MjhweCAzMnB4IDQ4cHg7bWF4LXdpZHRoOjExMDBweDtmb250OjE1cHgvMS41IFJvYm90byxzeXN0ZW0tdWksc2Fucy1zZXJpZjtjb2xvcjojMWMxYzM4fVxyXG4uc21uICp7Ym94LXNpemluZzpib3JkZXItYm94O21pbi13aWR0aDowfVxyXG4uc21uIGgye2ZvbnQtc2l6ZTozMHB4O2ZvbnQtd2VpZ2h0OjMwMDttYXJnaW46MCAwIDZweH1cclxuLnNtbiBwLnN1YnttYXJnaW46MCAwIDIwcHg7Y29sb3I6IzZjNmM4YTtmb250LXNpemU6MTRweH1cclxuLnNtbi1jYXJke2JhY2tncm91bmQ6I2ZmZjtib3JkZXI6MXB4IHNvbGlkICNlZWVlZWY7Ym9yZGVyLXJhZGl1czo0cHg7Ym94LXNoYWRvdzowIDFweCA2cHggcmdiYSg1Niw1NiwxMjAsLjA2KTttYXJnaW4tYm90dG9tOjIwcHh9XHJcbi5zbW4tY2FyZD5oM3tmb250LXNpemU6MTZweDtmb250LXdlaWdodDo1MDA7bWFyZ2luOjA7cGFkZGluZzoxNHB4IDIwcHg7Ym9yZGVyLWJvdHRvbToxcHggc29saWQgI2VlZWVlZn1cclxuLnNtbi1ib2R5e3BhZGRpbmc6MTZweCAyMHB4fVxyXG4uc21uLWdyaWR7ZGlzcGxheTpncmlkO2dyaWQtdGVtcGxhdGUtY29sdW1uczpyZXBlYXQoYXV0by1maWxsLG1pbm1heCgxODBweCwxZnIpKTtnYXA6MTJweCAyMHB4fVxyXG4uc21uLWdyaWQgLmx7Zm9udC1zaXplOjEzcHg7Y29sb3I6IzZjNmM4YX1cclxuLnNtbi1ncmlkIC52e2ZvbnQtc2l6ZToyMHB4O2ZvbnQtd2VpZ2h0OjMwMDtvdmVyZmxvdy13cmFwOmFueXdoZXJlfVxyXG4uc21uLWZvcm17ZGlzcGxheTpmbGV4O2ZsZXgtd3JhcDp3cmFwO2dhcDoxMnB4O2FsaWduLWl0ZW1zOmZsZXgtZW5kfVxyXG4uc21uLWZvcm0gbGFiZWx7ZGlzcGxheTpmbGV4O2ZsZXgtZGlyZWN0aW9uOmNvbHVtbjtnYXA6NHB4O2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGF9XHJcbi5zbW4gaW5wdXRbdHlwZT1kYXRlXSwuc21uIGlucHV0W3R5cGU9ZmlsZV17Zm9udDppbmhlcml0O2ZvbnQtc2l6ZToxNHB4O2hlaWdodDo0MHB4O2JvcmRlcjoxcHggc29saWQgI2UxZTFlYTtib3JkZXItcmFkaXVzOjRweDtwYWRkaW5nOjZweCAxMHB4O2JhY2tncm91bmQ6I2ZmZjtjb2xvcjojMWMxYzM4fVxyXG4uc21uIGJ1dHRvbntmb250OmluaGVyaXQ7Zm9udC1zaXplOjE0cHg7aGVpZ2h0OjQwcHg7Ym9yZGVyOjFweCBzb2xpZCAjMzA0MGQ2O2JhY2tncm91bmQ6IzMwNDBkNjtjb2xvcjojZmZmO2JvcmRlci1yYWRpdXM6NHB4O3BhZGRpbmc6MCAxOHB4O2N1cnNvcjpwb2ludGVyfVxyXG4uc21uIGJ1dHRvbjpkaXNhYmxlZHtvcGFjaXR5Oi42O2N1cnNvcjpkZWZhdWx0fVxyXG4uc21uIGJ1dHRvbjpmb2N1cy12aXNpYmxlLC5zbW4gaW5wdXQ6Zm9jdXMtdmlzaWJsZXtvdXRsaW5lOjJweCBzb2xpZCAjMzA0MGQ2O291dGxpbmUtb2Zmc2V0OjJweH1cclxuLnNtbi1ub3Rle2ZvbnQtc2l6ZToxM3B4O2NvbG9yOiM2YzZjOGE7bWFyZ2luLXRvcDoxMHB4fVxyXG4uc21uLWFsZXJ0e3BhZGRpbmc6MTJweCAxNnB4O2JvcmRlci1yYWRpdXM6NHB4O21hcmdpbi1ib3R0b206MTZweDtmb250LXNpemU6MTRweDtvdmVyZmxvdy13cmFwOmFueXdoZXJlfVxyXG4uc21uLWFsZXJ0LmJhZHtiYWNrZ3JvdW5kOiNmZGU4ZWE7Ym9yZGVyOjFweCBzb2xpZCAjZjNiNWJjO2NvbG9yOiM4YTAwMTB9XHJcbi5zbW4tYWxlcnQub2t7YmFja2dyb3VuZDojZTRmNmVjO2JvcmRlcjoxcHggc29saWQgI2E5ZGNiZjtjb2xvcjojMGI1YzM1fVxyXG4uc21uLWFsZXJ0LmluZm97YmFja2dyb3VuZDojZWNlZWZkO2JvcmRlcjoxcHggc29saWQgI2MzYzhmNTtjb2xvcjojMWQyYTljfVxyXG4uc21uIGRldGFpbHN7Ym9yZGVyLXRvcDoxcHggc29saWQgI2VlZWVlZjtwYWRkaW5nOjEwcHggMjBweH1cclxuLnNtbiBzdW1tYXJ5e2N1cnNvcjpwb2ludGVyO2ZvbnQtc2l6ZToxNHB4fVxyXG4uc21uIHVse21hcmdpbjo4cHggMCAwO3BhZGRpbmctbGVmdDoyMHB4O2ZvbnQtc2l6ZToxM3B4O21heC1oZWlnaHQ6MzIwcHg7b3ZlcmZsb3c6YXV0b31cclxuLnNtbiBsaXttYXJnaW46MnB4IDB9XHJcbi5zbW4gLm11dGV7Y29sb3I6IzZjNmM4YX1cclxuQG1lZGlhKG1heC13aWR0aDo3MDBweCl7LnNtbntwYWRkaW5nOjIwcHggMTZweCA0MHB4fX1cclxuYFxyXG5cclxuY29uc3QgZHQgPSAoaXNvOiBzdHJpbmcgfCBudWxsIHwgdW5kZWZpbmVkKSA9PlxyXG4gIGlzb1xyXG4gICAgPyBuZXcgRGF0ZShpc28pLnRvTG9jYWxlU3RyaW5nKCdydS1SVScsIHtcclxuICAgICAgICBkYXk6ICcyLWRpZ2l0JywgbW9udGg6ICcyLWRpZ2l0JywgeWVhcjogJ251bWVyaWMnLCBob3VyOiAnMi1kaWdpdCcsIG1pbnV0ZTogJzItZGlnaXQnLFxyXG4gICAgICB9KVxyXG4gICAgOiAn4oCUJ1xyXG5jb25zdCBydURhdGUgPSAoZDogc3RyaW5nIHwgbnVsbCB8IHVuZGVmaW5lZCkgPT4gKGQgPyBkLnNwbGl0KCctJykucmV2ZXJzZSgpLmpvaW4oJy4nKSA6ICfigJQnKVxyXG5cclxuLyoqIFwi4oCmIDE3LjAxLjIwMjQucGRmXCIgb3IgXCIyMDI0LTAxLTE3LnBkZlwiIOKGkiBcIjIwMjQtMDEtMTdcIi4gKi9cclxuZnVuY3Rpb24gZGF0ZUZyb21OYW1lKG5hbWU6IHN0cmluZyk6IHN0cmluZyB7XHJcbiAgY29uc3QgbSA9IG5hbWUubWF0Y2goLyhcXGR7Mn0pXFwuKFxcZHsyfSlcXC4oXFxkezR9KS8pXHJcbiAgaWYgKG0pIHJldHVybiBgJHttWzNdfS0ke21bMl19LSR7bVsxXX1gXHJcbiAgY29uc3QgaXNvID0gbmFtZS5tYXRjaCgvKFxcZHs0fSktKFxcZHsyfSktKFxcZHsyfSkvKVxyXG4gIHJldHVybiBpc28gPyBgJHtpc29bMV19LSR7aXNvWzJdfS0ke2lzb1szXX1gIDogJydcclxufVxyXG5cclxuY29uc3QgUkVBU09OUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcclxuICBub19uYW1lOiAn0L3QtdGCINC90LDQt9Cy0LDQvdC40Y8nLFxyXG4gIG5vX251bWJlcnM6ICfQvdC10YIg0YbQuNGE0YAnLFxyXG4gIG5vX2NvbXBvc2l0aW9uOiAn0L3QtdGCINGB0L7RgdGC0LDQstCwJyxcclxuICBjb21wb3NpdGlvbl9jdXQ6ICfRgdC+0YHRgtCw0LIg0L7QsdGA0LXQt9Cw0L0nLFxyXG4gIG1hY3Jvc19vdmVyXzEwMGc6ICfQkdCW0KMg0LHQvtC70YzRiNC1IDEwMCDQsycsXHJcbiAga2NhbF9vdmVyXzkwMDogJ9Cx0L7Qu9GM0YjQtSA5MDAg0LrQutCw0LsnLFxyXG4gIGtjYWxfbWlzbWF0Y2g6ICfQutC60LDQuyDQvdC1INGB0YXQvtC00Y/RgtGB0Y8g0YEg0JHQltCjJyxcclxufVxyXG5cclxuZnVuY3Rpb24gRmlnKHsgbGFiZWwsIHZhbHVlIH06IHsgbGFiZWw6IHN0cmluZzsgdmFsdWU6IFJlYWN0LlJlYWN0Tm9kZSB9KSB7XHJcbiAgcmV0dXJuIChcclxuICAgIDxkaXY+XHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwibFwiPntsYWJlbH08L2Rpdj5cclxuICAgICAgPGRpdiBjbGFzc05hbWU9XCJ2XCI+e3ZhbHVlID8/ICfigJQnfTwvZGl2PlxyXG4gICAgPC9kaXY+XHJcbiAgKVxyXG59XHJcblxyXG5mdW5jdGlvbiBMaXN0KHsgdGl0bGUsIGl0ZW1zLCByZW5kZXIgfTogeyB0aXRsZTogc3RyaW5nOyBpdGVtcz86IGFueVtdOyByZW5kZXI6ICh4OiBhbnkpID0+IFJlYWN0LlJlYWN0Tm9kZSB9KSB7XHJcbiAgaWYgKCFpdGVtcz8ubGVuZ3RoKSByZXR1cm4gbnVsbFxyXG4gIHJldHVybiAoXHJcbiAgICA8ZGV0YWlscz5cclxuICAgICAgPHN1bW1hcnk+e3RpdGxlfSAoe2l0ZW1zLmxlbmd0aH0pPC9zdW1tYXJ5PlxyXG4gICAgICA8dWw+e2l0ZW1zLm1hcCgoeCwgaSkgPT4gPGxpIGtleT17aX0+e3JlbmRlcih4KX08L2xpPil9PC91bD5cclxuICAgIDwvZGV0YWlscz5cclxuICApXHJcbn1cclxuXHJcbmZ1bmN0aW9uIFJlc3VsdCh7IHN0YXRzIH06IHsgc3RhdHM6IFN0YXRzIH0pIHtcclxuICByZXR1cm4gKFxyXG4gICAgPD5cclxuICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tYm9keVwiPlxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWdyaWRcIj5cclxuICAgICAgICAgIDxGaWcgbGFiZWw9XCLQl9Cw0LPRgNGD0LbQtdC90L4g0L/QvtC30LjRhtC40LlcIiB2YWx1ZT17c3RhdHMuaW1wb3J0ZWR9IC8+XHJcbiAgICAgICAgICA8RmlnIGxhYmVsPVwi0J/RgNC+0L/Rg9GJ0LXQvdC+INGB0YLRgNC+0LpcIiB2YWx1ZT17c3RhdHMuc2tpcHBlZH0gLz5cclxuICAgICAgICAgIDxGaWcgbGFiZWw9XCLQn9C+0LTQvtC30YDQuNGC0LXQu9GM0L3Ri9GFXCIgdmFsdWU9e3N0YXRzLnN1c3BpY2lvdXN9IC8+XHJcbiAgICAgICAgICA8RmlnIGxhYmVsPVwi0KLQvtCy0LDRgNC+0LIg0LrQsNGC0LDQu9C+0LPQsFwiIHZhbHVlPXtzdGF0cy5wcm9kdWN0c30gLz5cclxuICAgICAgICAgIDxGaWcgbGFiZWw9XCLQodC+0LLQv9Cw0LvQviDRgtC+0YfQvdC+XCIgdmFsdWU9e3N0YXRzLmV4YWN0fSAvPlxyXG4gICAgICAgICAgPEZpZyBsYWJlbD1cItCf0L4g0L/QvtGF0L7QttC10LzRgyDQvdCw0LfQstCw0L3QuNGOXCIgdmFsdWU9e3N0YXRzLmZ1enp5fSAvPlxyXG4gICAgICAgICAgPEZpZyBsYWJlbD1cItCR0LXQtyDQv9Cw0YDRi1wiIHZhbHVlPXtzdGF0cy51bm1hdGNoZWR9IC8+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgICAge3N0YXRzLmZpbGVOYW1lID8gKFxyXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tbm90ZVwiPlxyXG4gICAgICAgICAgICDQpNCw0LnQuzoge3N0YXRzLmZpbGVOYW1lfSwg0LTQvtC60YPQvNC10L3RgiDQvdCwIHtydURhdGUoc3RhdHMuZG9jdW1lbnREYXRlKX1cclxuICAgICAgICAgICAge3N0YXRzLnNvdXJjZSA9PT0gJ2NsaScgPyAnICjQt9Cw0LPRgNGD0LbQtdC9INC60L7QvNCw0L3QtNC+0LkpJyA6ICcnfVxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgKSA6IG51bGx9XHJcbiAgICAgIDwvZGl2PlxyXG4gICAgICA8TGlzdFxyXG4gICAgICAgIHRpdGxlPVwi0J/RgNC+0L/Rg9GJ0LXQvdC90YvQtSDRgdGC0YDQvtC60LhcIlxyXG4gICAgICAgIGl0ZW1zPXtzdGF0cy5za2lwcGVkUm93c31cclxuICAgICAgICByZW5kZXI9eyhzKSA9PiA8PtGB0YLRgC4ge3MucGFnZX0sIHtSRUFTT05TW3MucmVhc29uXSA/PyBzLnJlYXNvbn06IDxzcGFuIGNsYXNzTmFtZT1cIm11dGVcIj7Cq3tzLnJhd33Cuzwvc3Bhbj48Lz59XHJcbiAgICAgIC8+XHJcbiAgICAgIDxMaXN0XHJcbiAgICAgICAgdGl0bGU9XCLQn9C+0LTQvtC30YDQuNGC0LXQu9GM0L3Ri9C1INC/0L7Qt9C40YbQuNC4XCJcclxuICAgICAgICBpdGVtcz17c3RhdHMuc3VzcGljaW91c1Jvd3N9XHJcbiAgICAgICAgcmVuZGVyPXsocykgPT4gPD7RgdGC0YAuIHtzLnBhZ2V9LCB7UkVBU09OU1tzLnJlYXNvbl0gPz8gcy5yZWFzb259OiA8c3BhbiBjbGFzc05hbWU9XCJtdXRlXCI+wqt7cy5yYXd9wrs8L3NwYW4+PC8+fVxyXG4gICAgICAvPlxyXG4gICAgICA8TGlzdFxyXG4gICAgICAgIHRpdGxlPVwi0KHQvtCy0L/QsNC70Lgg0L/QviDQv9C+0YXQvtC20LXQvNGDINC90LDQt9Cy0LDQvdC40Y4g4oCUINC/0YDQvtCy0LXRgNGM0YLQtVwiXHJcbiAgICAgICAgaXRlbXM9e3N0YXRzLmZ1enp5UGFpcnN9XHJcbiAgICAgICAgcmVuZGVyPXsocCkgPT4gPD7Cq3twLnByb2R1Y3R9wrsg4oaSIMKre3AuaXRlbX3CuzwvPn1cclxuICAgICAgLz5cclxuICAgICAgPExpc3QgdGl0bGU9XCLQotC+0LLQsNGA0Ysg0LrQsNGC0LDQu9C+0LPQsCDQsdC10Lcg0L/QsNGA0YtcIiBpdGVtcz17c3RhdHMudW5tYXRjaGVkTmFtZXN9IHJlbmRlcj17KG4pID0+IG59IC8+XHJcbiAgICA8Lz5cclxuICApXHJcbn1cclxuXHJcbmNvbnN0IE51dHJpdGlvbkltcG9ydCA9ICgpID0+IHtcclxuICBjb25zdCBbc3RhdHVzLCBzZXRTdGF0dXNdID0gdXNlU3RhdGU8U3RhdHVzIHwgbnVsbD4obnVsbClcclxuICBjb25zdCBbbG9hZEVycm9yLCBzZXRMb2FkRXJyb3JdID0gdXNlU3RhdGU8c3RyaW5nIHwgbnVsbD4obnVsbClcclxuICBjb25zdCBbZmlsZSwgc2V0RmlsZV0gPSB1c2VTdGF0ZTxGaWxlIHwgbnVsbD4obnVsbClcclxuICBjb25zdCBbZGF0ZSwgc2V0RGF0ZV0gPSB1c2VTdGF0ZSgnJylcclxuICBjb25zdCBbYnVzeSwgc2V0QnVzeV0gPSB1c2VTdGF0ZShmYWxzZSlcclxuICBjb25zdCBbbWVzc2FnZSwgc2V0TWVzc2FnZV0gPSB1c2VTdGF0ZTx7IHRvbmU6ICdvaycgfCAnYmFkJyB8ICdpbmZvJzsgdGV4dDogc3RyaW5nIH0gfCBudWxsPihudWxsKVxyXG4gIGNvbnN0IFtyZXN1bHQsIHNldFJlc3VsdF0gPSB1c2VTdGF0ZTxTdGF0cyB8IG51bGw+KG51bGwpXHJcbiAgLy8gQSBuZXcga2V5IGNsZWFycyB0aGUgZmlsZSBpbnB1dCBhZnRlciBhIHN1Y2Nlc3NmdWwgaW1wb3J0LlxyXG4gIGNvbnN0IFtpbnB1dEtleSwgc2V0SW5wdXRLZXldID0gdXNlU3RhdGUoMClcclxuXHJcbiAgY29uc3QgbG9hZCA9IHVzZUNhbGxiYWNrKGFzeW5jICgpID0+IHtcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IHJlczogYW55ID0gYXdhaXQgYXBpLnJlc291cmNlQWN0aW9uKHsgcmVzb3VyY2VJZDogUkVTT1VSQ0UsIGFjdGlvbk5hbWU6ICdpbXBvcnQnIH0pXHJcbiAgICAgIHNldFN0YXR1cyhyZXMuZGF0YS5zdGF0dXMpXHJcbiAgICAgIHNldExvYWRFcnJvcihudWxsKVxyXG4gICAgfSBjYXRjaCAoZTogYW55KSB7XHJcbiAgICAgIHNldExvYWRFcnJvcihlPy5tZXNzYWdlID8/IFN0cmluZyhlKSlcclxuICAgIH1cclxuICB9LCBbXSlcclxuXHJcbiAgdXNlRWZmZWN0KCgpID0+IHsgbG9hZCgpIH0sIFtsb2FkXSlcclxuXHJcbiAgY29uc3Qgb25GaWxlID0gKGU6IFJlYWN0LkNoYW5nZUV2ZW50PEhUTUxJbnB1dEVsZW1lbnQ+KSA9PiB7XHJcbiAgICBjb25zdCBmID0gZS50YXJnZXQuZmlsZXM/LlswXSA/PyBudWxsXHJcbiAgICBzZXRGaWxlKGYpXHJcbiAgICBzZXRNZXNzYWdlKG51bGwpXHJcbiAgICBpZiAoZikgc2V0RGF0ZShkYXRlRnJvbU5hbWUoZi5uYW1lKSlcclxuICB9XHJcblxyXG4gIGNvbnN0IHRvZGF5ID0gbmV3IERhdGUoKS50b0lTT1N0cmluZygpLnNsaWNlKDAsIDEwKVxyXG4gIGNvbnN0IHRvb0JpZyA9ICEhKGZpbGUgJiYgc3RhdHVzICYmIGZpbGUuc2l6ZSA+IHN0YXR1cy5tYXhCeXRlcylcclxuICBjb25zdCBjYW5TdWJtaXQgPSAhIWZpbGUgJiYgISFkYXRlICYmICFidXN5ICYmICF0b29CaWdcclxuXHJcbiAgY29uc3Qgc3VibWl0ID0gYXN5bmMgKCkgPT4ge1xyXG4gICAgaWYgKCFmaWxlIHx8ICFkYXRlKSByZXR1cm5cclxuICAgIGlmIChzdGF0dXM/LmN1cnJlbnQgJiYgIXdpbmRvdy5jb25maXJtKFxyXG4gICAgICBg0JTQtdC50YHRgtCy0YPRjtGJ0LjQuSDRgdC/0YDQsNCy0L7Rh9C90LjQuiDQvdCwICR7cnVEYXRlKHN0YXR1cy5jdXJyZW50LmRhdGUpfSAoJHtzdGF0dXMuY3VycmVudC5pdGVtc30g0L/QvtC30LjRhtC40LkpINCx0YPQtNC10YIg0YPQtNCw0LvRkdC9INC4INC30LDQvNC10L3RkdC9INC90L7QstGL0LwuINCf0YDQvtC00L7Qu9C20LjRgtGMP2AsXHJcbiAgICApKSByZXR1cm5cclxuICAgIHNldEJ1c3kodHJ1ZSlcclxuICAgIHNldFJlc3VsdChudWxsKVxyXG4gICAgc2V0TWVzc2FnZSh7IHRvbmU6ICdpbmZvJywgdGV4dDogJ9CY0LzQv9C+0YDRgiDQuNC00ZHRgjog0YDQsNC30LHQvtGAIFBERiDQt9Cw0L3QuNC80LDQtdGCINC00L4g0LzQuNC90YPRgtGL4oCmJyB9KVxyXG4gICAgdHJ5IHtcclxuICAgICAgY29uc3QgcXMgPSBuZXcgVVJMU2VhcmNoUGFyYW1zKHsgZGF0ZSwgbmFtZTogZmlsZS5uYW1lIH0pXHJcbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKGAke1JPT1R9L2FwaS9udXRyaXRpb24vaW1wb3J0PyR7cXN9YCwge1xyXG4gICAgICAgIG1ldGhvZDogJ1BPU1QnLFxyXG4gICAgICAgIGhlYWRlcnM6IHsgJ2NvbnRlbnQtdHlwZSc6ICdhcHBsaWNhdGlvbi9wZGYnIH0sXHJcbiAgICAgICAgYm9keTogZmlsZSxcclxuICAgICAgICBjcmVkZW50aWFsczogJ3NhbWUtb3JpZ2luJyxcclxuICAgICAgfSlcclxuICAgICAgY29uc3QgYm9keSA9IGF3YWl0IHJlcy5qc29uKCkuY2F0Y2goKCkgPT4gbnVsbClcclxuICAgICAgaWYgKHJlcy5vayAmJiBib2R5Py5vaykge1xyXG4gICAgICAgIHNldFJlc3VsdChib2R5LnJlc3VsdClcclxuICAgICAgICBzZXRNZXNzYWdlKHsgdG9uZTogJ29rJywgdGV4dDogYNCT0L7RgtC+0LLQvjog0LfQsNCz0YDRg9C20LXQvdC+ICR7Ym9keS5yZXN1bHQuaW1wb3J0ZWR9INC/0L7Qt9C40YbQuNC5LCDRgdGC0LDRgNGL0Lkg0YHQv9GA0LDQstC+0YfQvdC40Log0LfQsNC80LXQvdGR0L0uYCB9KVxyXG4gICAgICAgIHNldEZpbGUobnVsbClcclxuICAgICAgICBzZXREYXRlKCcnKVxyXG4gICAgICAgIHNldElucHV0S2V5KChrKSA9PiBrICsgMSlcclxuICAgICAgfSBlbHNlIGlmIChyZXMuc3RhdHVzID09PSA0MTMpIHtcclxuICAgICAgICBzZXRNZXNzYWdlKHsgdG9uZTogJ2JhZCcsIHRleHQ6ICfQpNCw0LnQuyDRgdC70LjRiNC60L7QvCDQsdC+0LvRjNGI0L7QuScgfSlcclxuICAgICAgfSBlbHNlIHtcclxuICAgICAgICBzZXRNZXNzYWdlKHsgdG9uZTogJ2JhZCcsIHRleHQ6IGJvZHk/LmVycm9yID8/IGDQntGI0LjQsdC60LAgJHtyZXMuc3RhdHVzfS4g0JLQvtC30LzQvtC20L3Qviwg0YHQtdGB0YHQuNGPINC40YHRgtC10LrQu9CwIOKAlCDQstC+0LnQtNC40YLQtSDRgdC90L7QstCwLmAgfSlcclxuICAgICAgfVxyXG4gICAgfSBjYXRjaCAoZTogYW55KSB7XHJcbiAgICAgIHNldE1lc3NhZ2UoeyB0b25lOiAnYmFkJywgdGV4dDogYNCh0LXRgtGMOiAke2U/Lm1lc3NhZ2UgPz8gZX1gIH0pXHJcbiAgICB9IGZpbmFsbHkge1xyXG4gICAgICBzZXRCdXN5KGZhbHNlKVxyXG4gICAgICBsb2FkKClcclxuICAgIH1cclxuICB9XHJcblxyXG4gIGNvbnN0IGN1cnJlbnQgPSBzdGF0dXM/LmN1cnJlbnRcclxuICBjb25zdCBsYXN0ID0gc3RhdHVzPy5sYXN0Sm9iXHJcbiAgY29uc3Qgc2hvd25TdGF0cyA9IHJlc3VsdCA/PyAobGFzdD8uc3RhdHVzID09PSAnc3VjY2VzcycgPyBsYXN0LnN0YXRzIDogbnVsbClcclxuXHJcbiAgcmV0dXJuIChcclxuICAgIDxkaXYgY2xhc3NOYW1lPVwic21uXCI+XHJcbiAgICAgIDxzdHlsZT57Q1NTfTwvc3R5bGU+XHJcbiAgICAgIDxoMj7QodC/0YDQsNCy0L7Rh9C90LjQuiDQmtCR0JbQozwvaDI+XHJcbiAgICAgIDxwIGNsYXNzTmFtZT1cInN1YlwiPlxyXG4gICAgICAgINCa0LDQu9C+0YDQuNC50L3QvtGB0YLRjCwg0JHQltCjINC4INGB0L7RgdGC0LDQsiDQsdC70Y7QtCDQuNC3INC00L7QutGD0LzQtdC90YLQsCDRgdC10YLQuCDCq9CY0L3RhNC+0YDQvNCw0YbQuNGPINC00LvRjyDQv9C+0YLRgNC10LHQuNGC0LXQu9GPwrsuXHJcbiAgICAgICAg0JjQvNC/0L7RgNGCINC/0L7Qu9C90L7RgdGC0YzRjiDQt9Cw0LzQtdC90Y/QtdGCINC00LXQudGB0YLQstGD0Y7RidC40Lkg0YHQv9GA0LDQstC+0YfQvdC40LouXHJcbiAgICAgIDwvcD5cclxuXHJcbiAgICAgIHtsb2FkRXJyb3IgPyA8ZGl2IGNsYXNzTmFtZT1cInNtbi1hbGVydCBiYWRcIj7QndC1INGD0LTQsNC70L7RgdGMINC30LDQs9GA0YPQt9C40YLRjCDRgdC+0YHRgtC+0Y/QvdC40LU6IHtsb2FkRXJyb3J9PC9kaXY+IDogbnVsbH1cclxuXHJcbiAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWNhcmRcIj5cclxuICAgICAgICA8aDM+0JTQtdC50YHRgtCy0YPRjtGJ0LjQuSDRgdC/0YDQsNCy0L7Rh9C90LjQujwvaDM+XHJcbiAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tYm9keVwiPlxyXG4gICAgICAgICAge2N1cnJlbnQgPyAoXHJcbiAgICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWdyaWRcIj5cclxuICAgICAgICAgICAgICA8RmlnIGxhYmVsPVwi0JTQvtC60YPQvNC10L3RgiDQvdCwXCIgdmFsdWU9e3J1RGF0ZShjdXJyZW50LmRhdGUpfSAvPlxyXG4gICAgICAgICAgICAgIDxGaWcgbGFiZWw9XCLQn9C+0LfQuNGG0LjQuVwiIHZhbHVlPXtjdXJyZW50Lml0ZW1zfSAvPlxyXG4gICAgICAgICAgICAgIDxGaWcgbGFiZWw9XCLQoSDQvdC10L/QvtC70L3Ri9C8INGB0L7RgdGC0LDQstC+0LxcIiB2YWx1ZT17Y3VycmVudC5pbmNvbXBsZXRlfSAvPlxyXG4gICAgICAgICAgICAgIDxGaWcgbGFiZWw9XCLQl9Cw0LPRgNGD0LbQtdC9XCIgdmFsdWU9e2R0KGN1cnJlbnQuaW1wb3J0ZWRBdCl9IC8+XHJcbiAgICAgICAgICAgICAgPGRpdiBzdHlsZT17eyBncmlkQ29sdW1uOiAnMSAvIC0xJyB9fT5cclxuICAgICAgICAgICAgICAgIDxkaXYgY2xhc3NOYW1lPVwibFwiPtCk0LDQudC7PC9kaXY+XHJcbiAgICAgICAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cIm11dGVcIiBzdHlsZT17eyBvdmVyZmxvd1dyYXA6ICdhbnl3aGVyZScgfX0+e2N1cnJlbnQudGl0bGV9PC9kaXY+XHJcbiAgICAgICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICAgIDwvZGl2PlxyXG4gICAgICAgICAgKSA6IChcclxuICAgICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJtdXRlXCI+e3N0YXR1cyA/ICfQodC/0YDQsNCy0L7Rh9C90LjQuiDQvdC1INC30LDQs9GA0YPQttC10L0uJyA6ICfQl9Cw0LPRgNGD0LfQutCw4oCmJ308L2Rpdj5cclxuICAgICAgICAgICl9XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgIDwvZGl2PlxyXG5cclxuICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tY2FyZFwiPlxyXG4gICAgICAgIDxoMz7QmNC80L/QvtGA0YIg0L3QvtCy0L7Qs9C+INGE0LDQudC70LA8L2gzPlxyXG4gICAgICAgIDxkaXYgY2xhc3NOYW1lPVwic21uLWJvZHlcIj5cclxuICAgICAgICAgIHttZXNzYWdlID8gPGRpdiBjbGFzc05hbWU9e2BzbW4tYWxlcnQgJHttZXNzYWdlLnRvbmV9YH0+e21lc3NhZ2UudGV4dH08L2Rpdj4gOiBudWxsfVxyXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tZm9ybVwiPlxyXG4gICAgICAgICAgICA8bGFiZWw+XHJcbiAgICAgICAgICAgICAg0KTQsNC50LsgUERGXHJcbiAgICAgICAgICAgICAgPGlucHV0IGtleT17aW5wdXRLZXl9IHR5cGU9XCJmaWxlXCIgYWNjZXB0PVwiYXBwbGljYXRpb24vcGRmLC5wZGZcIiBvbkNoYW5nZT17b25GaWxlfSBkaXNhYmxlZD17YnVzeX0gLz5cclxuICAgICAgICAgICAgPC9sYWJlbD5cclxuICAgICAgICAgICAgPGxhYmVsPlxyXG4gICAgICAgICAgICAgINCU0LDRgtCwINC00L7QutGD0LzQtdC90YLQsFxyXG4gICAgICAgICAgICAgIDxpbnB1dCB0eXBlPVwiZGF0ZVwiIHZhbHVlPXtkYXRlfSBtYXg9e3RvZGF5fSBvbkNoYW5nZT17KGUpID0+IHNldERhdGUoZS50YXJnZXQudmFsdWUpfSBkaXNhYmxlZD17YnVzeX0gLz5cclxuICAgICAgICAgICAgPC9sYWJlbD5cclxuICAgICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgb25DbGljaz17c3VibWl0fSBkaXNhYmxlZD17IWNhblN1Ym1pdH0+XHJcbiAgICAgICAgICAgICAge2J1c3kgPyAn0JjQvNC/0L7RgNGCINC40LTRkdGC4oCmJyA6ICfQmNC80L/QvtGA0YLQuNGA0L7QstCw0YLRjCd9XHJcbiAgICAgICAgICAgIDwvYnV0dG9uPlxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgICA8ZGl2IGNsYXNzTmFtZT1cInNtbi1ub3RlXCI+XHJcbiAgICAgICAgICAgIHt0b29CaWdcclxuICAgICAgICAgICAgICA/IGDQpNCw0LnQuyDQsdC+0LvRjNGI0LUgJHtNYXRoLnJvdW5kKChzdGF0dXM/Lm1heEJ5dGVzID8/IDApIC8gMTAyNCAvIDEwMjQpfSDQnNCRLmBcclxuICAgICAgICAgICAgICA6IGZpbGUgJiYgIWRhdGVcclxuICAgICAgICAgICAgICAgID8gJ9CSINC40LzQtdC90Lgg0YTQsNC50LvQsCDQvdC10YIg0LTQsNGC0Ys6INGD0LrQsNC20LjRgtC1INC00LDRgtGDINC00L7QutGD0LzQtdC90YLQsC4nXHJcbiAgICAgICAgICAgICAgICA6IGBQREYg0LTQviAke01hdGgucm91bmQoKHN0YXR1cz8ubWF4Qnl0ZXMgPz8gMTA0ODU3NjApIC8gMTAyNCAvIDEwMjQpfSDQnNCRLiDQldGB0LvQuCDRhNCw0LnQuyDQvdC1INGA0LDQt9Cx0LXRgNGR0YLRgdGPLCDQtNC10LnRgdGC0LLRg9GO0YnQuNC5INGB0L/RgNCw0LLQvtGH0L3QuNC6INC+0YHRgtCw0L3QtdGC0YHRjy5gfVxyXG4gICAgICAgICAgPC9kaXY+XHJcbiAgICAgICAgPC9kaXY+XHJcbiAgICAgIDwvZGl2PlxyXG5cclxuICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tY2FyZFwiPlxyXG4gICAgICAgIDxoMz5cclxuICAgICAgICAgINCf0L7RgdC70LXQtNC90LjQuSDQuNC80L/QvtGA0YJ7bGFzdCA/IGA6ICR7ZHQobGFzdC5maW5pc2hlZEF0ID8/IGxhc3Quc3RhcnRlZEF0KX1gIDogJyd9XHJcbiAgICAgICAgICB7bGFzdD8uc3RhdHVzID09PSAnZmFpbGVkJyA/ICcg4oCUINC+0YjQuNCx0LrQsCcgOiAnJ31cclxuICAgICAgICAgIHtsYXN0Py5zdGF0dXMgPT09ICdydW5uaW5nJyA/ICcg4oCUINCy0YvQv9C+0LvQvdGP0LXRgtGB0Y8nIDogJyd9XHJcbiAgICAgICAgPC9oMz5cclxuICAgICAgICB7bGFzdD8uc3RhdHVzID09PSAnZmFpbGVkJyAmJiAhcmVzdWx0ID8gKFxyXG4gICAgICAgICAgPGRpdiBjbGFzc05hbWU9XCJzbW4tYm9keVwiPjxkaXYgY2xhc3NOYW1lPVwic21uLWFsZXJ0IGJhZFwiPntsYXN0LmVycm9yfTwvZGl2PjwvZGl2PlxyXG4gICAgICAgICkgOiBudWxsfVxyXG4gICAgICAgIHtzaG93blN0YXRzID8gPFJlc3VsdCBzdGF0cz17c2hvd25TdGF0c30gLz4gOiBudWxsfVxyXG4gICAgICAgIHshbGFzdCAmJiAhcmVzdWx0ID8gPGRpdiBjbGFzc05hbWU9XCJzbW4tYm9keSBtdXRlXCI+0JjQvNC/0L7RgNGC0L7QsiDQtdGJ0ZEg0L3QtSDQsdGL0LvQvi48L2Rpdj4gOiBudWxsfVxyXG4gICAgICA8L2Rpdj5cclxuICAgIDwvZGl2PlxyXG4gIClcclxufVxyXG5cclxuZXhwb3J0IGRlZmF1bHQgTnV0cml0aW9uSW1wb3J0XHJcbiIsImltcG9ydCBSZWFjdCwgeyB1c2VTdGF0ZSB9IGZyb20gJ3JlYWN0J1xyXG5pbXBvcnQgeyBBcGlDbGllbnQgfSBmcm9tICdhZG1pbmpzJ1xyXG5cclxuLy8gwqvQn9C+0LTRgdC60LDQt9C60LjCuyBsaXN0OiBzd2l0Y2ggaW4gdGhlIMKr0JDQutGC0LjQstC90LDCuyBjb2x1bW4uIFBvc3RzIHRoZSB3YW50ZWQgc3RhdGUgdG8gdGhlXHJcbi8vIGhpZGRlbiBgdG9nZ2xlRW5hYmxlZGAgcmVjb3JkIGFjdGlvbiAoc3VnZ2VzdGlvbnMucmVzb3VyY2UudHMpLlxyXG5cclxuY29uc3QgYXBpID0gbmV3IEFwaUNsaWVudCgpXHJcblxyXG5jb25zdCBpc09uID0gKHY6IHVua25vd24pID0+IHYgPT09IHRydWUgfHwgdiA9PT0gJ3RydWUnXHJcblxyXG5jb25zdCBFbmFibGVkVG9nZ2xlID0gKHsgcmVjb3JkLCByZXNvdXJjZSwgcHJvcGVydHkgfTogYW55KSA9PiB7XHJcbiAgY29uc3QgW2VuYWJsZWQsIHNldEVuYWJsZWRdID0gdXNlU3RhdGU8Ym9vbGVhbj4oaXNPbihyZWNvcmQ/LnBhcmFtcz8uW3Byb3BlcnR5LnBhdGhdKSlcclxuICBjb25zdCBbYnVzeSwgc2V0QnVzeV0gPSB1c2VTdGF0ZShmYWxzZSlcclxuICBjb25zdCBbZXJyb3IsIHNldEVycm9yXSA9IHVzZVN0YXRlPHN0cmluZyB8IG51bGw+KG51bGwpXHJcblxyXG4gIGNvbnN0IHRvZ2dsZSA9IGFzeW5jIChldmVudDogUmVhY3QuTW91c2VFdmVudCkgPT4ge1xyXG4gICAgLy8gVGhlIHJvdyBpdHNlbGYgb3BlbnMgdGhlIHJlY29yZCBvbiBjbGljay5cclxuICAgIGV2ZW50LnN0b3BQcm9wYWdhdGlvbigpXHJcbiAgICBldmVudC5wcmV2ZW50RGVmYXVsdCgpXHJcbiAgICBpZiAoYnVzeSB8fCAhcmVjb3JkPy5pZCkgcmV0dXJuXHJcbiAgICBjb25zdCBuZXh0ID0gIWVuYWJsZWRcclxuICAgIHNldEJ1c3kodHJ1ZSlcclxuICAgIHNldEVycm9yKG51bGwpXHJcbiAgICBzZXRFbmFibGVkKG5leHQpXHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGFwaS5yZWNvcmRBY3Rpb24oe1xyXG4gICAgICAgIHJlc291cmNlSWQ6IHJlc291cmNlLmlkLFxyXG4gICAgICAgIHJlY29yZElkOiByZWNvcmQuaWQsXHJcbiAgICAgICAgYWN0aW9uTmFtZTogJ3RvZ2dsZUVuYWJsZWQnLFxyXG4gICAgICAgIGRhdGE6IHsgZW5hYmxlZDogU3RyaW5nKG5leHQpIH0sXHJcbiAgICAgIH0pXHJcbiAgICAgIGNvbnN0IHNhdmVkID0gcmVzcG9uc2U/LmRhdGE/LnJlY29yZD8ucGFyYW1zPy5bcHJvcGVydHkucGF0aF1cclxuICAgICAgaWYgKHNhdmVkICE9PSB1bmRlZmluZWQpIHNldEVuYWJsZWQoaXNPbihzYXZlZCkpXHJcbiAgICB9IGNhdGNoIChlcnI6IGFueSkge1xyXG4gICAgICBzZXRFbmFibGVkKCFuZXh0KVxyXG4gICAgICBzZXRFcnJvcihlcnI/LnJlc3BvbnNlPy5kYXRhPy5tZXNzYWdlID8/IGVycj8ubWVzc2FnZSA/PyAn0J3QtSDRg9C00LDQu9C+0YHRjCDRgdC+0YXRgNCw0L3QuNGC0YwnKVxyXG4gICAgfSBmaW5hbGx5IHtcclxuICAgICAgc2V0QnVzeShmYWxzZSlcclxuICAgIH1cclxuICB9XHJcblxyXG4gIGNvbnN0IGxhYmVsID0gZW5hYmxlZCA/ICfQktC60LvRjtGH0LXQvdCwJyA6ICfQktGL0LrQu9GO0YfQtdC90LAnXHJcblxyXG4gIHJldHVybiAoXHJcbiAgICA8c3BhbiBzdHlsZT17eyBkaXNwbGF5OiAnaW5saW5lLWZsZXgnLCBhbGlnbkl0ZW1zOiAnY2VudGVyJywgZ2FwOiA4IH19PlxyXG4gICAgICA8YnV0dG9uXHJcbiAgICAgICAgdHlwZT1cImJ1dHRvblwiXHJcbiAgICAgICAgcm9sZT1cInN3aXRjaFwiXHJcbiAgICAgICAgYXJpYS1jaGVja2VkPXtlbmFibGVkfVxyXG4gICAgICAgIGFyaWEtbGFiZWw9e2Ake2xhYmVsfTogJHtyZWNvcmQ/LnBhcmFtcz8udGl0bGUgPz8gJyd9YH1cclxuICAgICAgICB0aXRsZT17ZXJyb3IgPz8gKGVuYWJsZWQgPyAn0JLRi9C60LvRjtGH0LjRgtGMINC/0L7QtNGB0LrQsNC30LrRgycgOiAn0JLQutC70Y7Rh9C40YLRjCDQv9C+0LTRgdC60LDQt9C60YMnKX1cclxuICAgICAgICBkaXNhYmxlZD17YnVzeX1cclxuICAgICAgICBvbkNsaWNrPXt0b2dnbGV9XHJcbiAgICAgICAgc3R5bGU9e3tcclxuICAgICAgICAgIHBvc2l0aW9uOiAncmVsYXRpdmUnLFxyXG4gICAgICAgICAgd2lkdGg6IDQwLFxyXG4gICAgICAgICAgaGVpZ2h0OiAyMixcclxuICAgICAgICAgIHBhZGRpbmc6IDAsXHJcbiAgICAgICAgICBib3JkZXI6ICdub25lJyxcclxuICAgICAgICAgIGJvcmRlclJhZGl1czogMTEsXHJcbiAgICAgICAgICBiYWNrZ3JvdW5kOiBlcnJvciA/ICcjYzIwMDEyJyA6IGVuYWJsZWQgPyAnIzMwNDBkNicgOiAnI2M0YzRkNCcsXHJcbiAgICAgICAgICBjdXJzb3I6IGJ1c3kgPyAncHJvZ3Jlc3MnIDogJ3BvaW50ZXInLFxyXG4gICAgICAgICAgb3BhY2l0eTogYnVzeSA/IDAuNyA6IDEsXHJcbiAgICAgICAgICB0cmFuc2l0aW9uOiAnYmFja2dyb3VuZCAuMTVzJyxcclxuICAgICAgICAgIGZsZXg6ICcwIDAgYXV0bycsXHJcbiAgICAgICAgfX1cclxuICAgICAgPlxyXG4gICAgICAgIDxzcGFuXHJcbiAgICAgICAgICBzdHlsZT17e1xyXG4gICAgICAgICAgICBwb3NpdGlvbjogJ2Fic29sdXRlJyxcclxuICAgICAgICAgICAgdG9wOiAzLFxyXG4gICAgICAgICAgICBsZWZ0OiBlbmFibGVkID8gMjEgOiAzLFxyXG4gICAgICAgICAgICB3aWR0aDogMTYsXHJcbiAgICAgICAgICAgIGhlaWdodDogMTYsXHJcbiAgICAgICAgICAgIGJvcmRlclJhZGl1czogJzUwJScsXHJcbiAgICAgICAgICAgIGJhY2tncm91bmQ6ICcjZmZmJyxcclxuICAgICAgICAgICAgYm94U2hhZG93OiAnMCAxcHggMnB4IHJnYmEoMCwwLDAsLjI1KScsXHJcbiAgICAgICAgICAgIHRyYW5zaXRpb246ICdsZWZ0IC4xNXMnLFxyXG4gICAgICAgICAgICBwb2ludGVyRXZlbnRzOiAnbm9uZScsXHJcbiAgICAgICAgICB9fVxyXG4gICAgICAgIC8+XHJcbiAgICAgIDwvYnV0dG9uPlxyXG4gICAgICA8c3BhbiBzdHlsZT17eyBmb250U2l6ZTogMTMsIGNvbG9yOiBlcnJvciA/ICcjYzIwMDEyJyA6ICcjNmM2YzhhJyB9fT5cclxuICAgICAgICB7ZXJyb3IgPyAn0J7RiNC40LHQutCwJyA6IGxhYmVsfVxyXG4gICAgICA8L3NwYW4+XHJcbiAgICA8L3NwYW4+XHJcbiAgKVxyXG59XHJcblxyXG5leHBvcnQgZGVmYXVsdCBFbmFibGVkVG9nZ2xlXHJcbiIsIkFkbWluSlMuVXNlckNvbXBvbmVudHMgPSB7fVxuaW1wb3J0IEltYWdlUHJldmlldyBmcm9tICcuLi9zcmMvbW9kdWxlcy9hZG1pbi9jb21wb25lbnRzL2ltYWdlLXByZXZpZXcnXG5BZG1pbkpTLlVzZXJDb21wb25lbnRzLkltYWdlUHJldmlldyA9IEltYWdlUHJldmlld1xuaW1wb3J0IEF0dHJpYnV0ZXNTaG93IGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvYXR0cmlidXRlcy1zaG93J1xuQWRtaW5KUy5Vc2VyQ29tcG9uZW50cy5BdHRyaWJ1dGVzU2hvdyA9IEF0dHJpYnV0ZXNTaG93XG5pbXBvcnQgSW5ncmVkaWVudHNTaG93IGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvaW5ncmVkaWVudHMtc2hvdydcbkFkbWluSlMuVXNlckNvbXBvbmVudHMuSW5ncmVkaWVudHNTaG93ID0gSW5ncmVkaWVudHNTaG93XG5pbXBvcnQgRGFzaGJvYXJkIGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvZGFzaGJvYXJkJ1xuQWRtaW5KUy5Vc2VyQ29tcG9uZW50cy5EYXNoYm9hcmQgPSBEYXNoYm9hcmRcbmltcG9ydCBOdXRyaXRpb25JbXBvcnQgZnJvbSAnLi4vc3JjL21vZHVsZXMvYWRtaW4vY29tcG9uZW50cy9udXRyaXRpb24taW1wb3J0J1xuQWRtaW5KUy5Vc2VyQ29tcG9uZW50cy5OdXRyaXRpb25JbXBvcnQgPSBOdXRyaXRpb25JbXBvcnRcbmltcG9ydCBFbmFibGVkVG9nZ2xlIGZyb20gJy4uL3NyYy9tb2R1bGVzL2FkbWluL2NvbXBvbmVudHMvZW5hYmxlZC10b2dnbGUnXG5BZG1pbkpTLlVzZXJDb21wb25lbnRzLkVuYWJsZWRUb2dnbGUgPSBFbmFibGVkVG9nZ2xlIl0sIm5hbWVzIjpbIkltYWdlUHJldmlldyIsInJlY29yZCIsInByb3BlcnR5IiwidXJsIiwicGFyYW1zIiwicGF0aCIsIlJlYWN0IiwiY3JlYXRlRWxlbWVudCIsInNyYyIsImFsdCIsInN0eWxlIiwibWF4V2lkdGgiLCJtYXhIZWlnaHQiLCJvYmplY3RGaXQiLCJkaXNwbGF5IiwiYm9yZGVyIiwiYm9yZGVyUmFkaXVzIiwibWFyZ2luVG9wIiwiQXR0cmlidXRlc1Nob3ciLCJwcmVmaXgiLCJpbmRpY2VzIiwiU2V0IiwiT2JqZWN0Iiwia2V5cyIsImZvckVhY2giLCJrZXkiLCJzdGFydHNXaXRoIiwiaWR4IiwicGFyc2VJbnQiLCJzbGljZSIsImxlbmd0aCIsInNwbGl0IiwiaXNOYU4iLCJhZGQiLCJhdHRycyIsIkFycmF5IiwiZnJvbSIsInNvcnQiLCJhIiwiYiIsIm1hcCIsImkiLCJpZCIsIm5hbWUiLCJmaWx0ZXIiLCJjb2xvciIsImZsZXhXcmFwIiwiZ2FwIiwiYXR0ciIsInBhZGRpbmciLCJiYWNrZ3JvdW5kIiwiZm9udFNpemUiLCJJbmdyZWRpZW50c1Nob3ciLCJyYXciLCJpdGVtcyIsInBhcnNlZCIsIkpTT04iLCJwYXJzZSIsImlzQXJyYXkiLCJ2Iiwiam9pbiIsImFwaSIsIkFwaUNsaWVudCIsIlJPT1QiLCJTVEFUVVMiLCJzdWNjZXNzIiwiZmFpbGVkIiwicGFydGlhbF9mYWlsZWQiLCJydW5uaW5nIiwic3RhbGUiLCJUT05FIiwib2siLCJ3YXJuIiwiYmFkIiwiaW5mbyIsIm11dGVkIiwiU1RBVFVTX1RPTkUiLCJDU1MiLCJkdCIsImlzbyIsIkRhdGUiLCJ0b0xvY2FsZVN0cmluZyIsImRheSIsIm1vbnRoIiwieWVhciIsImhvdXIiLCJtaW51dGUiLCJkdFNob3J0IiwiQ0lUWV9ST1dTIiwiYWdvIiwibWluIiwiTWF0aCIsInJvdW5kIiwibm93IiwiZ2V0VGltZSIsImgiLCJkdXJhdGlvbiIsIm1zIiwicyIsIm0iLCJmbG9vciIsIlN0cmluZyIsInBhZFN0YXJ0IiwiVGFnIiwic3RhdHVzIiwiYyIsImNsYXNzTmFtZSIsImpvYkxpbmsiLCJEYXNoYm9hcmQiLCJkYXRhIiwic2V0RGF0YSIsInVzZVN0YXRlIiwiZXJyb3IiLCJzZXRFcnJvciIsImxvYWRpbmciLCJzZXRMb2FkaW5nIiwiYnIiLCJzZXRCciIsInRhcmdldCIsInNldFRhcmdldCIsImZUeXBlIiwic2V0RlR5cGUiLCJmU3RhdHVzIiwic2V0RlN0YXR1cyIsImFsbENpdGllcyIsInNldEFsbENpdGllcyIsImxvYWQiLCJ1c2VDYWxsYmFjayIsImdldERhc2hib2FyZCIsInRoZW4iLCJyZXMiLCJjYXRjaCIsImUiLCJtZXNzYWdlIiwiZmluYWxseSIsInVzZUVmZmVjdCIsImhpc3RvcnkiLCJ1c2VNZW1vIiwiam9iVHlwZSIsInR5cGUiLCJvbkNsaWNrIiwiY2hhcnRNYXgiLCJtYXgiLCJjaGFydCIsInBhcnRpYWwiLCJoZWFkbGluZSIsImdlbmVyYXRlZEF0IiwidmFsdWUiLCJvbkNoYW5nZSIsImNpdHlPcHRpb25zIiwiZGlzYWJsZWQiLCJhbGVydHMiLCJyb2xlIiwiam9iSWQiLCJsYWJlbCIsInN0YXJ0ZWRBdCIsImhyZWYiLCJrcGlzIiwiayIsInRvbmUiLCJ1bmRlZmluZWQiLCJub3RlIiwiYmFyIiwid2lkdGgiLCJwY3QiLCJjaXRpZXMiLCJjb2xTcGFuIiwiaXNBY3RpdmUiLCJwb3NpdGlvbnMiLCJpbnZhbGlkIiwidW5hdmFpbGFibGUiLCJyYWdQY3QiLCJzaXRlUGFnZXMiLCJ3aGl0ZVNwYWNlIiwibGFzdEltcG9ydGVkIiwicHJldmVudERlZmF1bHQiLCJmcmVzaG5lc3MiLCJmIiwidGV4dEFsaWduIiwibGFzdFJ1bkF0IiwibGFzdFN0YXR1cyIsImxhc3RTdWNjZXNzQXQiLCJtYXJnaW5Cb3R0b20iLCJ0aXRsZSIsImhlaWdodCIsImpvYlR5cGVzIiwidCIsImVudHJpZXMiLCJsIiwiY2l0eSIsImR1cmF0aW9uTXMiLCJzdW1tYXJ5IiwiaGlzdG9yeVRvdGFsIiwiUkVTT1VSQ0UiLCJydURhdGUiLCJkIiwicmV2ZXJzZSIsImRhdGVGcm9tTmFtZSIsIm1hdGNoIiwiUkVBU09OUyIsIm5vX25hbWUiLCJub19udW1iZXJzIiwibm9fY29tcG9zaXRpb24iLCJjb21wb3NpdGlvbl9jdXQiLCJtYWNyb3Nfb3Zlcl8xMDBnIiwia2NhbF9vdmVyXzkwMCIsImtjYWxfbWlzbWF0Y2giLCJGaWciLCJMaXN0IiwicmVuZGVyIiwieCIsIlJlc3VsdCIsInN0YXRzIiwiRnJhZ21lbnQiLCJpbXBvcnRlZCIsInNraXBwZWQiLCJzdXNwaWNpb3VzIiwicHJvZHVjdHMiLCJleGFjdCIsImZ1enp5IiwidW5tYXRjaGVkIiwiZmlsZU5hbWUiLCJkb2N1bWVudERhdGUiLCJzb3VyY2UiLCJza2lwcGVkUm93cyIsInBhZ2UiLCJyZWFzb24iLCJzdXNwaWNpb3VzUm93cyIsImZ1enp5UGFpcnMiLCJwIiwicHJvZHVjdCIsIml0ZW0iLCJ1bm1hdGNoZWROYW1lcyIsIm4iLCJOdXRyaXRpb25JbXBvcnQiLCJzZXRTdGF0dXMiLCJsb2FkRXJyb3IiLCJzZXRMb2FkRXJyb3IiLCJmaWxlIiwic2V0RmlsZSIsImRhdGUiLCJzZXREYXRlIiwiYnVzeSIsInNldEJ1c3kiLCJzZXRNZXNzYWdlIiwicmVzdWx0Iiwic2V0UmVzdWx0IiwiaW5wdXRLZXkiLCJzZXRJbnB1dEtleSIsInJlc291cmNlQWN0aW9uIiwicmVzb3VyY2VJZCIsImFjdGlvbk5hbWUiLCJvbkZpbGUiLCJmaWxlcyIsInRvZGF5IiwidG9JU09TdHJpbmciLCJ0b29CaWciLCJzaXplIiwibWF4Qnl0ZXMiLCJjYW5TdWJtaXQiLCJzdWJtaXQiLCJjdXJyZW50Iiwid2luZG93IiwiY29uZmlybSIsInRleHQiLCJxcyIsIlVSTFNlYXJjaFBhcmFtcyIsImZldGNoIiwibWV0aG9kIiwiaGVhZGVycyIsImJvZHkiLCJjcmVkZW50aWFscyIsImpzb24iLCJsYXN0IiwibGFzdEpvYiIsInNob3duU3RhdHMiLCJpbmNvbXBsZXRlIiwiaW1wb3J0ZWRBdCIsImdyaWRDb2x1bW4iLCJvdmVyZmxvd1dyYXAiLCJhY2NlcHQiLCJmaW5pc2hlZEF0IiwiaXNPbiIsIkVuYWJsZWRUb2dnbGUiLCJyZXNvdXJjZSIsImVuYWJsZWQiLCJzZXRFbmFibGVkIiwidG9nZ2xlIiwiZXZlbnQiLCJzdG9wUHJvcGFnYXRpb24iLCJuZXh0IiwicmVzcG9uc2UiLCJyZWNvcmRBY3Rpb24iLCJyZWNvcmRJZCIsInNhdmVkIiwiZXJyIiwiYWxpZ25JdGVtcyIsInBvc2l0aW9uIiwiY3Vyc29yIiwib3BhY2l0eSIsInRyYW5zaXRpb24iLCJmbGV4IiwidG9wIiwibGVmdCIsImJveFNoYWRvdyIsInBvaW50ZXJFdmVudHMiLCJBZG1pbkpTIiwiVXNlckNvbXBvbmVudHMiXSwibWFwcGluZ3MiOiI7Ozs7Ozs7RUFFQSxNQUFNQSxZQUFZLEdBQUdBLENBQUM7SUFBRUMsTUFBTTtFQUFFQyxFQUFBQTtFQUFjLENBQUMsS0FBSztJQUNsRCxNQUFNQyxHQUFHLEdBQUdGLE1BQU0sRUFBRUcsTUFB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
