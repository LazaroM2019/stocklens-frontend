import React, { useState, useEffect, useRef, useMemo } from 'react'
import axios from 'axios'
import { createChart, CrosshairMode } from 'lightweight-charts'
import { PageHeader, Card, CardHeader } from '../components/UI'

const API       = 'http://localhost:5000'
const INTERVALS = ['15m', '30m', '1h', '1d', '1wk']
const WINDOWS   = [10, 20, 50, 100]

function toChartTime(timeStr, interval) {
  if (interval === '1d' || interval === '1wk') return timeStr.slice(0, 10)
  return Math.floor(new Date(timeStr).getTime() / 1000)
}

function calcStats(data) {
  const valid = data.filter(d => d.zscore !== null)
  if (!valid.length) return null
  const last     = valid.at(-1)
  const extremeL = valid.filter(d => d.zscore <= -2).length
  const extremeH = valid.filter(d => d.zscore >=  2).length
  const total    = valid.length
  return {
    currentZ:      last.zscore,
    currentRZ:     last.ret_zscore,
    signal:        last.signal,
    pctBelow2:     +((extremeL / total) * 100).toFixed(1),
    pctAbove2:     +((extremeH / total) * 100).toFixed(1),
    currentPrice:  last.close,
    currentMA:     last.ma,
    distFromMA:    last.ma ? +(((last.close - last.ma) / last.ma) * 100).toFixed(2) : null,
  }
}

const SIGNAL_LABEL = { 1: 'LARGO', '-1': 'CORTO', 0: 'NEUTRAL' }
const SIGNAL_COLOR = { 1: 'var(--green)', '-1': 'var(--red)', 0: 'var(--t3)' }

