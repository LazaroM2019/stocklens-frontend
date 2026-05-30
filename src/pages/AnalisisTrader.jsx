import React, { useState, useEffect } from 'react'
import axios from 'axios'
import { PageHeader, Card } from '../components/UI'

const API = 'http://localhost:5000'

// ── helpers ────────────────────────────────────────────────────────────────────
const fmt  = (v, d = 2) => v >= 0 ? `+$${v.toFixed(d)}` : `-$${Math.abs(v).toFixed(d)}`
const clr  = v => v >= 0 ? 'var(--green)' : 'var(--red)'

// ── Semaforo ───────────────────────────────────────────────────────────────────
const SEMAFORO = {
  rentable:    { color: '#22d197', bg: '#22d19718', border: '#22d19744', icon: '●', label: 'Rentable',    desc: 'EV positivo y Profit Factor > 1.2 — tienes una ventaja estadistica real.' },
  breakeven:   { color: '#fbbf24', bg: '#fbbf2418', border: '#fbbf2444', icon: '●', label: 'Break-even',  desc: 'Ganas lo mismo que pierdes. Reducir el tamano de las perdidas te volveria rentable.' },
  no_rentable: { color: '#ff5c7a', bg: '#ff5c7a18', border: '#ff5c7a44', icon: '●', label: 'No rentable', desc: 'EV negativo. Cada operacion destruye capital en promedio.' },
}

// ── Radar SVG ──────────────────────────────────────────────────────────────────
const AXES  = [
  { key: 'win_pct',         label: 'Win %' },
  { key: 'profit_factor',   label: 'Profit factor' },
  { key: 'avg_win_loss',    label: 'Avg win/loss' },
  { key: 'recovery_factor', label: 'Recovery factor' },
  { key: 'max_drawdown',    label: 'Max drawdown' },
  { key: 'consistency',     label: 'Consistency' },
]
const N = AXES.length, CX = 180, CY = 180, R = 120, GRIDS = [0.25, 0.5, 0.75, 1]
const ang = i => -Math.PI / 2 + (2 * Math.PI * i) / N
const pt  = (i, r) => [CX + r * Math.cos(ang(i)), CY + r * Math.sin(ang(i))]
const poly = vs => vs.map((v, i) => pt(i, v * R)).map(([x, y]) => `${x},${y}`).join(' ')

function RadarChart({ data }) {
  const values = AXES.map(a => Math.max(0, Math.min(1, data[a.key] ?? 0)))
  return (
    <svg viewBox="0 0 360 360" width="100%" style={{ maxWidth: 340, margin: '0 auto', display: 'block' }}>
      {GRIDS.map(g => <polygon key={g} points={poly(Array(N).fill(g))} fill="none" stroke="rgba(124,58,237,0.15)" strokeWidth="1" />)}
      {AXES.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={CX} y1={CY} x2={x} y2={y} stroke="rgba(124,58,237,0.2)" strokeWidth="1" /> })}
      <polygon points={poly(values)} fill="rgba(124,58,237,0.22)" stroke="#7c3aed" strokeWidth="1.8" strokeLinejoin="round" />
      {values.map((v, i) => { const [x, y] = pt(i, v * R); return <circle key={i} cx={x} cy={y} r="4" fill="#fff" stroke="#7c3aed" strokeWidth="1.8" /> })}
      {AXES.map((ax, i) => {
        const [x, y] = pt(i, R + 28)
        const ta = x < CX - 4 ? 'end' : x > CX + 4 ? 'start' : 'middle'
        return <text key={i} x={x} y={y + 4} textAnchor={ta} fontSize="11" fill="#9ca3af" fontFamily="system-ui">{ax.label}</text>
      })}
    </svg>
  )
}

