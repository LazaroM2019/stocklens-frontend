import React, { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import { PageHeader, Card, CardHeader } from '../components/UI'

const API = 'http://localhost:5000'

export default function ImportarPortfolio() {
  const [dragging, setDragging]   = useState(false)
  const [loading, setLoading]     = useState(false)
  const [status, setStatus]       = useState(null)   // {type, msg, details}
  const [imports, setImports]     = useState([])
  const [selected, setSelected]   = useState(null)   // import_id para preview
  const [trades, setTrades]       = useState([])
  const fileRef                   = useRef()

  const loadImports = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/api/portfolio/imports`)
      setImports(res.data)
    } catch { /* ignore */ }
  }, [])

  useEffect(() => { loadImports() }, [loadImports])

  const loadTrades = async (importId) => {
    if (selected === importId) { setSelected(null); setTrades([]); return }
    try {
      const res = await axios.get(`${API}/api/portfolio/trades?import_id=${importId}`)
      setTrades(res.data)
      setSelected(importId)
    } catch { /* ignore */ }
  }

  const upload = async (file) => {
    if (!file) return
    setLoading(true)
    setStatus(null)
    const fd = new FormData()
    fd.append('file', file)
    try {
      const res = await axios.post(`${API}/api/portfolio/csv`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      const d = res.data
      setStatus({
        type: 'ok',
        msg:  `Importado: ${d.rows} operaciones · ${d.filename}`,
        details: d.errors?.length ? d.errors : null,
      })
      loadImports()
    } catch (err) {
      const d = err.response?.data
      setStatus({
        type: 'err',
        msg:  d?.error || 'Error al importar.',
        details: d?.details || (d?.columns_found ? [`Columnas detectadas: ${d.columns_found.join(', ')}`, d.hint] : null),
      })
    } finally {
      setLoading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) upload(file)
  }

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/api/portfolio/imports/${id}`)
      setImports(prev => prev.filter(r => r.id !== id))
      if (selected === id) { setSelected(null); setTrades([]) }
    } catch { /* ignore */ }
  }

  const TYPE_COLORS = { buy: 'var(--green)', sell: 'var(--red)' }

  return (
    <>
      <PageHeader title="Portfolio · Importar CSV" sub="Cargá tu historial de operaciones desde un archivo CSV" />

      {/* ── Zona de carga ── */}
      <Card style={{ marginBottom:14 }}>
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
          style={{
            border: `2px dashed ${dragging ? 'var(--accent)' : 'var(--border)'}`,
            borderRadius: 10,
            padding: '36px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            background: dragging ? 'var(--accent-d)' : 'transparent',
            transition: 'all .15s',
          }}
        >
          <div style={{ fontSize: 28, marginBottom: 8, opacity: .5 }}>📂</div>
          <div style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 4 }}>
            {loading ? 'Procesando…' : 'Arrastrá tu CSV aquí o hacé click para seleccionar'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--t3)' }}>
            Solo archivos .csv · columnas: <span style={{ fontFamily:'var(--mono)' }}>ticker, date, type, qty, price</span> + opcionales: commission, notes
          </div>
          <input ref={fileRef} type="file" accept=".csv" style={{ display:'none' }}
            onChange={e => upload(e.target.files[0])} />
        </div>

        {/* Status */}
        {status && (
          <div style={{
            marginTop: 12, padding: '10px 14px', borderRadius: 8, fontSize: 12,
            background: status.type==='ok' ? 'rgba(34,209,151,0.08)' : 'rgba(255,92,122,0.08)',
            color:      status.type==='ok' ? 'var(--green)'           : 'var(--red)',
            border:     `1px solid ${status.type==='ok' ? 'rgba(34,209,151,0.2)' : 'rgba(255,92,122,0.2)'}`,
          }}>
            <div>{status.type==='ok' ? '✓ ' : '✕ '}{status.msg}</div>
            {status.details?.map((d, i) => (
              <div key={i} style={{ fontSize:11, marginTop:4, opacity:.8 }}>· {d}</div>
            ))}
          </div>
        )}

        {/* Formato esperado */}
        <details style={{ marginTop:14 }}>
          <summary style={{ fontSize:11, color:'var(--t3)', cursor:'pointer', userSelect:'none' }}>
            Ver formato esperado del CSV
          </summary>
          <div style={{ marginTop:10, background:'var(--bg3)', borderRadius:8, padding:'12px 14px', fontSize:11, fontFamily:'var(--mono)', color:'var(--t2)', lineHeight:1.8, overflowX:'auto' }}>
            <div style={{ color:'var(--t3)', marginBottom:4 }}># Columnas requeridas</div>
            <div>ticker,date,type,qty,price,commission,notes</div>
            <div>AAPL,2024-01-15,buy,10,182.50,1.00,Compra inicial</div>
            <div>NVDA,2024-02-20,buy,5,620.00,1.00,</div>
            <div>TSLA,2024-03-10,sell,5,178.00,1.00,Stop loss</div>
            <div style={{ color:'var(--t3)', marginTop:8, marginBottom:4 }}># Alias aceptados por columna</div>
            <div>ticker → symbol, stock, instrumento</div>
            <div>date   → fecha, trade_date, tradedate</div>
            <div>type   → action, side, tipo  (valores: buy/sell o compra/venta)</div>
            <div>qty    → quantity, shares, cantidad</div>
            <div>price  → unit_price, trade_price, precio</div>
          </div>
        </details>
      </Card>

      {/* ── Historial de importaciones ── */}
      <Card>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
          <div>
            <div style={{ fontSize:13, fontWeight:500 }}>Historial de importaciones</div>
            <div style={{ fontSize:11, color:'var(--t3)', marginTop:2 }}>
              {imports.length} archivo{imports.length !== 1 ? 's' : ''} importado{imports.length !== 1 ? 's' : ''}
            </div>
          </div>
          <button onClick={loadImports} style={{ fontSize:11, color:'var(--t3)', background:'transparent', border:'1px solid var(--border)', borderRadius:6, padding:'4px 10px', cursor:'pointer' }}>
            ↻ Actualizar
          </button>
        </div>

        {imports.length === 0 ? (
          <div style={{ padding:'28px', textAlign:'center', color:'var(--t3)', fontSize:12, background:'var(--bg2)', borderRadius:8 }}>
            No hay importaciones todavía.
          </div>
        ) : (
          <>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12, tableLayout:'fixed' }}>
              <thead>
                <tr>
                  {['Archivo','Operaciones','Estado','Importado','',''].map(h => (
                    <th key={h} style={{ textAlign:'left', padding:'0 10px 10px', color:'var(--t3)', fontWeight:500, fontSize:10, textTransform:'uppercase', letterSpacing:'.06em', borderBottom:'1px solid var(--border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {imports.map(imp => (
                  <React.Fragment key={imp.id}>
                    <tr
                      onMouseEnter={e => e.currentTarget.style.background='var(--bg2)'}
                      onMouseLeave={e => e.currentTarget.style.background='transparent'}
                    >
                      <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', fontSize:11, color:'var(--t1)' }}>
                        📄 {imp.filename}
                      </td>
                      <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', color:'var(--accent)' }}>
                        {imp.rows.toLocaleString()}
                      </td>
                      <td style={{ padding:'10px', borderBottom:'1px solid var(--border)' }}>
                        <span style={{ fontSize:10, padding:'2px 8px', borderRadius:5, background:'rgba(34,209,151,0.1)', color:'var(--green)' }}>
                          {imp.status}
                        </span>
                      </td>
                      <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', color:'var(--t3)', fontSize:11 }}>
                        {imp.uploaded_at?.slice(0,16).replace('T',' ')}
                      </td>
                      <td style={{ padding:'10px', borderBottom:'1px solid var(--border)' }}>
                        <button
                          onClick={() => loadTrades(imp.id)}
                          style={{ fontSize:11, color: selected===imp.id ? 'var(--accent)' : 'var(--t3)', background:'transparent', border:'1px solid var(--border)', borderRadius:5, padding:'3px 9px', cursor:'pointer' }}
                        >
                          {selected===imp.id ? '▲ Ocultar' : '▼ Ver ops'}
                        </button>
                      </td>
                      <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', textAlign:'right' }}>
                        <button
                          onClick={() => handleDelete(imp.id)}
                          style={{ background:'transparent', border:'none', color:'var(--t3)', cursor:'pointer', fontSize:13, padding:'0 4px' }}
                          onMouseEnter={e => e.currentTarget.style.color='var(--red)'}
                          onMouseLeave={e => e.currentTarget.style.color='var(--t3)'}
                          title="Eliminar importación"
                        >✕</button>
                      </td>
                    </tr>

                    {/* Detalle de operaciones */}
                    {selected === imp.id && trades.length > 0 && (
                      <tr>
                        <td colSpan="6" style={{ padding:'0 0 10px', borderBottom:'1px solid var(--border)' }}>
                          <div style={{ background:'var(--bg2)', borderRadius:8, margin:'4px 0', overflow:'hidden' }}>
                            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:11 }}>
                              <thead>
                                <tr>
                                  {['Ticker','Fecha','Tipo','Cantidad','Precio','Comisión','Notas'].map(h => (
                                    <th key={h} style={{ textAlign:'left', padding:'8px 10px', color:'var(--t3)', fontWeight:500, fontSize:10, textTransform:'uppercase', letterSpacing:'.06em', borderBottom:'1px solid var(--border)' }}>{h}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {trades.map(t => (
                                  <tr key={t.id}>
                                    <td style={{ padding:'7px 10px', borderBottom:'1px solid rgba(255,255,255,0.04)', fontFamily:'var(--mono)', fontWeight:600, color:'var(--accent)' }}>{t.ticker}</td>
                                    <td style={{ padding:'7px 10px', borderBottom:'1px solid rgba(255,255,255,0.04)', fontFamily:'var(--mono)', color:'var(--t2)' }}>{t.date}</td>
                                    <td style={{ padding:'7px 10px', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                                      <span style={{ fontSize:10, padding:'2px 7px', borderRadius:4, background: t.type==='buy' ? 'rgba(34,209,151,0.12)' : 'rgba(255,92,122,0.12)', color: TYPE_COLORS[t.type] }}>
                                        {t.type === 'buy' ? '↓ Buy' : '↑ Sell'}
                                      </span>
                                    </td>
                                    <td style={{ padding:'7px 10px', borderBottom:'1px solid rgba(255,255,255,0.04)', fontFamily:'var(--mono)' }}>{t.qty}</td>
                                    <td style={{ padding:'7px 10px', borderBottom:'1px solid rgba(255,255,255,0.04)', fontFamily:'var(--mono)' }}>${t.price.toFixed(2)}</td>
                                    <td style={{ padding:'7px 10px', borderBottom:'1px solid rgba(255,255,255,0.04)', fontFamily:'var(--mono)', color:'var(--t3)' }}>{t.commission > 0 ? `$${t.commission.toFixed(2)}` : '—'}</td>
                                    <td style={{ padding:'7px 10px', borderBottom:'1px solid rgba(255,255,255,0.04)', color:'var(--t3)' }}>{t.notes || '—'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Card>
    </>
  )
}
