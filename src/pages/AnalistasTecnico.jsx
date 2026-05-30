import React, { useState, useEffect } from 'react'
import axios from 'axios'
import { PageHeader, Card, CardHeader } from '../components/UI'

const API = 'http://localhost:5000'

const PERIOD_LABEL = { '0m': 'Mes actual', '-1m': 'Hace 1 mes', '-2m': 'Hace 2 meses' }

const CATEGORIES = [
  { key: 'strong_buy',  label: 'Strong Buy',  color: 'var(--green)' },
  { key: 'buy',         label: 'Buy',         color: '#4ade80'       },
  { key: 'hold',        label: 'Hold',        color: 'var(--amber)'  },
  { key: 'sell',        label: 'Sell',        color: 'var(--red)'    },
  { key: 'strong_sell', label: 'Strong Sell', color: '#dc2626'       },
]

function DonutChart({ data }) {
  const total = CATEGORIES.reduce((s, c) => s + (data[c.key] || 0), 0)
  const buyPct = total > 0
    ? Math.round(((data.strong_buy || 0) + (data.buy || 0)) / total * 100)
    : 0

  const r = 30
  const circ = 2 * Math.PI * r
  let offset = 0
  const slices = CATEGORIES.map(c => {
    const pct = total > 0 ? (data[c.key] || 0) / total : 0
    const dash = pct * circ
    const slice = { ...c, dash, offset, pct }
    offset += dash
    return slice
  })

  return (
    <svg width="80" height="80" viewBox="0 0 80 80">
      <circle cx="40" cy="40" r={r} fill="none" stroke="var(--bg3)" strokeWidth="10"/>
      {slices.map(s => s.dash > 0 && (
        <circle key={s.key} cx="40" cy="40" r={r} fill="none"
          stroke={s.color} strokeWidth="10"
          strokeDasharray={`${s.dash} ${circ - s.dash}`}
          strokeDashoffset={circ / 4 - s.offset}
          transform="rotate(-90 40 40)"
        />
      ))}
      <text x="40" y="36" textAnchor="middle" fontSize="14" fontFamily="monospace" fontWeight="300" fill="var(--t1)">{buyPct}%</text>
      <text x="40" y="48" textAnchor="middle" fontSize="8" fontFamily="system-ui" fill="var(--t3)">compra</text>
    </svg>
  )
}

export default function AnalistasTecnico() {
  const [tickers, setTickers] = useState([])
  const [ticker, setTicker]   = useState(null)
  const [summary, setSummary] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    axios.get(`${API}/api/portfolio/symbols`)
      .then(res => {
        const active = res.data.filter(s => s.active).map(s => s.ticker)
        setTickers(active)
        if (active.length > 0) setTicker(active[0])
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!ticker) return
    setLoading(true)
    setSummary([])
    axios.get(`${API}/api/analyst/recommendations-local/${ticker}`)
      .then(res => setSummary(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [ticker])

  const current = summary.find(r => r.period === '0m') || null
  const fetchedAt = summary.length > 0 ? summary[0].fetched_at : null

  return (
    <>
      <PageHeader title="Analistas · Análisis técnico" sub="Resumen de recomendaciones guardado en base de datos">
        <select
          value={ticker ?? ''}
          onChange={e => setTicker(e.target.value)}
          style={{
            background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:8,
            color:'var(--t1)', fontSize:13, fontFamily:'var(--mono)', fontWeight:500,
            padding:'5px 12px', cursor:'pointer', outline:'none',
          }}
        >
          {tickers.length === 0
            ? <option disabled value=''>Sin símbolos activos</option>
            : tickers.map(t => <option key={t} value={t}>{t}</option>)
          }
        </select>
      </PageHeader>

      {loading && (
        <div style={{ color:'var(--t3)', fontSize:13, padding:'20px 0' }}>Cargando…</div>
      )}

      {!loading && summary.length === 0 && (
        <div style={{ background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:10, padding:'18px 20px', fontSize:13, color:'var(--t3)' }}>
          Sin datos para <span style={{ color:'var(--t2)', fontFamily:'var(--mono)' }}>{ticker}</span>.
          Descarga datos OHLCV en <strong>Descargar datos</strong> para guardar las recomendaciones.
        </div>
      )}

      {!loading && summary.length > 0 && (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>

          {/* Mes actual — donut + barras */}
          {current && (
            <Card>
              <CardHeader
                title="Recomendaciones · Mes actual"
                sub="recommendations_summary · 0m"
                action={fetchedAt && (
                  <span style={{ fontSize:10, color:'var(--t3)' }}>
                    {new Date(fetchedAt).toLocaleDateString('es-ES')}
                  </span>
                )}
              />
              <div style={{ display:'grid', gridTemplateColumns:'auto 1fr', gap:16, alignItems:'center' }}>
                <DonutChart data={current} />
                <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
                  {CATEGORIES.map(({ key, label, color }) => {
                    const total = CATEGORIES.reduce((s, c) => s + (current[c.key] || 0), 0)
                    const count = current[key] || 0
                    const pct   = total > 0 ? Math.round(count / total * 100) : 0
                    return (
                      <div key={key} style={{ display:'flex', alignItems:'center', gap:8, fontSize:12 }}>
                        <span style={{ width:80, color:'var(--t3)' }}>{label}</span>
                        <div style={{ flex:1, height:6, background:'var(--bg3)', borderRadius:3, overflow:'hidden' }}>
                          <div style={{ height:'100%', width:`${pct}%`, background:color, borderRadius:3 }}/>
                        </div>
                        <span style={{ width:22, textAlign:'right', fontFamily:'var(--mono)', fontSize:11, color:'var(--t2)' }}>{count}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </Card>
          )}

          {/* Tabla comparativa por periodo */}
          <Card>
            <CardHeader title="Evolución mensual" sub="últimos 3 meses" />
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
              <thead>
                <tr>
                  <th style={thStyle}>Categoría</th>
                  {summary.map(r => (
                    <th key={r.period} style={{ ...thStyle, textAlign:'right' }}>
                      {PERIOD_LABEL[r.period] ?? r.period}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CATEGORIES.map(({ key, label, color }) => (
                  <tr key={key}>
                    <td style={{ ...tdStyle, color }}>{label}</td>
                    {summary.map(r => (
                      <td key={r.period} style={{ ...tdStyle, textAlign:'right', fontFamily:'var(--mono)', color }}>
                        {r[key] ?? 0}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td style={{ ...tdStyle, color:'var(--t3)', borderBottom:'none' }}>Total</td>
                  {summary.map(r => {
                    const tot = CATEGORIES.reduce((s, c) => s + (r[c.key] || 0), 0)
                    return (
                      <td key={r.period} style={{ ...tdStyle, textAlign:'right', fontFamily:'var(--mono)', color:'var(--t2)', borderBottom:'none' }}>
                        {tot}
                      </td>
                    )
                  })}
                </tr>
              </tbody>
            </table>
          </Card>

        </div>
      )}
    </>
  )
}

const thStyle = {
  textAlign:'left', padding:'0 8px 8px', color:'var(--t3)',
  fontWeight:500, fontSize:10, textTransform:'uppercase',
  letterSpacing:'.06em', borderBottom:'1px solid var(--border)',
}
const tdStyle = {
  padding:'7px 8px', borderBottom:'1px solid var(--border)', color:'var(--t2)',
}
