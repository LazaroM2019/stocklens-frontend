import React, { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import { createChart, CrosshairMode } from 'lightweight-charts'
import { PageHeader, Card } from '../components/UI'

const API          = 'http://localhost:5000'
const CROSS_COLORS = ['#4d9fff', '#22d197', '#f5a623', '#a78bfa']
const PERIODS      = ['15m', '30m', '1h', '1d']

const DEFAULT_PAIRS = [
  { id:1, fast:9,  slow:21,  timeframes:['15m','30m'], enabled:true  },
  { id:2, fast:21, slow:50,  timeframes:['30m','1h'],  enabled:true  },
  { id:3, fast:50, slow:200, timeframes:['1h','1d'],   enabled:false },
]

// Convert stored time string to lightweight-charts format
function toChartTime(timeStr, interval) {
  if (interval === '1d' || interval === '1wk') return timeStr.slice(0, 10)
  return Math.floor(new Date(timeStr).getTime() / 1000)
}

function calcEma(candles, period) {
  const k = 2 / (period + 1)
  let val = null
  return candles.map(c => {
    val = val === null ? c.close : c.close * k + val * (1 - k)
    return { time: c.time, value: +val.toFixed(4) }
  })
}

function detectCrossovers(fastEma, slowEma, pairLabel, interval) {
  const signals = []
  for (let i = 1; i < fastEma.length; i++) {
    const pf = fastEma[i-1].value, ps = slowEma[i-1].value
    const cf = fastEma[i].value,   cs = slowEma[i].value
    if (pf <= ps && cf > cs) signals.push({ type:'buy',  time: fastEma[i].time, fast: cf, slow: cs, pair: pairLabel, tf: interval })
    if (pf >= ps && cf < cs) signals.push({ type:'sell', time: fastEma[i].time, fast: cf, slow: cs, pair: pairLabel, tf: interval })
  }
  return signals.slice(-20).reverse()
}

function formatChartTime(t) {
  if (typeof t === 'string') return t
  return new Date(t * 1000).toLocaleString('es-AR', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })
}