// ── Score ring ─────────────────────────────────────────────────────────────────
function ScoreRing({ score }) {
  const r = 36, sw = 7, circ = 2 * Math.PI * r
  const color = score >= 70 ? '#22d197' : score >= 45 ? '#fbbf24' : '#ff5c7a'
  return (
    <svg width="90" height="90" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={sw} />
      <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth={sw}
        strokeDasharray={`${(score / 100) * circ} ${circ}`} strokeLinecap="round"
        transform="rotate(-90 50 50)" />
      <text x="50" y="46" textAnchor="middle" fontSize="17" fontWeight="700" fill={color} fontFamily="monospace">{Math.round(score)}</text>
      <text x="50" y="59" textAnchor="middle" fontSize="9" fill="#6b7280" fontFamily="monospace">/ 100</text>
    </svg>
  )
}

// ── EV Gauge ───────────────────────────────────────────────────────────────────
function EVGauge({ ev, breakeven, winPct }) {
  const s = SEMAFORO[ev > 5 ? 'rentable' : ev >= -5 ? 'breakeven' : 'no_rentable']
  const gap = winPct - breakeven
  return (
    <div style={{ background: s.bg, border: `1px solid ${s.border}`, borderRadius: 10, padding: '16px 18px' }}>
      <div style={{ fontSize: 10, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>Expected Value por operacion</div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 32, fontWeight: 800, color: s.color, lineHeight: 1, marginBottom: 6 }}>
        {ev >= 0 ? '+' : ''}{ev >= 0 ? '$' : '-$'}{Math.abs(ev).toFixed(2)}
      </div>
      <div style={{ fontSize: 12, color: 'var(--t2)', marginBottom: 12 }}>por operacion cerrada en promedio</div>

      {/* Win rate vs break-even bar */}
      <div style={{ fontSize: 10, color: 'var(--t3)', marginBottom: 6 }}>
        Win rate actual <strong style={{ color: 'var(--t1)', fontFamily: 'var(--mono)' }}>{winPct.toFixed(1)}%</strong>
        {' '}vs break-even necesario <strong style={{ color: 'var(--t1)', fontFamily: 'var(--mono)' }}>{breakeven.toFixed(1)}%</strong>
        {' '}→ margen <strong style={{ color: gap >= 0 ? '#22d197' : '#ff5c7a', fontFamily: 'var(--mono)' }}>{gap >= 0 ? '+' : ''}{gap.toFixed(1)}pp</strong>
      </div>
      <div style={{ height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 4, position: 'relative', overflow: 'hidden' }}>
        {/* break-even marker */}
        <div style={{ position: 'absolute', left: `${breakeven}%`, top: 0, bottom: 0, width: 2, background: '#fbbf24', zIndex: 2 }} />
        {/* actual win rate fill */}
        <div style={{ height: '100%', width: `${winPct}%`, background: s.color, borderRadius: 4, opacity: 0.7 }} />
      </div>
    </div>
  )
}

