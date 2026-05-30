import React, { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import { createChart, CrosshairMode } from 'lightweight-charts'
import { PageHeader, Card, CardHeader } from '../components/UI'

const API        = 'http://localhost:5000'
const INTERVALS  = ['15m', '30m', '1h', '1d', '1wk']
const N_STATES   = [2, 3]
const PERIODS    = [10, 20, 30]
// Ordered by volatility: low=green, medium=yellow, high=red  (notebook approach)
const STATE_CLR  = ['#22d197', '#fbbf24', '#ff5c7a', '#a78bfa']

function toTime(str, iv) {
  if (iv === '1d' || iv === '1wk') return String(str).slice(0, 10)
  return typeof str === 'number' ? str : Math.floor(new Date(str).getTime() / 1000)
}

// ── Price chart colored by regime ──────────────────────────────────────────
function PriceChart({ history, nStates, currentState, interval }) {
  const ref  = useRef(null)
  const inst = useRef(null)

  useEffect(() => {
    if (!ref.current || !history.length) return
    if (inst.current) { inst.current.remove(); inst.current = null }

    const chart = createChart(ref.current, {
      layout:    { background: { color: 'transparent' }, textColor: '#8e8da8' },
      grid:      { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' },
      timeScale: { borderColor: 'rgba(255,255,255,0.1)', timeVisible: true, secondsVisible: false },
      width: ref.current.clientWidth,
      height: 260,
    })

    // Segmentos consecutivos del mismo régimen — la línea cambia de color
    let i = 0
    while (i < history.length) {
      const state = history[i].state
      const seg   = []

      // Conectar con el punto anterior para no dejar hueco
      if (i > 0) seg.push({ time: history[i - 1].time, value: history[i - 1].close })

      while (i < history.length && history[i].state === state) {
        seg.push({ time: history[i].time, value: history[i].close })
        i++
      }

      const isLast = i >= history.length
      chart.addLineSeries({
        color: STATE_CLR[state], lineWidth: 2,
        priceLineVisible: isLast, lastValueVisible: isLast,
      }).setData(seg)
    }

    chart.timeScale().fitContent()
    inst.current = chart
    const onResize = () => ref.current && chart.applyOptions({ width: ref.current.clientWidth })
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); chart.remove(); inst.current = null }
  }, [history, nStates, currentState, interval])

  return <div ref={ref} style={{ width: '100%' }} />
}

// ── Projection chart ───────────────────────────────────────────────────────
function ProjChart({ projections, anchor, currentState, interval }) {
  const ref  = useRef(null)
  const inst = useRef(null)

  useEffect(() => {
    if (!ref.current || !projections.length) return
    if (inst.current) { inst.current.remove(); inst.current = null }

    const chart = createChart(ref.current, {
      layout:    { background: { color: 'transparent' }, textColor: '#8e8da8' },
      grid:      { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' },
      timeScale: { borderColor: 'rgba(255,255,255,0.1)', timeVisible: true, secondsVisible: false },
      width: ref.current.clientWidth,
      height: 240,
    })

    const wa = arr => [anchor, ...arr]

    chart.addLineSeries({ color: 'rgba(34,209,151,0.45)', lineWidth: 1, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false })
      .setData(wa(projections.map(d => ({ time: d.time, value: d.p90 }))))

    chart.addLineSeries({ color: 'rgba(34,209,151,0.22)', lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false })
      .setData(wa(projections.map(d => ({ time: d.time, value: d.p75 }))))

    chart.addLineSeries({ color: STATE_CLR[currentState], lineWidth: 2, priceLineVisible: true, lastValueVisible: true })
      .setData(wa(projections.map(d => ({ time: d.time, value: d.mean }))))

    chart.addLineSeries({ color: 'rgba(255,92,122,0.22)', lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false })
      .setData(wa(projections.map(d => ({ time: d.time, value: d.p25 }))))

    chart.addLineSeries({ color: 'rgba(255,92,122,0.45)', lineWidth: 1, priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false })
      .setData(wa(projections.map(d => ({ time: d.time, value: d.p10 }))))

    chart.timeScale().fitContent()
    inst.current = chart
    const onResize = () => ref.current && chart.applyOptions({ width: ref.current.clientWidth })
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); chart.remove(); inst.current = null }
  }, [projections, anchor, currentState, interval])

  return <div ref={ref} style={{ width: '100%' }} />
}

