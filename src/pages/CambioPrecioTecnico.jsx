import React, { useState, useEffect, useRef, useMemo } from 'react'
import axios from 'axios'
import { createChart, CrosshairMode } from 'lightweight-charts'
import { PageHeader, Card, CardHeader } from '../components/UI'

const API       = 'http://localhost:5000'
const INTERVALS = ['15m', '30m', '1h', '1d', '1wk']

const CUMUL_WINDOWS = [
  { label: '5d',   days: 5    },
  { label: '10d',  days: 10   },
  { label: '1m',   days: 22   },
  { label: '3m',   days: 66   },
  { label: 'Todo', days: null },
]

const CANDLES_PER_DAY = { '15m': 26, '30m': 13, '1h': 7, '1d': 1, '1wk': 0.2 }

// ── Buckets de distribución: simétricos, 0.5% de ancho ───────────────────────
const BUCKETS = [
  { label: '≤-3%',        test: v => v <= -3,              neg: true  },
  { label: '-3 a -2.5%',  test: v => v > -3   && v <= -2.5, neg: true  },
  { label: '-2.5 a -2%',  test: v => v > -2.5 && v <= -2,  neg: true  },
  { label: '-2 a -1.5%',  test: v => v > -2   && v <= -1.5, neg: true  },
  { label: '-1.5 a -1%',  test: v => v > -1.5 && v <= -1,  neg: true  },
  { label: '-1 a -0.5%',  test: v => v > -1   && v <= -0.5, neg: true  },
  { label: '-0.5 a  0%',  test: v => v > -0.5 && v <  0,   neg: true  },
  { label: '  0 a 0.5%',  test: v => v >= 0   && v <= 0.5, neg: false },
  { label: '0.5 a  1%',   test: v => v > 0.5  && v <= 1,   neg: false },
  { label: '  1 a 1.5%',  test: v => v > 1    && v <= 1.5, neg: false },
  { label: '1.5 a  2%',   test: v => v > 1.5  && v <= 2,   neg: false },
  { label: '  2 a 2.5%',  test: v => v > 2    && v <= 2.5, neg: false },
  { label: '2.5 a  3%',   test: v => v > 2.5  && v <= 3,   neg: false },
  { label: '≥3%',         test: v => v > 3,                neg: false },
]

function calcDistribution(slice) {
  const counts = new Array(BUCKETS.length).fill(0)
  for (const d of slice) {
    const idx = BUCKETS.findIndex(b => b.test(d.value))
    if (idx !== -1) counts[idx]++
    else if (d.value <= -3) counts[0]++
    else counts[BUCKETS.length - 1]++
  }
  const total = slice.length || 1
  return BUCKETS.map((b, i) => ({
    ...b,
    count: counts[i],
    pct:   +(counts[i] / total * 100).toFixed(1),
  }))
}

function daysToCandles(days, interval) {
  if (days == null) return null
  return Math.max(1, Math.round(days * (CANDLES_PER_DAY[interval] ?? 1)))
}

function toChartTime(timeStr, interval) {
  if (interval === '1d' || interval === '1wk') return timeStr.slice(0, 10)
  return Math.floor(new Date(timeStr).getTime() / 1000)
}

function calcDaily(candles) {
  const daily = []
  for (let i = 1; i < candles.length; i++) {
    const pct = ((candles[i].close - candles[i - 1].close) / candles[i - 1].close) * 100
    daily.push({ time: candles[i].time, value: +pct.toFixed(3) })
  }
  return daily
}

function calcCumul(candles, windowSize) {
  const slice = windowSize == null ? candles : candles.slice(-(windowSize + 1))
  if (slice.length < 2) return []
  const base = slice[0].close
  return slice.slice(1).map(c => ({
    time:  c.time,
    value: +((c.close - base) / base * 100).toFixed(3),
  }))
}

function calcStats(daily) {
  if (!daily.length) return null
  const vals  = daily.map(d => d.value)
  const avg   = vals.reduce((s, v) => s + v, 0) / vals.length
  const vol   = Math.sqrt(vals.reduce((s, v) => s + (v - avg) ** 2, 0) / vals.length)
  const best  = daily.reduce((a, b) => b.value > a.value ? b : a)
  const worst = daily.reduce((a, b) => b.value < a.value ? b : a)
  return {
    avg: +avg.toFixed(3), vol: +vol.toFixed(3),
    posDays:   Math.round(vals.filter(v => v > 0).length / vals.length * 100),
    bestVal:   +best.value.toFixed(3),  bestTime:  best.time,
    worstVal:  +worst.value.toFixed(3), worstTime: worst.time,
    totalDays: vals.length,
  }
}