// ── Equity curve + rolling win rate ────────────────────────────────────────────
function EquityChart({ equity, winSeq }) {
  if (!equity || equity.length < 2) return null
  const W = 600, H = 110, P = 10
  const eMin = Math.min(...equity), eMax = Math.max(...equity), eRange = eMax - eMin || 1
  const xs  = equity.map((_, i) => P + (i / (equity.length - 1)) * (W - P * 2))
  const eys = equity.map(v => H - P - ((v - eMin) / eRange) * (H - P * 2))
  const eLine = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x},${eys[i]}`).join(' ')
  const eFill = `${eLine} L${xs[xs.length-1]},${H} L${xs[0]},${H} Z`
  const eColor = equity[equity.length-1] >= 0 ? '#22d197' : '#ff5c7a'

  // Rolling win rate (window=20)
  const W2 = 20
  const rolling = winSeq.map((_, i) => {
    if (i < W2 - 1) return null
    const slice = winSeq.slice(i - W2 + 1, i + 1)
    return slice.reduce((a, b) => a + b, 0) / W2
  }).filter(v => v !== null)
  const rOffset = winSeq.length - rolling.length
  const rys = rolling.map(v => P + (1 - v) * (H - P * 2))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
      <defs>
        <linearGradient id="eq-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={eColor} stopOpacity="0.2" />
          <stop offset="100%" stopColor={eColor} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {/* zero line */}
      {eMin < 0 && eMax > 0 && (
        <line x1={P} y1={H - P - ((0 - eMin) / eRange) * (H - P * 2)}
              x2={W - P} y2={H - P - ((0 - eMin) / eRange) * (H - P * 2)}
              stroke="rgba(255,255,255,0.1)" strokeWidth="1" strokeDasharray="4 4" />
      )}
      <path d={eFill} fill="url(#eq-g)" />
      <path d={eLine} fill="none" stroke={eColor} strokeWidth="1.5" strokeLinejoin="round" />
      {/* rolling win rate */}
      {rolling.length > 1 && (
        <polyline
          points={rolling.map((v, i) => `${xs[i + rOffset]},${rys[i]}`).join(' ')}
          fill="none" stroke="#7c3aed" strokeWidth="1" strokeDasharray="3 2" opacity="0.7"
        />
      )}
    </svg>
  )
}

// ── P&L Histogram ──────────────────────────────────────────────────────────────
function Histogram({ data }) {
  if (!data?.length) return null
  const maxCount = Math.max(...data.map(b => b.count), 1)
  const W = 600, H = 80
  const bw = W / data.length
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
      {data.map((bin, i) => {
        const h = (bin.count / maxCount) * (H - 10)
        return (
          <g key={i}>
            <rect x={i * bw + 1} y={H - h - 4} width={bw - 2} height={h}
              fill={bin.win ? 'rgba(34,209,151,0.55)' : 'rgba(255,92,122,0.55)'} rx="1" />
            {bin.count > 0 && h > 14 && (
              <text x={i * bw + bw / 2} y={H - h + 8} textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.7)" fontFamily="monospace">{bin.count}</text>
            )}
          </g>
        )
      })}
      {/* zero line */}
      {data.some(b => !b.win) && data.some(b => b.win) && (() => {
        const zi = data.findIndex(b => b.win)
        return <line x1={zi * bw} y1={0} x2={zi * bw} y2={H} stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 2" />
      })()}
    </svg>
  )
}

// ── Monthly bar chart ──────────────────────────────────────────────────────────
function MonthlyChart({ data }) {
  if (!data?.length) return null
  const vals = data.map(d => d.pnl)
  const maxAbs = Math.max(...vals.map(Math.abs), 1)
  const W = 600, H = 80, bw = W / data.length
  const mid = H / 2
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
      <line x1={0} y1={mid} x2={W} y2={mid} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
      {data.map((d, i) => {
        const h = Math.abs(d.pnl) / maxAbs * (mid - 6)
        const y = d.pnl >= 0 ? mid - h : mid
        return (
          <g key={i}>
            <rect x={i * bw + 1} y={y} width={bw - 2} height={h}
              fill={d.pnl >= 0 ? 'rgba(34,209,151,0.6)' : 'rgba(255,92,122,0.6)'} rx="1" />
          </g>
        )
      })}
    </svg>
  )
}

// ── Stat card ──────────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, good }) {
  const c = good === undefined ? 'var(--t1)' : good ? 'var(--green)' : 'var(--red)'
  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '11px 14px' }}>
      <div style={{ fontSize: 10, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>{label}</div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 17, fontWeight: 700, color: c, lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 3 }}>{sub}</div>}
    </div>
  )
}

const PERIODS = [
  { key: '1m',  label: '1 mes' },
  { key: '2m',  label: '2 meses' },
  { key: '3m',  label: '3 meses' },
  { key: '6m',  label: '6 meses' },
  { key: '1y',  label: '1 año' },
  { key: '2y',  label: '2 años' },
  { key: 'all', label: 'Todo' },
]

// ── Main ───────────────────────────────────────────────────────────────────────
export default function AnalisisTrader() {
  const [stats,  setStats]  = useState(null)
  const [status, setStatus] = useState('loading')
  const [period, setPeriod] = useState('all')

  useEffect(() => {
    setStatus('loading')
    setStats(null)
    axios.get(`${API}/api/trader/stats`, { params: { period } })
      .then(r => { setStats(r.data); setStatus('ok') })
      .catch(err => setStatus(err.response?.status === 404 ? 'no_data' : 'error'))
  }, [period])

  const s     = stats
  const sem   = s ? SEMAFORO[s.semaforo] : null
  const score = s ? Math.round(Object.values(s.normalized).reduce((a, b) => a + b, 0) / 6 * 100) : 0

  return (
    <>
      <PageHeader title="Analisis del Trader" sub={s ? `${s.total_trades} operaciones cerradas · periodo: ${PERIODS.find(p => p.key === period)?.label}` : 'Calculando...'}>
        <div style={{ display: 'flex', gap: 4 }}>
          {PERIODS.map(p => (
            <button key={p.key} onClick={() => setPeriod(p.key)} style={{
              background: period === p.key ? 'var(--accent)' : 'var(--bg2)',
              color: period === p.key ? '#fff' : 'var(--t3)',
              border: '1px solid var(--border)', borderRadius: 6,
              padding: '4px 10px', fontSize: 12, fontFamily: 'var(--mono)', cursor: 'pointer',
            }}>{p.label}</button>
          ))}
        </div>
      </PageHeader>

      {status === 'loading' && <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px', fontSize: 13, color: 'var(--t2)' }}>Calculando estadisticas...</div>}
      {status === 'no_data' && <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px', fontSize: 13, color: 'var(--t3)' }}>Sin operaciones en este periodo.</div>}
      {status === 'error'   && <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px', fontSize: 13, color: 'var(--red)' }}>Error al cargar las estadisticas.</div>}

      {status !== 'ok' || !s ? null : <>

      {/* ── SEMAFORO ── */}
      <div style={{
        background: sem.bg, border: `1px solid ${sem.border}`, borderRadius: 10,
        padding: '14px 20px', marginBottom: 14,
        display: 'flex', alignItems: 'center', gap: 14,
      }}>
        <div style={{ width: 14, height: 14, borderRadius: '50%', background: sem.color, flexShrink: 0, boxShadow: `0 0 8px ${sem.color}` }} />
        <div>
          <span style={{ fontSize: 14, fontWeight: 700, color: sem.color }}>{sem.label}</span>
          <span style={{ fontSize: 12, color: 'var(--t3)', marginLeft: 12 }}>{sem.desc}</span>
        </div>
      </div>

      {/* ── ROW 1: Radar + EV + Score ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 14, marginBottom: 14 }}>
        <Card>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--t3)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.05em' }}>Perfil de Rendimiento</div>
          <RadarChart data={s.normalized} />
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* EV gauge */}
          <EVGauge ev={s.ev_per_trade} breakeven={s.breakeven_wr} winPct={s.win_pct} />

          {/* Score + resumen */}
          <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 18 }}>
            <ScoreRing score={score} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <div><div style={{ fontSize: 10, color: 'var(--t3)' }}>Trades</div><div style={{ fontFamily: 'var(--mono)', fontSize: 16, fontWeight: 700, color: 'var(--t1)' }}>{s.total_trades}</div></div>
                <div><div style={{ fontSize: 10, color: 'var(--t3)' }}>Ganadoras</div><div style={{ fontFamily: 'var(--mono)', fontSize: 16, fontWeight: 700, color: 'var(--green)' }}>{s.wins}</div></div>
                <div><div style={{ fontSize: 10, color: 'var(--t3)' }}>Perdedoras</div><div style={{ fontFamily: 'var(--mono)', fontSize: 16, fontWeight: 700, color: 'var(--red)' }}>{s.losses}</div></div>
                <div><div style={{ fontSize: 10, color: 'var(--t3)' }}>P&L neto</div><div style={{ fontFamily: 'var(--mono)', fontSize: 16, fontWeight: 700, color: clr(s.net_profit) }}>{fmt(s.net_profit)}</div></div>
                <div><div style={{ fontSize: 10, color: 'var(--t3)' }}>R multiple</div><div style={{ fontFamily: 'var(--mono)', fontSize: 16, fontWeight: 700, color: s.r_multiple >= 1 ? 'var(--green)' : 'var(--red)' }}>{s.r_multiple.toFixed(2)}R</div></div>
                <div><div style={{ fontSize: 10, color: 'var(--t3)' }}>Consistency</div><div style={{ fontFamily: 'var(--mono)', fontSize: 16, fontWeight: 700, color: 'var(--t1)' }}>{s.consistency.toFixed(0)}%</div></div>
              </div>
            </div>
          </div>

          {/* Stat cards 3x2 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            <StatCard label="Win %" value={`${s.win_pct.toFixed(1)}%`} sub={`break-even: ${s.breakeven_wr.toFixed(1)}%`} good={s.win_pct >= s.breakeven_wr} />
            <StatCard label="Profit factor" value={s.profit_factor >= 10 ? '10+' : s.profit_factor.toFixed(2)} sub={`$${s.gross_win.toFixed(0)} ganado / $${s.gross_loss.toFixed(0)} perdido`} good={s.profit_factor >= 1.5} />
            <StatCard label="Avg ganancia" value={`$${s.avg_win.toFixed(2)}`} sub="por trade ganador" good={true} />
            <StatCard label="Avg perdida" value={`$${s.avg_loss.toFixed(2)}`} sub="por trade perdedor" good={false} />
            <StatCard label="Mejor trade" value={`+$${s.best_trade.toFixed(2)}`} sub="max ganancia" good={true} />
            <StatCard label="Peor trade" value={`-$${Math.abs(s.worst_trade).toFixed(2)}`} sub="max perdida" good={false} />
          </div>
        </div>
      </div>

      {/* ── ROW 2: Equity + Rolling WR ── */}
      <Card style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t2)' }}>Curva de Equity · {s.total_trades} operaciones</div>
          <div style={{ display: 'flex', gap: 16, fontSize: 10, color: 'var(--t3)' }}>
            <span style={{ color: clr(s.net_profit), fontFamily: 'var(--mono)', fontWeight: 700, fontSize: 13 }}>{fmt(s.net_profit)}</span>
            <span>— — <span style={{ color: '#7c3aed' }}>Win rate 20op</span></span>
          </div>
        </div>
        <EquityChart equity={s.equity_curve} winSeq={s.win_sequence} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--t3)', marginTop: 4 }}>
          <span>Max drawdown: <strong style={{ fontFamily: 'var(--mono)', color: 'var(--red)' }}>-${s.max_drawdown.toFixed(2)}</strong></span>
          <span>Recovery factor: <strong style={{ fontFamily: 'var(--mono)', color: 'var(--t1)' }}>{s.recovery_factor.toFixed(2)}</strong></span>
        </div>
      </Card>

      {/* ── ROW 3: Histogram + Monthly ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
        <Card>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t2)', marginBottom: 4 }}>Distribucion de P&L</div>
          <div style={{ fontSize: 10, color: 'var(--t3)', marginBottom: 10 }}>
            <span style={{ color: '#22d197' }}>■ Ganancias</span>
            <span style={{ marginLeft: 12, color: '#ff5c7a' }}>■ Perdidas</span>
            <span style={{ marginLeft: 12, color: '#fbbf24' }}>| Cero</span>
          </div>
          <Histogram data={s.histogram} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--t3)', marginTop: 6 }}>
            <span>Peor: <strong style={{ color: 'var(--red)', fontFamily: 'var(--mono)' }}>-${Math.abs(s.worst_trade).toFixed(0)}</strong></span>
            <span>Mejor: <strong style={{ color: 'var(--green)', fontFamily: 'var(--mono)' }}>+${s.best_trade.toFixed(0)}</strong></span>
          </div>
        </Card>

        <Card>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t2)', marginBottom: 4 }}>P&L Mensual · {s.monthly_pnl.length} meses</div>
          <div style={{ fontSize: 10, color: 'var(--t3)', marginBottom: 10 }}>
            Meses positivos: <strong style={{ color: 'var(--green)' }}>{s.monthly_pnl.filter(m => m.pnl >= 0).length}</strong>
            {' · '}
            Meses negativos: <strong style={{ color: 'var(--red)' }}>{s.monthly_pnl.filter(m => m.pnl < 0).length}</strong>
          </div>
          <MonthlyChart data={s.monthly_pnl} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--t3)', marginTop: 6 }}>
            <span>Mejor mes: <strong style={{ color: 'var(--green)', fontFamily: 'var(--mono)' }}>+${Math.max(...s.monthly_pnl.map(m => m.pnl)).toFixed(0)}</strong></span>
            <span>Peor mes: <strong style={{ color: 'var(--red)', fontFamily: 'var(--mono)' }}>-${Math.abs(Math.min(...s.monthly_pnl.map(m => m.pnl))).toFixed(0)}</strong></span>
          </div>
        </Card>
      </div>

      {/* ── ROW 4: P&L por ticker ── */}
      <Card style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t2)', marginBottom: 12 }}>P&L por Ticker · {s.by_ticker.length} simbolos operados</div>
        <div style={{ maxHeight: 300, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--bg2)' }}>
              <tr>
                {['Ticker', 'P&L neto', 'Trades', 'Win %', 'Barra'].map(h => (
                  <th key={h} style={{ padding: '6px 12px', color: 'var(--t3)', fontWeight: 400, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.by_ticker.map(t => {
                const wr = t.trades ? (t.wins / t.trades * 100).toFixed(0) : 0
                const maxPnl = Math.max(...s.by_ticker.map(x => Math.abs(x.pnl)), 1)
                const barW = Math.abs(t.pnl) / maxPnl * 100
                return (
                  <tr key={t.ticker} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '7px 12px', fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--t1)' }}>{t.ticker}</td>
                    <td style={{ padding: '7px 12px', fontFamily: 'var(--mono)', fontWeight: 700, color: clr(t.pnl) }}>{fmt(t.pnl)}</td>
                    <td style={{ padding: '7px 12px', color: 'var(--t3)' }}>{t.trades}</td>
                    <td style={{ padding: '7px 12px', color: parseInt(wr) >= 50 ? 'var(--green)' : 'var(--red)', fontFamily: 'var(--mono)' }}>{wr}%</td>
                    <td style={{ padding: '7px 12px' }}>
                      <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, width: 100 }}>
                        <div style={{ height: '100%', width: `${barW}%`, borderRadius: 3, background: t.pnl >= 0 ? '#22d197' : '#ff5c7a' }} />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ── ROW 5: Radar detail table ── */}
      <Card>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t2)', marginBottom: 12 }}>Detalle del Radar</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontFamily: 'var(--mono)' }}>
          <thead>
            <tr>{['Eje', 'Valor', 'Score (0-100)', 'Barra'].map(h => (
              <th key={h} style={{ padding: '6px 12px', color: 'var(--t3)', fontWeight: 400, textAlign: 'left', borderBottom: '1px solid var(--border)' }}>{h}</th>
            ))}</tr>
          </thead>
          <tbody>
            {[
              { label: 'Win %',           raw: `${s.win_pct.toFixed(1)}%`,       n: s.normalized.win_pct },
              { label: 'Profit factor',   raw: s.profit_factor.toFixed(2),        n: s.normalized.profit_factor },
              { label: 'Avg win/loss',    raw: `${s.avg_win_loss.toFixed(2)}x`,   n: s.normalized.avg_win_loss },
              { label: 'Recovery factor', raw: s.recovery_factor.toFixed(2),      n: s.normalized.recovery_factor },
              { label: 'Max drawdown',    raw: `$${s.max_drawdown.toFixed(2)}`,   n: s.normalized.max_drawdown },
              { label: 'Consistency',     raw: `${s.consistency.toFixed(1)}%`,    n: s.normalized.consistency },
            ].map(row => (
              <tr key={row.label} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '8px 12px', color: 'var(--t2)' }}>{row.label}</td>
                <td style={{ padding: '8px 12px', color: 'var(--t1)', fontWeight: 600 }}>{row.raw}</td>
                <td style={{ padding: '8px 12px', color: 'var(--t3)' }}>{(row.n * 100).toFixed(0)}</td>
                <td style={{ padding: '8px 12px' }}>
                  <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, width: 120 }}>
                    <div style={{ height: '100%', width: `${row.n * 100}%`, borderRadius: 3, background: row.n >= 0.7 ? '#22d197' : row.n >= 0.4 ? '#fbbf24' : '#ff5c7a' }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>}
    </>
  )
}