export default function EMAsTecnico() {
  const [tickers, setTickers]   = useState([])
  const [ticker, setTicker]     = useState(null)
  const [period, setPeriod]     = useState('1d')
  const [pairs, setPairs]       = useState(DEFAULT_PAIRS)
  const [nextId, setNextId]     = useState(4)
  const [candles, setCandles]   = useState([])
  const [chartStatus, setChartStatus] = useState('idle') // idle | loading | ok | no_data | error
  const [signals, setSignals]   = useState([])
  const [pairStates, setPairStates] = useState([])

  const chartRef     = useRef(null)
  const chartInst    = useRef(null)

  // Load active portfolio symbols
  useEffect(() => {
    axios.get(`${API}/api/portfolio/symbols`)
      .then(res => {
        const active = res.data.filter(s => s.active).map(s => s.ticker)
        setTickers(active)
        if (active.length > 0) setTicker(active[0])
      })
      .catch(() => {})
  }, [])

  // Fetch OHLCV data when ticker or period changes
  useEffect(() => {
    if (!ticker) return
    setChartStatus('loading')
    setCandles([])
    setSignals([])
    setPairStates([])
    axios.get(`${API}/api/ohlcv/symbol/${ticker}?interval=${period}`)
      .then(res => {
        const data = res.data.map(r => ({
          time:   toChartTime(r.time, period),
          open:   r.open,
          high:   r.high,
          low:    r.low,
          close:  r.close,
          volume: r.volume,
        }))
        setCandles(data)
        setChartStatus(data.length > 0 ? 'ok' : 'no_data')
      })
      .catch(err => {
        if (err.response?.status === 404) setChartStatus('no_data')
        else setChartStatus('error')
      })
  }, [ticker, period])

  // Build/update chart when candles or pairs change
  useEffect(() => {
    if (chartStatus !== 'ok' || !chartRef.current || candles.length === 0) return

    // Destroy previous instance
    if (chartInst.current) { chartInst.current.remove(); chartInst.current = null }

    const chart = createChart(chartRef.current, {
      layout:     { background: { color: 'transparent' }, textColor: '#8e8da8' },
      grid:       { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      crosshair:  { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' },
      timeScale:  { borderColor: 'rgba(255,255,255,0.1)', timeVisible: true, secondsVisible: false },
      width:  chartRef.current.clientWidth,
      height: 300,
    })

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#22d197', downColor: '#ff5c7a',
      borderUpColor: '#22d197', borderDownColor: '#ff5c7a',
      wickUpColor: '#22d197', wickDownColor: '#ff5c7a',
    })
    candleSeries.setData(candles)

    // Active pairs for this period
    const active = pairs.filter(p => p.enabled && p.timeframes.includes(period))
    const allSignals = []
    const states = []

    active.forEach((pair, idx) => {
      const color   = CROSS_COLORS[idx]
      const fastEma = calcEma(candles, pair.fast)
      const slowEma = calcEma(candles, pair.slow)

      const fastSeries = chart.addLineSeries({ color, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false })
      fastSeries.setData(fastEma)

      const slowSeries = chart.addLineSeries({ color, lineWidth: 1.5, lineStyle: 2, priceLineVisible: false, lastValueVisible: false })
      slowSeries.setData(slowEma)

      const label = `EMA ${pair.fast}/${pair.slow}`
      allSignals.push(...detectCrossovers(fastEma, slowEma, label, period))

      const lastFast = fastEma.at(-1)?.value ?? 0
      const lastSlow = slowEma.at(-1)?.value ?? 0
      states.push({ label, fast: lastFast, slow: lastSlow, bull: lastFast >= lastSlow, tf: period })
    })

    allSignals.sort((a, b) => (typeof a.time === 'number' ? b.time - a.time : b.time.localeCompare(a.time)))
    setSignals(allSignals.slice(0, 8))
    setPairStates(states)

    // Add crossover markers on the candlestick series
    const markers = allSignals.map(s => ({
      time:     s.time,
      position: s.type === 'buy' ? 'belowBar' : 'aboveBar',
      color:    s.type === 'buy' ? '#22d197'  : '#ff5c7a',
      shape:    s.type === 'buy' ? 'arrowUp'  : 'arrowDown',
      text:     s.pair,
      size:     1,
    }))
    // lightweight-charts requires markers sorted ascending by time
    markers.sort((a, b) => (typeof a.time === 'number' ? a.time - b.time : a.time.localeCompare(b.time)))
    candleSeries.setMarkers(markers)

    chart.timeScale().fitContent()
    chartInst.current = chart

    const onResize = () => { if (chartRef.current) chart.applyOptions({ width: chartRef.current.clientWidth }) }
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); chart.remove(); chartInst.current = null }
  }, [candles, pairs, period, chartStatus])

  const updatePair = (id, key, val) =>
    setPairs(prev => prev.map(p => p.id === id ? { ...p, [key]: val } : p))

  const toggleTF = (id, tf) =>
    setPairs(prev => prev.map(p => p.id !== id ? p : {
      ...p, timeframes: p.timeframes.includes(tf)
        ? p.timeframes.filter(t => t !== tf)
        : [...p.timeframes, tf]
    }))

  const addPair = () => {
    if (pairs.length >= 4) return
    setPairs(prev => [...prev, { id:nextId, fast:9, slow:21, timeframes:['1d'], enabled:true }])
    setNextId(n => n + 1)
  }

  const removePair = id => setPairs(prev => prev.filter(p => p.id !== id))

  return (
    <>
      <PageHeader title="Cruce de EMAs · Análisis técnico" sub="Señales de cruce alcista/bajista por par de medias móviles">
        <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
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
          <div style={{ display:'flex', gap:2, background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:8, padding:3 }}>
            {PERIODS.map(p => (
              <button key={p} onClick={() => setPeriod(p)} style={{
                padding:'4px 10px', borderRadius:5, fontSize:12, border:'none',
                background: period===p ? 'var(--bg3)' : 'transparent',
                color:      period===p ? 'var(--t1)'  : 'var(--t3)',
                cursor:'pointer', transition:'all .15s',
              }}>{p}</button>
            ))}
          </div>
        </div>
      </PageHeader>

      {/* CHART */}
      <Card style={{ marginBottom:14 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10, flexWrap:'wrap', gap:8 }}>
          <div style={{ display:'flex', alignItems:'baseline', gap:8 }}>
            <span style={{ fontFamily:'var(--mono)', fontSize:14, fontWeight:500 }}>{ticker}</span>
            <span style={{ fontSize:11, color:'var(--t3)' }}>{period}</span>
            {candles.length > 0 && (
              <span style={{ fontSize:11, color:'var(--t3)' }}>{candles.length.toLocaleString()} velas</span>
            )}
          </div>
          <div style={{ display:'flex', gap:12, fontSize:11, color:'var(--t3)', flexWrap:'wrap' }}>
            {pairs.filter(p => p.enabled && p.timeframes.includes(period)).map((p, i) => (
              <span key={p.id} style={{ display:'flex', alignItems:'center', gap:5 }}>
                <span style={{ display:'inline-block', width:14, height:2, background:CROSS_COLORS[i], verticalAlign:'middle', borderRadius:1 }}/>
                EMA {p.fast}
                <span style={{ opacity:.4 }}>/</span>
                <span style={{ display:'inline-block', width:14, height:2, background:CROSS_COLORS[i], verticalAlign:'middle', borderRadius:1, opacity:.45 }}/>
                EMA {p.slow}
              </span>
            ))}
          </div>
        </div>

        {chartStatus === 'loading' && (
          <div style={{ height:300, display:'flex', alignItems:'center', justifyContent:'center', color:'var(--t3)', fontSize:12 }}>
            Cargando datos…
          </div>
        )}

        {chartStatus === 'no_data' && (
          <div style={{ height:300, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:8, background:'var(--bg2)', borderRadius:10 }}>
            <div style={{ fontSize:28, opacity:.3 }}>📉</div>
            <div style={{ fontSize:13, color:'var(--t2)', fontWeight:500 }}>Sin datos descargados</div>
            <div style={{ fontSize:11, color:'var(--t3)', textAlign:'center' }}>
              Descargá datos para <strong style={{ color:'var(--accent)', fontFamily:'var(--mono)' }}>{ticker} · {period}</strong> en <strong>Download Data</strong>
            </div>
          </div>
        )}

        {chartStatus === 'error' && (
          <div style={{ height:300, display:'flex', alignItems:'center', justifyContent:'center', color:'var(--red)', fontSize:12 }}>
            Error al cargar los datos.
          </div>
        )}

        <div ref={chartRef} style={{ display: chartStatus === 'ok' ? 'block' : 'none' }} />

        {chartStatus === 'ok' && (
          <div style={{ display:'flex', gap:16, marginTop:8, paddingTop:8, borderTop:'1px solid var(--border)', fontSize:11, flexWrap:'wrap' }}>
            <span style={{ display:'flex', alignItems:'center', gap:5, color:'var(--t3)' }}>
              <span style={{ color:'#22d197', fontSize:10 }}>▲</span> Cruce alcista
            </span>
            <span style={{ display:'flex', alignItems:'center', gap:5, color:'var(--t3)' }}>
              <span style={{ color:'#ff5c7a', fontSize:10 }}>▼</span> Cruce bajista
            </span>
            <span style={{ color:'var(--t3)' }}>— rápida &nbsp;·&nbsp; <span style={{ opacity:.55 }}>- - lenta</span></span>
          </div>
        )}
      </Card>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:14 }}>

        {/* SEÑALES */}
        <Card>
          <div style={{ marginBottom:12 }}>
            <div style={{ fontSize:13, fontWeight:500 }}>Señales recientes</div>
            <div style={{ fontSize:11, color:'var(--t3)', marginTop:2 }}>Últimos cruces detectados · {ticker} · {period}</div>
          </div>
          {signals.length === 0 ? (
            <div style={{ padding:'20px', textAlign:'center', color:'var(--t3)', fontSize:12, background:'var(--bg2)', borderRadius:8 }}>
              {chartStatus === 'ok' ? 'Sin cruces detectados en los datos disponibles.' : 'Cargá datos para ver señales.'}
            </div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {signals.map((s, i) => (
                <div key={i} style={{
                  display:'flex', alignItems:'center', gap:10,
                  padding:'8px 10px', borderRadius:8, background:'var(--bg2)', fontSize:12,
                  borderLeft:`3px solid ${s.type==='buy'?'var(--green)':'var(--red)'}`,
                }}>
                  <div style={{ flex:1 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:3 }}>
                      <span style={{ fontWeight:500, fontFamily:'var(--mono)', fontSize:11 }}>{s.pair}</span>
                      <span style={{
                        fontSize:10, padding:'1px 6px', borderRadius:4,
                        background: s.type==='buy' ? 'var(--green-d)' : 'rgba(255,92,122,0.12)',
                        color: s.type==='buy' ? 'var(--green)' : 'var(--red)',
                      }}>
                        {s.type==='buy' ? '▲ Alcista' : '▼ Bajista'}
                      </span>
                    </div>
                    <div style={{ color:'var(--t3)', fontSize:11 }}>
                      Rápida: <span style={{ color:'var(--t1)', fontFamily:'var(--mono)' }}>${s.fast.toFixed(2)}</span>
                      &nbsp;·&nbsp;
                      Lenta: <span style={{ color:'var(--t1)', fontFamily:'var(--mono)' }}>${s.slow.toFixed(2)}</span>
                    </div>
                  </div>
                  <div style={{ fontSize:10, color:'var(--t3)', textAlign:'right', minWidth:80 }}>
                    {formatChartTime(s.time)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ESTADO PARES */}
        <Card>
          <div style={{ marginBottom:12 }}>
            <div style={{ fontSize:13, fontWeight:500 }}>Estado actual de pares</div>
            <div style={{ fontSize:11, color:'var(--t3)', marginTop:2 }}>Posición relativa EMA rápida vs lenta · última vela</div>
          </div>
          {pairStates.length === 0 ? (
            <div style={{ padding:'20px', textAlign:'center', color:'var(--t3)', fontSize:12, background:'var(--bg2)', borderRadius:8 }}>
              {chartStatus === 'ok' ? 'Habilitá pares para este intervalo.' : 'Cargá datos para ver estado.'}
            </div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {pairStates.map((row, i) => {
                const diff = ((row.fast - row.slow) / row.slow * 100).toFixed(2)
                return (
                  <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', background:'var(--bg2)', borderRadius:8, fontSize:12 }}>
                    <div style={{ width:8, height:8, borderRadius:'50%', background: row.bull?'var(--green)':'var(--red)', flexShrink:0 }}/>
                    <div style={{ flex:1 }}>
                      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                        <span style={{ fontWeight:500, fontFamily:'var(--mono)', fontSize:11 }}>{row.label}</span>
                        <span style={{ fontSize:10, color:'var(--t3)' }}>{row.tf}</span>
                      </div>
                      <div style={{ display:'flex', gap:12, color:'var(--t3)', fontSize:11 }}>
                        <span>Rápida: <span style={{ color:'var(--t1)', fontFamily:'var(--mono)' }}>${row.fast.toFixed(2)}</span></span>
                        <span>Lenta: <span style={{ color:'var(--t1)', fontFamily:'var(--mono)' }}>${row.slow.toFixed(2)}</span></span>
                      </div>
                    </div>
                    <div style={{ textAlign:'right' }}>
                      <div style={{ fontFamily:'var(--mono)', fontSize:13, color: row.bull?'var(--green)':'var(--red)', fontWeight:300 }}>
                        {row.bull ? '+' : ''}{diff}%
                      </div>
                      <div style={{ fontSize:10, color: row.bull?'var(--green)':'var(--red)', marginTop:2 }}>
                        {row.bull ? '▲ alcista' : '▼ bajista'}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      {/* CONFIGURADOR DE PARES */}
      <Card>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
          <div>
            <div style={{ fontSize:13, fontWeight:500 }}>Configuración de cruces</div>
            <div style={{ fontSize:11, color:'var(--t3)', marginTop:2 }}>Definí pares EMA rápida / lenta por temporalidad</div>
          </div>
          <div style={{ fontSize:11, color:'var(--t3)' }}>Máx. 4 pares</div>
        </div>

        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {pairs.map((pair, i) => {
            const color = CROSS_COLORS[i]
            return (
              <div key={pair.id} style={{
                display:'flex', alignItems:'center', gap:10,
                padding:'10px 14px', background:'var(--bg2)', borderRadius:10,
                border:'1px solid var(--border)', opacity: pair.enabled ? 1 : 0.45, transition:'opacity .2s',
              }}>
                <div style={{ width:10, height:10, borderRadius:'50%', background:color, flexShrink:0 }}/>
                <span style={{ fontSize:13, fontWeight:500, color, minWidth:52 }}>Par {i+1}</span>

                <div style={{ display:'flex', alignItems:'center', gap:5, fontSize:12, color:'var(--t3)' }}>
                  <span>Rápida:</span>
                  <input type="number" min="1" max="999" value={pair.fast}
                    onChange={e => updatePair(pair.id, 'fast', parseInt(e.target.value)||1)}
                    style={{ width:52, background:'var(--bg3)', border:'1px solid var(--border)', borderRadius:6, padding:'4px 8px', fontSize:12, color:'var(--t1)', textAlign:'center', outline:'none', fontFamily:'var(--mono)' }}
                  />
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:5, fontSize:12, color:'var(--t3)' }}>
                  <span>Lenta:</span>
                  <input type="number" min="1" max="999" value={pair.slow}
                    onChange={e => updatePair(pair.id, 'slow', parseInt(e.target.value)||1)}
                    style={{ width:52, background:'var(--bg3)', border:'1px solid var(--border)', borderRadius:6, padding:'4px 8px', fontSize:12, color:'var(--t1)', textAlign:'center', outline:'none', fontFamily:'var(--mono)' }}
                  />
                </div>

                <div style={{ display:'flex', gap:4, marginLeft:4 }}>
                  {PERIODS.map(tf => (
                    <button key={tf} onClick={() => toggleTF(pair.id, tf)} style={{
                      padding:'3px 8px', borderRadius:6, fontSize:11, border:'1px solid',
                      borderColor: pair.timeframes.includes(tf) ? 'var(--border-hi)' : 'var(--border)',
                      background:  pair.timeframes.includes(tf) ? 'var(--bg3)' : 'transparent',
                      color:       pair.timeframes.includes(tf) ? 'var(--t1)'  : 'var(--t3)',
                      cursor:'pointer', transition:'all .12s',
                    }}>{tf}</button>
                  ))}
                </div>

                <div style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:8 }}>
                  {pairs.length > 1 && (
                    <button onClick={() => removePair(pair.id)} style={{ width:22, height:22, borderRadius:5, background:'transparent', border:'none', color:'var(--t3)', cursor:'pointer', fontSize:13 }}>✕</button>
                  )}
                  <div style={{ position:'relative', width:34, height:18, flexShrink:0 }}>
                    <input type="checkbox" checked={pair.enabled}
                      onChange={() => updatePair(pair.id, 'enabled', !pair.enabled)}
                      style={{ position:'absolute', opacity:0, width:'100%', height:'100%', cursor:'pointer', margin:0, zIndex:1 }}
                    />
                    <div style={{ width:34, height:18, background:pair.enabled?'var(--accent)':'var(--bg3)', borderRadius:9, border:`1px solid ${pair.enabled?'var(--accent)':'var(--border)'}`, transition:'background .2s' }}/>
                    <div style={{ position:'absolute', top:2, left:2, width:14, height:14, background:'#fff', borderRadius:'50%', transition:'transform .2s', pointerEvents:'none', transform:pair.enabled?'translateX(16px)':'translateX(0)' }}/>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {pairs.length < 4 && (
          <button onClick={addPair} style={{
            display:'flex', alignItems:'center', gap:8, padding:'9px 14px', borderRadius:10,
            border:'1px dashed var(--border)', background:'transparent', color:'var(--t3)',
            fontSize:12, cursor:'pointer', width:'100%', marginTop:8, transition:'all .15s', fontFamily:'var(--font)',
          }}
            onMouseEnter={e => { e.currentTarget.style.borderColor='var(--accent)'; e.currentTarget.style.color='var(--accent)' }}
            onMouseLeave={e => { e.currentTarget.style.borderColor='var(--border)';  e.currentTarget.style.color='var(--t3)' }}
          >
            <span style={{ fontSize:16, lineHeight:1, color:'var(--accent)' }}>+</span>
            Agregar par de cruce
          </button>
        )}
      </Card>
    </>
  )
}