// ── Main component ─────────────────────────────────────────────────────────
export default function HMMAnalisis() {
  const [tickers,  setTickers]  = useState([])
  const [ticker,   setTicker]   = useState(null)
  const [interval, setInterval] = useState('15m')
  const [nStates,  setNStates]  = useState(3)
  const [periods,  setPeriods]  = useState(30)
  const [result,   setResult]   = useState(null)
  const [status,   setStatus]   = useState('idle')   // idle | loading | ok | no_data | error
  const [seed,     setSeed]     = useState(0)

  useEffect(() => {
    axios.get(`${API}/api/portfolio/symbols`)
      .then(r => {
        const list = r.data.filter(s => s.active).map(s => s.ticker)
        setTickers(list)
        if (list.length) setTicker(list[0])
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!ticker) return
    setStatus('loading')
    setResult(null)
    axios.get(`${API}/api/quant/hmm/${ticker}`, { params: { interval, states: nStates, periods, seed } })
      .then(r => { setResult(r.data); setStatus('ok') })
      .catch(err => setStatus(err.response?.status === 404 || err.response?.status === 422 ? 'no_data' : 'error'))
  }, [ticker, interval, nStates, periods, seed])

  // Pre-process history so charts receive ready-to-use data
  const history = result
    ? result.history.map(d => ({ ...d, time: toTime(d.time, interval) }))
    : []

  const projections = result
    ? result.projections.map(d => ({ ...d, time: toTime(d.time, interval) }))
    : []

  const anchor = history.length
    ? { time: history[history.length - 1].time, value: history[history.length - 1].close }
    : null

  const cs      = result?.current_state ?? 0
  const cp      = result?.states_params?.[cs]
  const lastP   = projections[projections.length - 1]
  const S0      = result?.last_price ?? 0
  const retExp  = lastP && S0 ? ((lastP.mean - S0) / S0 * 100).toFixed(2) : '—'

  const btn = (key, active, onClick, label) => (
    <button key={key} onClick={onClick} style={{
      background: active ? 'var(--accent)' : 'var(--bg2)',
      color: active ? '#fff' : 'var(--t3)',
      border: '1px solid var(--border)', borderRadius: 6,
      padding: '4px 10px', fontSize: 12, fontFamily: 'var(--mono)', cursor: 'pointer',
    }}>{label}</button>
  )

  return (
    <>
      <PageHeader
        title="HMM · Modelos Ocultos de Markov"
        sub="Deteccion de regimenes de mercado y proyeccion condicionada al estado actual"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <select value={ticker ?? ''} onChange={e => setTicker(e.target.value)}
            style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--t1)', fontSize: 13, fontFamily: 'var(--mono)', fontWeight: 500, padding: '5px 12px', cursor: 'pointer', outline: 'none' }}>
            {tickers.length === 0
              ? <option disabled value=''>Sin simbolos</option>
              : tickers.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          <div style={{ display: 'flex', gap: 4 }}>
            {INTERVALS.map(iv => btn(iv, interval === iv, () => setInterval(iv), iv))}
          </div>

          <div style={{ width: 1, height: 16, background: 'var(--border)' }} />

          <span style={{ fontSize: 11, color: 'var(--t3)' }}>Estados:</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {N_STATES.map(n => (
              <button key={n} onClick={() => setNStates(n)} style={{
                background: nStates === n ? '#7c3aed' : 'var(--bg2)',
                color: nStates === n ? '#fff' : 'var(--t3)',
                border: '1px solid var(--border)', borderRadius: 6,
                padding: '4px 10px', fontSize: 12, fontFamily: 'var(--mono)', cursor: 'pointer',
              }}>{n}</button>
            ))}
          </div>

          <span style={{ fontSize: 11, color: 'var(--t3)' }}>Proyeccion:</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {PERIODS.map(p => btn(p, periods === p, () => setPeriods(p), p + 'p'))}
          </div>
        </div>
      </PageHeader>

      {/* ── Status messages ── */}
      {status === 'idle' && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px', fontSize: 13, color: 'var(--t3)' }}>
          Selecciona un simbolo para entrenar el modelo.
        </div>
      )}

      {status === 'loading' && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px', fontSize: 13, color: 'var(--t2)' }}>
          Entrenando HMM · <strong style={{ fontFamily: 'var(--mono)', color: 'var(--t1)' }}>{nStates} estados</strong> · <strong style={{ fontFamily: 'var(--mono)', color: 'var(--t1)' }}>{ticker}</strong> · {interval}
        </div>
      )}

      {status === 'no_data' && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px', fontSize: 13, color: 'var(--t3)' }}>
          Sin datos para <strong style={{ fontFamily: 'var(--mono)' }}>{ticker}</strong> en intervalo <strong style={{ fontFamily: 'var(--mono)' }}>{interval}</strong>. Descarga datos primero en <strong>Download Data</strong>.
        </div>
      )}

      {status === 'error' && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px', fontSize: 13, color: 'var(--red)' }}>
          Error al entrenar el modelo. Intenta con otro intervalo o menos estados.
        </div>
      )}

      {/* ── Results ── */}
      {status === 'ok' && result && cp && anchor && (
        <div>
          {/* Regime banner */}
          <div style={{
            background: `${STATE_CLR[cs]}18`, border: `1px solid ${STATE_CLR[cs]}44`,
            borderRadius: 10, padding: '12px 18px', marginBottom: 14,
            display: 'flex', alignItems: 'center', gap: 12,
          }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: STATE_CLR[cs] }} />
            <span style={{ fontSize: 13, color: 'var(--t1)' }}>
              Regimen actual: <strong style={{ color: STATE_CLR[cs] }}>{cp.label}</strong>
              <span style={{ color: 'var(--t3)', fontWeight: 400, marginLeft: 16, fontSize: 12 }}>
                μ = {cp.mean.toFixed(3)}% por periodo · σ = {cp.std.toFixed(3)}% · activo el {cp.freq}% del tiempo
              </span>
            </span>
          </div>

          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${2 + result.n_states}, 1fr)`, gap: 10, marginBottom: 14 }}>
            <div style={{ background: 'var(--bg2)', borderRadius: 10, padding: '10px 12px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 10, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Precio actual</div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 15, color: 'var(--t1)' }}>${S0.toFixed(2)}</div>
              <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 2 }}>ultimo cierre</div>
            </div>
            <div style={{ background: 'var(--bg2)', borderRadius: 10, padding: '10px 12px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 10, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Proyeccion · {periods}p</div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 15, color: parseFloat(retExp) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                {lastP ? `$${lastP.mean.toFixed(2)}` : '—'}
              </div>
              <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 2 }}>{retExp !== '—' ? (parseFloat(retExp) >= 0 ? '+' : '') + retExp + '%' : '—'} esperado</div>
            </div>
            {result.states_params.map((sp, i) => (
              <div key={i} style={{ background: 'var(--bg2)', borderRadius: 10, padding: '10px 12px', border: `1px solid ${i === cs ? STATE_CLR[i] + '66' : 'var(--border)'}` }}>
                <div style={{ fontSize: 10, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: STATE_CLR[i], display: 'inline-block' }} />
                  {sp.label}
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 14, color: STATE_CLR[i] }}>
                  {sp.mean >= 0 ? '+' : ''}{sp.mean.toFixed(3)}%
                </div>
                <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 2 }}>σ = {sp.std.toFixed(3)}% · {sp.freq}% hist.</div>
              </div>
            ))}
          </div>

          {/* Transition matrix */}
          <Card style={{ marginBottom: 14 }}>
            <CardHeader
              title="Matriz de Transicion de Markov"
              sub="P(estado siguiente | estado actual) · diagonal alta = regimen persistente"
            />
            <table style={{ borderCollapse: 'collapse', fontSize: 12, fontFamily: 'var(--mono)' }}>
              <thead>
                <tr>
                  <th style={{ padding: '6px 16px', color: 'var(--t3)', fontWeight: 400, textAlign: 'left' }}>Desde \ Hacia</th>
                  {result.state_labels.map((l, j) => (
                    <th key={j} style={{ padding: '6px 24px', color: STATE_CLR[j], textAlign: 'center' }}>{l}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.transmat.map((row, i) => (
                  <tr key={i} style={{ borderTop: '1px solid var(--border)' }}>
                    <td style={{ padding: '8px 16px', color: STATE_CLR[i], fontWeight: 600 }}>{result.state_labels[i]}</td>
                    {row.map((v, j) => (
                      <td key={j} style={{ padding: '8px 24px', textAlign: 'center', color: i === j ? 'var(--t1)' : 'var(--t3)', fontWeight: i === j ? 700 : 400 }}>
                        {(v * 100).toFixed(1)}%
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Chart 1 — Price by regime */}
          <Card style={{ marginBottom: 14 }}>
            <CardHeader
              title={`Precio por Regimen · ${ticker} · ${interval}`}
              sub="Color segun el regimen de mercado detectado en cada periodo"
              action={
                <div style={{ display: 'flex', gap: 12, fontSize: 11 }}>
                  {result.state_labels.map((l, i) => (
                    <span key={i} style={{ color: STATE_CLR[i] }}>■ {l}</span>
                  ))}
                </div>
              }
            />
            <PriceChart
              history={history}
              nStates={result.n_states}
              currentState={cs}
              interval={interval}
            />
          </Card>

          {/* Regime stat cards */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
              Probabilidad Suavizada de Regimen (Baum-Welch)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${result.n_states}, 1fr)`, gap: 10 }}>
              {result.states_params.map((sp, i) => {
                const isCurrent = i === cs
                const barW = Math.round(sp.freq)
                return (
                  <div key={i} style={{
                    background: 'var(--bg2)',
                    border: `1px solid ${isCurrent ? STATE_CLR[i] + '88' : 'var(--border)'}`,
                    borderRadius: 10,
                    padding: '14px 16px',
                    position: 'relative',
                    overflow: 'hidden',
                  }}>
                    {/* background fill proportional to freq */}
                    <div style={{
                      position: 'absolute', inset: 0, width: barW + '%',
                      background: STATE_CLR[i] + '0d', pointerEvents: 'none',
                    }} />

                    {/* header */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: STATE_CLR[i], flexShrink: 0 }} />
                      <span style={{ fontSize: 12, fontWeight: 600, color: STATE_CLR[i] }}>{sp.label}</span>
                      {isCurrent && (
                        <span style={{
                          marginLeft: 'auto', fontSize: 9, fontWeight: 700,
                          background: STATE_CLR[i] + '33', color: STATE_CLR[i],
                          borderRadius: 4, padding: '2px 6px', textTransform: 'uppercase', letterSpacing: '.04em',
                        }}>Activo</span>
                      )}
                    </div>

                    {/* main stats */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 8 }}>
                      <div>
                        <div style={{ fontSize: 10, color: 'var(--t3)', marginBottom: 2 }}>Frecuencia</div>
                        <div style={{ fontFamily: 'var(--mono)', fontSize: 22, fontWeight: 700, color: STATE_CLR[i], lineHeight: 1 }}>
                          {sp.freq.toFixed(1)}%
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', display: 'flex', gap: 14 }}>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 10, color: 'var(--t3)', marginBottom: 2 }}>Total velas</div>
                          <div style={{ fontFamily: 'var(--mono)', fontSize: 22, fontWeight: 700, color: 'var(--t1)', lineHeight: 1 }}>
                            {sp.count.toLocaleString()}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 10, color: 'var(--t3)', marginBottom: 2 }}>Racha max.</div>
                          <div style={{ fontFamily: 'var(--mono)', fontSize: 22, fontWeight: 700, color: STATE_CLR[i], lineHeight: 1 }}>
                            {sp.max_streak.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* progress bar */}
                    <div style={{ height: 3, background: 'var(--border)', borderRadius: 2, marginBottom: 10 }}>
                      <div style={{ height: '100%', width: barW + '%', background: STATE_CLR[i], borderRadius: 2, transition: 'width .4s' }} />
                    </div>

                    {/* secondary stats */}
                    <div style={{ display: 'flex', gap: 12, fontSize: 10, color: 'var(--t3)' }}>
                      <span>μ <span style={{ fontFamily: 'var(--mono)', color: sp.mean >= 0 ? 'var(--green)' : 'var(--red)' }}>
                        {sp.mean >= 0 ? '+' : ''}{sp.mean.toFixed(3)}%
                      </span></span>
                      <span>σ <span style={{ fontFamily: 'var(--mono)', color: 'var(--t2)' }}>{sp.std.toFixed(3)}%</span></span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Chart 3 — Projection */}
          <Card>
            <CardHeader
              title={`Proyeccion · ${periods} periodos · regimen ${cp.label}`}
              sub="Retorno esperado condicionado a probabilidades de transicion · bandas P10 / P25 / P75 / P90"
              action={
                <div style={{ display: 'flex', gap: 12, fontSize: 11 }}>
                  <span style={{ color: STATE_CLR[cs] }}>— Esperado</span>
                  <span style={{ color: 'rgba(34,209,151,0.8)' }}>— P90</span>
                  <span style={{ color: 'rgba(255,92,122,0.8)' }}>— P10</span>
                </div>
              }
            />
            <ProjChart
              projections={projections}
              anchor={anchor}
              currentState={cs}
              interval={interval}
            />
          </Card>
        </div>
      )}
    </>
  )
}