// ── SVG Histograma de distribución ────────────────────────────────────────────
function DistributionHistogram({ dist }) {
  if (!dist?.length) return null
  const maxCount = Math.max(...dist.map(b => b.count), 1)
  const W = 640, H = 150, PL = 8, PR = 8, bw = (W - PL - PR) / dist.length
  const DIVIDER = PL + 7 * bw  // entre negativo y positivo

  return (
    <svg viewBox={`0 0 ${W} ${H + 50}`} width="100%" style={{ display: 'block' }}>
      {/* fondo zonas */}
      <rect x={PL} y={0} width={4 * bw} height={H} fill="rgba(255,92,122,0.04)" />
      <rect x={DIVIDER} y={0} width={4 * bw} height={H} fill="rgba(34,209,151,0.04)" />

      {dist.map((b, i) => {
        const barH = maxCount > 0 ? (b.count / maxCount) * H : 0
        const x    = PL + i * bw
        const y    = H - barH
        const color = b.neg ? '#ff5c7a' : '#22d197'
        return (
          <g key={i}>
            <rect x={x + 2} y={y} width={bw - 4} height={barH}
              fill={color} opacity={0.75} rx={2} />
            {b.count > 0 && barH > 14 && (
              <text x={x + bw / 2} y={y + 11}
                textAnchor="middle" fontSize="10"
                fill="rgba(0,0,0,0.7)" fontFamily="monospace" fontWeight="600">
                {b.count}
              </text>
            )}
            {b.count > 0 && barH <= 14 && (
              <text x={x + bw / 2} y={Math.max(y - 4, 10)}
                textAnchor="middle" fontSize="10"
                fill="rgba(255,255,255,0.6)" fontFamily="monospace">
                {b.count}
              </text>
            )}
            {/* porcentaje */}
            <text x={x + bw / 2} y={H + 14}
              textAnchor="middle" fontSize="9.5"
              fill={b.pct > 0 ? color : '#4b5563'} fontFamily="monospace" fontWeight={b.pct > 0 ? '600' : '400'}>
              {b.pct}%
            </text>
            {/* label bucket */}
            <text
              x={x + bw / 2} y={H + 28}
              textAnchor="end" fontSize="6.5" fill="#6b7280" fontFamily="monospace"
              transform={`rotate(-40,${x + bw / 2},${H + 28})`}>
              {b.label}
            </text>
          </g>
        )
      })}

      {/* baseline */}
      <line x1={PL} y1={H} x2={W - PR} y2={H} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
      {/* divisor neg/pos */}
      <line x1={DIVIDER} y1={0} x2={DIVIDER} y2={H}
        stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" strokeDasharray="4 3" />
      <text x={DIVIDER - 6} y={8} textAnchor="end" fontSize="8" fill="rgba(255,92,122,0.6)" fontFamily="monospace">negativo</text>
      <text x={DIVIDER + 6} y={8} textAnchor="start" fontSize="8" fill="rgba(34,209,151,0.6)" fontFamily="monospace">positivo</text>
    </svg>
  )
}