export default function QuantAnalisis() {
  const [tickers, setTickers]   = useState([])
  const [ticker, setTicker]     = useState(null)
  const [interval, setInterval] = useState('1d')
  const [window_, setWindow]    = useState(20)
  const [data, setData]         = useState([])
  const [stats, setStats]       = useState(null)
  const [status, setStatus]     = useState('idle')

  const priceRef  = useRef(null)
  const priceInst = useRef(null)
  const zRef      = useRef(null)
  const zInst     = useRef(null)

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
    setStatus('loading')
    setData([])
    setStats(null)
    axios.get(`${API}/api/quant/zscore/${ticker}?interval=${interval}&window=${window_}`)
      .then(res => {
        const mapped = res.data.map(r => ({
          ...r,
          time: toChartTime(r.time, interval),
        }))
        setData(mapped)
        setStats(calcStats(mapped))
        setStatus('ok')
      })
      .catch(err => {
        if (err.response?.status === 404 || err.response?.status === 422) setStatus('no_data')
        else setStatus('error')
      })
  }, [ticker, interval, window_])

  // Price + Bands chart
  useEffect(() => {
    if (status !== 'ok' || !priceRef.current || !data.length) return
    if (priceInst.current) { priceInst.current.remove(); priceInst.current = null }

    const chart = createChart(priceRef.current, {
      layout:    { background: { color: 'transparent' }, textColor: '#8e8da8' },
      grid:      { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' },
      timeScale: { borderColor: 'rgba(255,255,255,0.1)', timeVisible: true, secondsVisible: false },
      width:  priceRef.current.clientWidth,
      height: 260,
    })

    const validData = data.filter(d => d.close !== null)

    // Upper band (+2σ)
    const upperSeries = chart.addLineSeries({
      color: 'rgba(255,92,122,0.4)', lineWidth: 1, lineStyle: 2,
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
    })
    upperSeries.setData(validData.filter(d => d.upper_band !== null).map(d => ({ time: d.time, value: d.upper_band })))

    // Lower band (-2σ)
    const lowerSeries = chart.addLineSeries({
      color: 'rgba(34,209,151,0.4)', lineWidth: 1, lineStyle: 2,
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
    })
    lowerSeries.setData(validData.filter(d => d.lower_band !== null).map(d => ({ time: d.time, value: d.lower_band })))

    // MA line
    const maSeries = chart.addLineSeries({
      color: 'rgba(255,191,0,0.7)', lineWidth: 1,
      priceLineVisible: false, lastValueVisible: false,
    })
    maSeries.setData(validData.filter(d => d.ma !== null).map(d => ({ time: d.time, value: d.ma })))

    // Price line
    const priceSeries = chart.addLineSeries({
      color: '#a78bfa', lineWidth: 2,
      priceLineVisible: true, lastValueVisible: true,
    })
    priceSeries.setData(validData.map(d => ({ time: d.time, value: d.close })))

    chart.timeScale().fitContent()
    priceInst.current = chart

    const onResize = () => { if (priceRef.current) chart.applyOptions({ width: priceRef.current.clientWidth }) }
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); chart.remove(); priceInst.current = null }
  }, [data, status])

  // Z-score chart
  useEffect(() => {
    if (status !== 'ok' || !zRef.current || !data.length) return
    if (zInst.current) { zInst.current.remove(); zInst.current = null }

    const chart = createChart(zRef.current, {
      layout:    { background: { color: 'transparent' }, textColor: '#8e8da8' },
      grid:      { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' },
      timeScale: { borderColor: 'rgba(255,255,255,0.1)', timeVisible: true, secondsVisible: false },
      width:  zRef.current.clientWidth,
      height: 200,
    })

    const zData = data.filter(d => d.zscore !== null)

    // Histogram colored by zone
    const histSeries = chart.addHistogramSeries({
      priceFormat: { type: 'custom', formatter: v => v.toFixed(2) },
      priceLineVisible: false, lastValueVisible: false, base: 0,
    })
    histSeries.setData(zData.map(d => ({
      time:  d.time,
      value: d.zscore,
      color: d.zscore <= -2 ? '#22d197'
           : d.zscore >=  2 ? '#ff5c7a'
           : 'rgba(167,139,250,0.45)',
    })))

    // Zero line
    const zeroLine = chart.addLineSeries({
      color: 'rgba(255,255,255,0.15)', lineWidth: 1,
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
    })
    zeroLine.setData(zData.map(d => ({ time: d.time, value: 0 })))

    // +2 line
    const upper2 = chart.addLineSeries({
      color: 'rgba(255,92,122,0.6)', lineWidth: 1, lineStyle: 2,
      priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false,
    })
    upper2.setData(zData.map(d => ({ time: d.time, value: 2 })))

    // -2 line
    const lower2 = chart.addLineSeries({
      color: 'rgba(34,209,151,0.6)', lineWidth: 1, lineStyle: 2,
      priceLineVisible: false, lastValueVisible: true, crosshairMarkerVisible: false,
    })
    lower2.setData(zData.map(d => ({ time: d.time, value: -2 })))

    chart.timeScale().fitContent()
    zInst.current = chart

    const onResize = () => { if (zRef.current) chart.applyOptions({ width: zRef.current.clientWidth }) }
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); chart.remove(); zInst.current = null }
  }, [data, status])

  const fmt     = v => v !== null && v !== undefined ? (v >= 0 ? '+' : '') + v.toFixed(2) + '%' : '—'
  const fmtZ    = v => v !== null && v !== undefined ? (v >= 0 ? '+' : '') + v.toFixed(3) : '—'
  const fmtP    = v => v !== null && v !== undefined ? '$' + v.toFixed(2) : '—'

  return (
    <>
      <PageHeader title="Quant Análisis · Z-score & Mean Reversion" sub="Distancia estadística del precio respecto a su media móvil">
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <select
            value={ticker ?? ''}
            onChange={e => setTicker(e.target.value)}
            style={{ background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:8, color:'var(--t1)', fontSize:13, fontFamily:'var(--mono)', fontWeight:500, padding:'5px 12px', cursor:'pointer', outline:'none' }}
          >
            {tickers.length === 0
              ? <option disabled value=''>Sin símbolos activos</option>
              : tickers.map(t => <option key={t} value={t}>{t}</option>)
            }
          </select>
          <div style={{ display:'flex', gap:4 }}>
            {INTERVALS.map(iv => (
              <button key={iv} onClick={() => setInterval(iv)}
                style={{
                  background: interval === iv ? 'var(--accent)' : 'var(--bg2)',
                  color:      interval === iv ? '#fff' : 'var(--t2)',
                  border: '1px solid var(--border)', borderRadius:6,
                  padding:'4px 10px', fontSize:12, fontFamily:'var(--mono)', cursor:'pointer',
                }}
              >{iv}</button>
            ))}
          </div>
          <div style={{ display:'flex', gap:4 }}>
            {WINDOWS.map(w => (
              <button key={w} onClick={() => setWindow(w)}
                style={{
                  background: window_ === w ? '#7c3aed' : 'var(--bg2)',
                  color:      window_ === w ? '#fff' : 'var(--t3)',
                  border: '1px solid var(--border)', borderRadius:6,
                  padding:'4px 10px', fontSize:12, fontFamily:'var(--mono)', cursor:'pointer',
                }}
              >{w}p</button>
            ))}
          </div>
        </div>
      </PageHeader>

      {status === 'loading' && (
        <div style={{ color:'var(--t3)', fontSize:13, padding:'20px 0' }}>Calculando Z-score…</div>
      )}
      {status === 'no_data' && (
        <div style={{ background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:10, padding:'18px 20px', fontSize:13, color:'var(--t3)' }}>
          Sin datos para <span style={{ color:'var(--t2)', fontFamily:'var(--mono)' }}>{ticker}</span> en intervalo <span style={{ fontFamily:'var(--mono)' }}>{interval}</span>.
          Descarga datos en <strong>Descargar datos</strong> primero.
        </div>
      )}
      {status === 'error' && (
        <div style={{ background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:10, padding:'18px 20px', fontSize:13, color:'var(--red)' }}>
          Error al cargar los datos.
        </div>
      )}

      {status === 'ok' && stats && (
        <>
          {/* Stats */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:10, marginBottom:14 }}>
            {[
              {
                label: 'Señal',
                val:   SIGNAL_LABEL[stats.signal] ?? 'NEUTRAL',
                color: SIGNAL_COLOR[stats.signal] ?? 'var(--t3)',
              },
              {
                label: 'Z-score precio',
                val:   fmtZ(stats.currentZ),
                color: stats.currentZ <= -2 ? 'var(--green)'
                     : stats.currentZ >= 2  ? 'var(--red)'
                     : 'var(--t1)',
              },
              {
                label: 'Z-score retorno',
                val:   fmtZ(stats.currentRZ),
                color: stats.currentRZ !== null && stats.currentRZ <= -2 ? 'var(--green)'
                     : stats.currentRZ !== null && stats.currentRZ >= 2  ? 'var(--red)'
                     : 'var(--t1)',
              },
              {
                label: 'Precio',
                val:   fmtP(stats.currentPrice),
                color: 'var(--t1)',
              },
              {
                label: `MA(${window_})`,
                val:   fmtP(stats.currentMA),
                color: 'rgba(255,191,0,0.9)',
              },
              {
                label: 'Dist. desde MA',
                val:   fmt(stats.distFromMA),
                color: stats.distFromMA >= 0 ? 'var(--red)' : 'var(--green)',
                sub:   stats.distFromMA >= 0 ? 'sobre la media' : 'bajo la media',
              },
              {
                label: `% velas < -2σ`,
                val:   stats.pctBelow2 + '%',
                color: 'var(--green)',
                sub:   'oportunidades largo',
              },
            ].map(({ label, val, color, sub }) => (
              <div key={label} style={{ background:'var(--bg2)', borderRadius:10, padding:'10px 12px', border:'1px solid var(--border)' }}>
                <div style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.05em', marginBottom:4 }}>{label}</div>
                <div style={{ fontFamily:'var(--mono)', fontSize:15, fontWeight:300, color }}>{val}</div>
                {sub && <div style={{ fontSize:10, color:'var(--t3)', marginTop:2 }}>{sub}</div>}
              </div>
            ))}
          </div>

          {/* Price + Bands chart */}
          <Card style={{ marginBottom:14 }}>
            <CardHeader
              title={`Precio · Bandas ±2σ · ${ticker}`}
              sub={`MA(${window_}) · intervalo ${interval} · ${data.length} velas`}
              action={
                <div style={{ display:'flex', gap:14, fontSize:11, alignItems:'center' }}>
                  <span style={{ color:'#a78bfa' }}>— Precio</span>
                  <span style={{ color:'rgba(255,191,0,0.9)' }}>— MA({window_})</span>
                  <span style={{ color:'rgba(34,209,151,0.7)' }}>-- Banda -2σ</span>
                  <span style={{ color:'rgba(255,92,122,0.7)' }}>-- Banda +2σ</span>
                </div>
              }
            />
            <div ref={priceRef} style={{ width:'100%' }} />
          </Card>

          {/* Z-score chart */}
          <Card>
            <CardHeader
              title={`Z-score · ${ticker}`}
              sub={`Ventana ${window_} períodos · verde ≤ -2 (entrada) · rojo ≥ +2 (salida)`}
              action={
                <div style={{ display:'flex', gap:14, fontSize:11, alignItems:'center' }}>
                  <span style={{ color:'var(--green)' }}>■ Señal largo (≤ -2)</span>
                  <span style={{ color:'rgba(167,139,250,0.7)' }}>■ Neutral</span>
                  <span style={{ color:'var(--red)' }}>■ Señal corto (≥ +2)</span>
                </div>
              }
            />
            <div ref={zRef} style={{ width:'100%' }} />
          </Card>
        </>
      )}
    </>
  )
}
