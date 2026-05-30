import React, { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { PageHeader, Card } from '../components/UI'

const API       = 'http://localhost:5000'
const INTERVALS = ['1m','5m','15m','30m','1h','1d','1wk']

export default function DescargaDatos() {
  const [form, setForm]             = useState({ ticker:'', start_date:'', end_date:'', interval:'15m' })
  const [tickerMode, setTickerMode] = useState('portfolio') // 'portfolio' | 'custom'
  const [activeSymbols, setActiveSymbols] = useState([])
  const [loading, setLoading]       = useState(false)
  const [status, setStatus]         = useState(null)   // {type:'ok'|'err', msg}
  const [catalog, setCatalog]       = useState([])
  const [catLoading, setCatLoading] = useState(false)
  const [bulkMode, setBulkMode]       = useState(false)
  const [bulkStartDate, setBulkStartDate] = useState('')
  const [bulkDate, setBulkDate]       = useState('')
  const [bulkProgress, setBulkProgress] = useState(null) // {done, total, current, errors}

  const loadCatalog = useCallback(async () => {
    setCatLoading(true)
    try {
      const res = await axios.get(`${API}/api/ohlcv/catalog`)
      setCatalog(res.data)
    } catch {
      /* ignore */
    } finally {
      setCatLoading(false)
    }
  }, [])

  useEffect(() => { loadCatalog() }, [loadCatalog])

  useEffect(() => {
    axios.get(`${API}/api/portfolio/symbols`)
      .then(res => {
        const active = res.data.filter(s => s.active).map(s => s.ticker)
        setActiveSymbols(active)
        if (active.length > 0) setForm(f => ({ ...f, ticker: active[0] }))
      })
      .catch(() => setTickerMode('custom'))
  }, [])

  const handleFetch = async () => {
    if (!form.ticker || !form.start_date || !form.end_date) {
      setStatus({ type:'err', msg:'Completá ticker, fecha inicio y fecha fin.' })
      return
    }
    setLoading(true)
    setStatus(null)
    try {
      const res = await axios.post(`${API}/api/ohlcv/fetch`, {
        ...form,
        ticker: form.ticker.toUpperCase(),
      })
      const { ticker: t, interval: iv, inserted, skipped, rows } = res.data
      setStatus({ type:'ok', msg:`${t} · ${iv} — ${inserted} velas nuevas añadidas · ${skipped} ya existían · ${rows.toLocaleString()} total` })
      loadCatalog()
    } catch (err) {
      setStatus({ type:'err', msg: err.response?.data?.error || 'Error al obtener datos.' })
    } finally {
      setLoading(false)
    }
  }

  const handleFetchAll = async () => {
    if (!bulkDate) {
      setStatus({ type:'err', msg:'Seleccioná una fecha destino.' })
      return
    }
    if (activeSymbols.length === 0) {
      setStatus({ type:'err', msg:'No hay símbolos activos en el portfolio.' })
      return
    }
    setLoading(true)
    setStatus(null)
    setBulkProgress({ done: 0, total: activeSymbols.length, current: activeSymbols[0], errors: [] })

    let totalInserted = 0
    let totalSkipped  = 0
    const errors = []

    for (let i = 0; i < activeSymbols.length; i++) {
      const ticker = activeSymbols[i]
      setBulkProgress({ done: i, total: activeSymbols.length, current: ticker, errors })

      // Resolve start_date: explicit > last catalog end_date > 1 year back
      let startDate = bulkStartDate
      if (!startDate) {
        const entry = catalog.find(r => r.ticker === ticker && r.interval === form.interval)
        if (entry?.end_date) {
          startDate = entry.end_date
        } else {
          const d = new Date(bulkDate)
          d.setFullYear(d.getFullYear() - 1)
          startDate = d.toISOString().slice(0, 10)
        }
      }

      try {
        const res = await axios.post(`${API}/api/ohlcv/fetch`, {
          ticker,
          start_date: startDate,
          end_date:   bulkDate,
          interval:   form.interval,
        })
        totalInserted += res.data.inserted || 0
        totalSkipped  += res.data.skipped  || 0
      } catch (err) {
        errors.push(ticker)
      }
      loadCatalog()
    }

    setBulkProgress(null)
    setLoading(false)

    if (errors.length > 0) {
      setStatus({ type:'err', msg:`${errors.length} error(es): ${errors.join(', ')} · ${totalInserted} velas nuevas añadidas` })
    } else {
      setStatus({ type:'ok', msg:`${activeSymbols.length} símbolos actualizados · ${totalInserted} velas nuevas · ${totalSkipped} ya existían` })
    }
  }

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/api/ohlcv/catalog/${id}`)
      setCatalog(prev => prev.filter(r => r.id !== id))
    } catch { /* ignore */ }
  }

  const applyRange = (days) => {
    const end   = new Date()
    const start = new Date()
    start.setDate(end.getDate() - days)
    const fmt = d => d.toISOString().slice(0, 10)
    setForm(f => ({ ...f, start_date: fmt(start), end_date: fmt(end) }))
  }

  const QUICK_RANGES = [
    { label:'1D',  days:1   },
    { label:'1S',  days:7   },
    { label:'1M',  days:30  },
    { label:'3M',  days:90  },
    { label:'6M',  days:180 },
    { label:'1A',  days:365 },
    { label:'2A',  days:730 },
  ]

  const inputStyle = {
    background:'var(--bg3)', border:'1px solid var(--border)', borderRadius:7,
    padding:'6px 10px', fontSize:12, color:'var(--t1)', outline:'none',
    fontFamily:'var(--mono)',
  }

  const totalRows = catalog.reduce((acc, r) => acc + (r.rows || 0), 0)

  return (
    <>
      <PageHeader
        title="Download Data"
        sub="Descarga velas OHLCV desde yfinance y guárdalas en la base de datos local"
      />

      {/* ── Formulario ── */}
      <Card style={{ marginBottom:14 }}>
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:13, fontWeight:500 }}>Descargar datos históricos</div>
          <div style={{ fontSize:11, color:'var(--t3)', marginTop:2 }}>
            Datos intradía (≤1h) disponibles hasta 60 días atrás · Diario (1d/1wk) sin límite de fecha
          </div>
        </div>

        {/* Bulk mode toggle */}
        <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:14 }}>
          <label style={{ display:'flex', alignItems:'center', gap:7, cursor:'pointer', userSelect:'none' }}>
            <input
              type="checkbox"
              checked={bulkMode}
              onChange={e => { setBulkMode(e.target.checked); setStatus(null) }}
              style={{ accentColor:'var(--accent)', width:14, height:14, cursor:'pointer' }}
            />
            <span style={{ fontSize:12, color:'var(--t2)', fontWeight:500 }}>
              Actualizar todos los símbolos hasta una fecha determinada
            </span>
          </label>
        </div>

        {bulkMode ? (
          <div style={{ display:'flex', alignItems:'flex-end', gap:12, flexWrap:'wrap' }}>
            {/* Fecha desde */}
            <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
              <label style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em' }}>Fecha desde <span style={{ color:'var(--t3)', fontWeight:400 }}>(opcional)</span></label>
              <input
                type="date" value={bulkStartDate}
                onChange={e => setBulkStartDate(e.target.value)}
                style={{ ...inputStyle, colorScheme:'dark' }}
              />
            </div>

            {/* Fecha hasta */}
            <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
              <label style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em' }}>Fecha hasta</label>
              <input
                type="date" value={bulkDate}
                onChange={e => setBulkDate(e.target.value)}
                style={{ ...inputStyle, colorScheme:'dark' }}
              />
            </div>

            {/* Intervalo */}
            <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
              <label style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em' }}>Intervalo</label>
              <select
                value={form.interval}
                onChange={e => setForm(f => ({ ...f, interval: e.target.value }))}
                style={{ ...inputStyle, cursor:'pointer' }}
              >
                {INTERVALS.map(i => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>

            {/* Info */}
            <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
              <div style={{ fontSize:10, color:'transparent' }}>.</div>
              <div style={{ fontSize:11, color:'var(--t3)', padding:'7px 0' }}>
                {activeSymbols.length} símbolo{activeSymbols.length !== 1 ? 's' : ''} activos en portfolio
              </div>
            </div>

            {/* Botón bulk */}
            <button
              onClick={handleFetchAll}
              disabled={loading || activeSymbols.length === 0}
              style={{
                padding:'7px 20px', borderRadius:7, fontSize:12, fontWeight:500,
                background: (loading || activeSymbols.length === 0) ? 'var(--bg3)' : 'var(--accent)',
                color:      (loading || activeSymbols.length === 0) ? 'var(--t3)'  : '#fff',
                border:'none', cursor: (loading || activeSymbols.length === 0) ? 'default' : 'pointer',
                transition:'all .15s', flexShrink:0,
              }}
            >
              {loading ? `Actualizando…` : `↻ Actualizar todos (${activeSymbols.length})`}
            </button>
          </div>
        ) : (
        <div style={{ display:'flex', alignItems:'flex-end', gap:12, flexWrap:'wrap' }}>
          {/* Ticker */}
          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:0 }}>
              <label style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em' }}>Ticker</label>
              <div style={{ display:'flex', gap:2, marginLeft:'auto' }}>
                {['portfolio','custom'].map(mode => (
                  <button key={mode} onClick={() => {
                    setTickerMode(mode)
                    if (mode === 'portfolio' && activeSymbols.length > 0)
                      setForm(f => ({ ...f, ticker: activeSymbols[0] }))
                    else if (mode === 'custom')
                      setForm(f => ({ ...f, ticker: '' }))
                  }} style={{
                    fontSize:10, padding:'2px 7px', borderRadius:4, cursor:'pointer',
                    border: tickerMode===mode ? '1px solid var(--accent)' : '1px solid var(--border)',
                    background: tickerMode===mode ? 'rgba(99,102,241,0.12)' : 'transparent',
                    color: tickerMode===mode ? 'var(--accent)' : 'var(--t3)',
                  }}>
                    {mode === 'portfolio' ? 'Portfolio' : 'Nuevo'}
                  </button>
                ))}
              </div>
            </div>
            {tickerMode === 'portfolio' ? (
              <select
                value={form.ticker}
                onChange={e => setForm(f => ({ ...f, ticker: e.target.value }))}
                style={{ ...inputStyle, cursor:'pointer', minWidth:110 }}
              >
                {activeSymbols.length === 0
                  ? <option disabled value=''>Sin activos</option>
                  : activeSymbols.map(t => <option key={t} value={t}>{t}</option>)
                }
              </select>
            ) : (
              <input
                value={form.ticker}
                onChange={e => setForm(f => ({ ...f, ticker: e.target.value.toUpperCase() }))}
                placeholder="AAPL"
                style={{ ...inputStyle, width:88 }}
              />
            )}
          </div>

          {/* Fecha inicio */}
          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
            <label style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em' }}>Fecha inicio</label>
            <input
              type="date" value={form.start_date}
              onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
              style={{ ...inputStyle, colorScheme:'dark' }}
            />
          </div>

          {/* Fecha fin */}
          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
            <label style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em' }}>Fecha fin</label>
            <input
              type="date" value={form.end_date}
              onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))}
              style={{ ...inputStyle, colorScheme:'dark' }}
            />
          </div>

          {/* Rangos rápidos */}
          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
            <label style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em' }}>Rango rápido</label>
            <div style={{ display:'flex', gap:3 }}>
              {QUICK_RANGES.map(({ label, days }) => (
                <button key={label} onClick={() => applyRange(days)} style={{
                  padding:'5px 9px', borderRadius:6, fontSize:11, fontWeight:500,
                  border:'1px solid var(--border)', background:'transparent',
                  color:'var(--t2)', cursor:'pointer', transition:'all .12s',
                  fontFamily:'var(--mono)',
                }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor='var(--accent)'; e.currentTarget.style.color='var(--accent)' }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor='var(--border)';  e.currentTarget.style.color='var(--t2)' }}
                >{label}</button>
              ))}
            </div>
          </div>

          {/* Intervalo */}
          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
            <label style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em' }}>Intervalo</label>
            <select
              value={form.interval}
              onChange={e => setForm(f => ({ ...f, interval: e.target.value }))}
              style={{ ...inputStyle, cursor:'pointer' }}
            >
              {INTERVALS.map(i => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>

          {/* Botón */}
          <button
            onClick={handleFetch}
            disabled={loading}
            style={{
              padding:'7px 20px', borderRadius:7, fontSize:12, fontWeight:500,
              background: loading ? 'var(--bg3)' : 'var(--accent)',
              color:      loading ? 'var(--t3)'  : '#fff',
              border:'none', cursor: loading ? 'default' : 'pointer',
              transition:'all .15s', flexShrink:0,
            }}
          >
            {loading ? 'Descargando…' : '↓ Descargar y guardar'}
          </button>
        </div>
        )} {/* end bulkMode ternary */}

        {/* Progreso bulk */}
        {bulkProgress && (
          <div style={{ marginTop:12 }}>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'var(--t3)', marginBottom:5 }}>
              <span>Procesando <span style={{ color:'var(--accent)', fontFamily:'var(--mono)', fontWeight:600 }}>{bulkProgress.current}</span></span>
              <span style={{ fontFamily:'var(--mono)' }}>{bulkProgress.done} / {bulkProgress.total}</span>
            </div>
            <div style={{ height:4, borderRadius:4, background:'var(--bg3)', overflow:'hidden' }}>
              <div style={{
                height:'100%', borderRadius:4, background:'var(--accent)',
                width: `${(bulkProgress.done / bulkProgress.total) * 100}%`,
                transition:'width .3s ease',
              }} />
            </div>
          </div>
        )}

        {/* Status */}
        {status && (
          <div style={{
            marginTop:12, padding:'8px 12px', borderRadius:7, fontSize:12,
            background: status.type==='ok' ? 'rgba(34,209,151,0.1)' : 'rgba(255,92,122,0.1)',
            color:      status.type==='ok' ? 'var(--green)'          : 'var(--red)',
            border:     `1px solid ${status.type==='ok' ? 'rgba(34,209,151,0.25)' : 'rgba(255,92,122,0.25)'}`,
          }}>
            {status.type==='ok' ? '✓ ' : '✕ '}{status.msg}
          </div>
        )}
      </Card>

      {/* ── Catálogo ── */}
      <Card>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
          <div>
            <div style={{ fontSize:13, fontWeight:500 }}>Catálogo de datos almacenados</div>
            <div style={{ fontSize:11, color:'var(--t3)', marginTop:2 }}>
              {catalog.length} registro{catalog.length !== 1 ? 's' : ''} · {totalRows.toLocaleString()} velas en total
            </div>
          </div>
          <button
            onClick={loadCatalog}
            style={{
              fontSize:11, color:'var(--t3)', background:'transparent',
              border:'1px solid var(--border)', borderRadius:6,
              padding:'4px 10px', cursor:'pointer',
            }}
          >
            {catLoading ? '…' : '↻ Actualizar'}
          </button>
        </div>

        {catalog.length === 0 ? (
          <div style={{
            padding:'32px', textAlign:'center', color:'var(--t3)', fontSize:12,
            background:'var(--bg2)', borderRadius:8,
          }}>
            No hay datos almacenados aún. Usá el formulario de arriba para descargar.
          </div>
        ) : (
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12, tableLayout:'fixed' }}>
            <thead>
              <tr>
                {['Ticker','Intervalo','Desde','Hasta','Velas','Descargado',''].map(h => (
                  <th key={h} style={{
                    textAlign:'left', padding:'0 10px 10px',
                    color:'var(--t3)', fontWeight:500, fontSize:10,
                    textTransform:'uppercase', letterSpacing:'.06em',
                    borderBottom:'1px solid var(--border)',
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {catalog.map(row => (
                <tr key={row.id} style={{ transition:'background .1s' }}
                  onMouseEnter={e => e.currentTarget.style.background='var(--bg2)'}
                  onMouseLeave={e => e.currentTarget.style.background='transparent'}
                >
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', fontWeight:600, color:'var(--accent)' }}>
                    {row.ticker}
                  </td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)' }}>
                    <span style={{ background:'var(--bg3)', borderRadius:5, padding:'2px 8px', fontFamily:'var(--mono)', fontSize:11 }}>
                      {row.interval}
                    </span>
                  </td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', color:'var(--t2)' }}>
                    {row.start_date}
                  </td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', color:'var(--t2)' }}>
                    {row.end_date}
                  </td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', color:'var(--t1)' }}>
                    {(row.rows || 0).toLocaleString()}
                  </td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', color:'var(--t3)', fontSize:11 }}>
                    {row.fetched_at?.slice(0,16).replace('T',' ')}
                  </td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', textAlign:'right' }}>
                    <button
                      onClick={() => handleDelete(row.id)}
                      style={{
                        background:'transparent', border:'none',
                        color:'var(--t3)', cursor:'pointer', fontSize:13,
                        padding:'0 4px', borderRadius:4,
                      }}
                      onMouseEnter={e => e.currentTarget.style.color='var(--red)'}
                      onMouseLeave={e => e.currentTarget.style.color='var(--t3)'}
                      title="Eliminar"
                    >✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