export default function CambioPrecioTecnico() {
  const [tickers, setTickers]     = useState([])
  const [ticker, setTicker]       = useState(null)
  const [interval, setInterval]   = useState('1d')
  const [candles, setCandles]     = useState([])
  const [daily, setDaily]         = useState([])
  const [stats, setStats]         = useState(null)
  const [status, setStatus]       = useState('idle')
  const [cumulDays, setCumulDays] = useState(10)
  const [sliderIdx, setSliderIdx] = useState(0)

  const cumulRef  = useRef(null)
  const cumulInst = useRef(null)

  const cumulCandles = useMemo(() => daysToCandles(cumulDays, interval), [cumulDays, interval])
  const cumul        = useMemo(() => calcCumul(candles, cumulCandles), [candles, cumulCandles])

  // slice hasta el índice del slider → distribución
  const distSlice    = useMemo(() => daily.slice(0, sliderIdx + 1), [daily, sliderIdx])
  const distribution = useMemo(() => calcDistribution(distSlice), [distSlice])

  // Load active symbols
  useEffect(() => {
    axios.get(`${API}/api/portfolio/symbols`)
      .then(res => {
        const active = res.data.filter(s => s.active).map(s => s.ticker)
        setTickers(active)
        if (active.length > 0) setTicker(active[0])
      })
      .catch(() => {})
  }, [])

  // Fetch OHLCV
  useEffect(() => {
    if (!ticker) return
    setStatus('loading')
    setCandles([]); setDaily([]); setStats(null)
    axios.get(`${API}/api/ohlcv/symbol/${ticker}?interval=${interval}`)
      .then(res => {
        const data = res.data.map(r => ({ time: toChartTime(r.time, interval), close: r.close }))
        if (data.length < 2) { setStatus('no_data'); return }
        setCandles(data)
        const d = calcDaily(data)
        setDaily(d)
        setSliderIdx(d.length - 1)   // iniciar al final (datos completos)
        setStats(calcStats(d))
        setStatus('ok')
      })
      .catch(err => setStatus(err.response?.status === 404 ? 'no_data' : 'error'))
  }, [ticker, interval])

  // Cumulative chart
  useEffect(() => {
    if (status !== 'ok' || !cumulRef.current || !cumul.length) return
    if (cumulInst.current) { cumulInst.current.remove(); cumulInst.current = null }

    const chart = createChart(cumulRef.current, {
      layout:    { background: { color: 'transparent' }, textColor: '#8e8da8' },
      grid:      { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' },
      timeScale: { borderColor: 'rgba(255,255,255,0.1)', timeVisible: true, secondsVisible: false },
      width:  cumulRef.current.clientWidth,
      height: 200,
    })
    const lastVal   = cumul.at(-1)?.value ?? 0
    const lineColor = lastVal >= 0 ? '#22d197' : '#ff5c7a'
    const area = chart.addAreaSeries({
      topColor: lastVal >= 0 ? 'rgba(34,209,151,0.12)' : 'rgba(255,92,122,0.12)',
      bottomColor: 'rgba(0,0,0,0)', lineColor, lineWidth: 2,
      priceFormat: { type: 'custom', formatter: v => v.toFixed(2) + '%' },
      priceLineVisible: false, lastValueVisible: true, crosshairMarkerRadius: 4,
    })
    area.setData(cumul)
    chart.timeScale().fitContent()
    cumulInst.current = chart

    const onResize = () => { if (cumulRef.current) chart.applyOptions({ width: cumulRef.current.clientWidth }) }
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); chart.remove(); cumulInst.current = null }
  }, [cumul, status])

  const fmt      = v => (v >= 0 ? '+' : '') + v.toFixed(2) + '%'
  const fmtTime  = t => typeof t === 'string' ? t.slice(0, 10) : new Date(t * 1000).toLocaleDateString('es-ES')
  const cumulLast = cumul.at(-1)?.value ?? 0
  const winLabel  = CUMUL_WINDOWS.find(w => w.days === cumulDays)?.label ?? 'Todo'

  const sliderDate  = daily[sliderIdx]?.time
  const sliderFirst = daily[0]?.time
  const sliderLast  = daily[daily.length - 1]?.time

  return (
    <>
      <PageHeader title="% Cambio de precio · Análisis técnico" sub="Distribución y acumulado desde datos descargados">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <select
            value={ticker ?? ''}
            onChange={e => setTicker(e.target.value)}
            style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--t1)', fontSize: 13, fontFamily: 'var(--mono)', fontWeight: 500, padding: '5px 12px', cursor: 'pointer', outline: 'none' }}
          >
            {tickers.length === 0
              ? <option disabled value=''>Sin símbolos activos</option>
              : tickers.map(t => <option key={t} value={t}>{t}</option>)
            }
          </select>
          <div style={{ display: 'flex', gap: 4 }}>
            {INTERVALS.map(iv => (
              <button key={iv} onClick={() => setInterval(iv)}
                style={{
                  background: interval === iv ? 'var(--accent)' : 'var(--bg2)',
                  color:      interval === iv ? '#fff' : 'var(--t2)',
                  border: '1px solid var(--border)', borderRadius: 6,
                  padding: '4px 10px', fontSize: 12, fontFamily: 'var(--mono)', cursor: 'pointer',
                }}
              >{iv}</button>
            ))}
          </div>
        </div>
      </PageHeader>

      {status === 'loading' && (
        <div style={{ color: 'var(--t3)', fontSize: 13, padding: '20px 0' }}>Cargando datos…</div>
      )}
      {status === 'no_data' && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px', fontSize: 13, color: 'var(--t3)' }}>
          Sin datos para <span style={{ color: 'var(--t2)', fontFamily: 'var(--mono)' }}>{ticker}</span> en intervalo <span style={{ fontFamily: 'var(--mono)' }}>{interval}</span>. Descarga datos en <strong>Descargar datos</strong> primero.
        </div>
      )}
      {status === 'error' && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px', fontSize: 13, color: 'var(--red)' }}>Error al cargar los datos.</div>
      )}

      {status === 'ok' && stats && (
        <>
          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 10, marginBottom: 14 }}>
            {[
              { label: `Acumulado ${winLabel}`, val: fmt(cumulLast),       color: cumulLast >= 0 ? 'var(--green)' : 'var(--red)' },
              { label: 'Mejor período',         val: fmt(stats.bestVal),   color: 'var(--green)', sub: fmtTime(stats.bestTime) },
              { label: 'Peor período',          val: fmt(stats.worstVal),  color: 'var(--red)',   sub: fmtTime(stats.worstTime) },
              { label: 'Media por vela',        val: fmt(stats.avg),       color: stats.avg >= 0 ? 'var(--green)' : 'var(--red)' },
              { label: 'Volatilidad',           val: stats.vol.toFixed(2) + '%', color: 'var(--amber)' },
              { label: 'Períodos positivos',    val: stats.posDays + '%',  color: 'var(--t1)', sub: `de ${stats.totalDays}` },
            ].map(({ label, val, color, sub }) => (
              <div key={label} style={{ background: 'var(--bg2)', borderRadius: 10, padding: '10px 12px', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 10, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>{label}</div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 15, fontWeight: 300, color }}>{val}</div>
                {sub && <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 2 }}>{sub}</div>}
              </div>
            ))}
          </div>

          {/* Distribución por buckets + timeline */}
          <Card style={{ marginBottom: 14 }}>
            <CardHeader
              title={`Distribución de cambios · ${ticker}`}
              sub={`${distSlice.length} velas incluidas · intervalo ${interval}`}
              action={
                <div style={{ display: 'flex', gap: 14, fontSize: 11 }}>
                  <span style={{ color: '#ff5c7a' }}>■ Negativo</span>
                  <span style={{ color: '#22d197' }}>■ Positivo</span>
                </div>
              }
            />

            <DistributionHistogram dist={distribution} />

            {/* Timeline slider */}
            <div style={{ marginTop: 18, padding: '0 4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--t3)', marginBottom: 6 }}>
                <span style={{ fontFamily: 'var(--mono)' }}>{fmtTime(sliderFirst)}</span>
                <span>
                  Hasta:{' '}
                  <strong style={{ color: 'var(--accent)', fontFamily: 'var(--mono)', fontSize: 11 }}>
                    {fmtTime(sliderDate)}
                  </strong>
                  {' '}·{' '}
                  <span style={{ fontFamily: 'var(--mono)' }}>{sliderIdx + 1}</span>
                  {' '}de{' '}
                  <span style={{ fontFamily: 'var(--mono)' }}>{daily.length}</span> velas
                </span>
                <span style={{ fontFamily: 'var(--mono)' }}>{fmtTime(sliderLast)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={daily.length - 1}
                value={sliderIdx}
                onChange={e => setSliderIdx(+e.target.value)}
                style={{ width: '100%', accentColor: 'var(--accent)', cursor: 'pointer' }}
              />
              {/* mini progress bar */}
              <div style={{ height: 3, background: 'var(--border)', borderRadius: 2, marginTop: 4, position: 'relative', overflow: 'hidden' }}>
                <div style={{
                  height: '100%', borderRadius: 2, background: 'var(--accent)',
                  width: `${(sliderIdx / Math.max(daily.length - 1, 1)) * 100}%`,
                  transition: 'width .05s',
                }} />
              </div>
            </div>
          </Card>

          {/* Acumulado */}
          <Card>
            <CardHeader
              title={`% Cambio acumulado · ${ticker}`}
              sub={`Ventana: ${winLabel} · ${cumul.length} velas (≈${cumulCandles ?? candles.length} a ${interval})`}
              action={
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {CUMUL_WINDOWS.map(w => (
                    <button key={w.label} onClick={() => setCumulDays(w.days)}
                      style={{
                        background: cumulDays === w.days ? 'var(--accent)' : 'var(--bg3)',
                        color:      cumulDays === w.days ? '#fff' : 'var(--t3)',
                        border: '1px solid var(--border)', borderRadius: 5,
                        padding: '2px 8px', fontSize: 11, fontFamily: 'var(--mono)', cursor: 'pointer',
                      }}
                    >{w.label}</button>
                  ))}
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 500, marginLeft: 6, color: cumulLast >= 0 ? 'var(--green)' : 'var(--red)' }}>
                    {fmt(cumulLast)}
                  </span>
                </div>
              }
            />
            {cumul.length === 0
              ? <div style={{ fontSize: 12, color: 'var(--t3)', padding: '12px 0' }}>
                  No hay suficientes datos para la ventana <span style={{ fontFamily: 'var(--mono)' }}>{winLabel}</span> (necesita ≈{cumulCandles} velas a {interval}).
                </div>
              : <div ref={cumulRef} style={{ width: '100%' }} />
            }
          </Card>
        </>
      )}
    </>
  )
}
