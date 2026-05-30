import React, { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import { PageHeader, Card, CardHeader } from '../components/UI'

const API = 'http://localhost:5000'

export default function CuentaPortfolio() {
  const [movimientos, setMovimientos] = useState([])
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState(null)
  const [tooltip, setTooltip]         = useState(null)  // { x, y, data }
  const svgRef                        = useRef()

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get(`${API}/api/portfolio/account-movements`)
      setMovimientos(res.data)
    } catch {
      setError('No se pudieron cargar los movimientos. ¿Está el backend corriendo?')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const depositos  = movimientos.filter(m => m.type === 'deposit')
  const retiros    = movimientos.filter(m => m.type === 'withdrawal')
  const totalDep   = depositos.reduce((s, m) => s + m.amount, 0)
  const totalRet   = retiros.reduce((s, m) => s + m.amount, 0)
  const capitalNeto = totalDep - totalRet

  // Evolución acumulada ordenada por fecha
  const evolucion = movimientos
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .reduce((acc, m) => {
      const prev = acc.length ? acc[acc.length - 1].acum : 0
      acc.push({ ...m, acum: prev + (m.type === 'deposit' ? m.amount : -m.amount) })
      return acc
    }, [])

  const maxAcum = evolucion.length ? Math.max(...evolucion.map(e => e.acum), 1) : 1

  return (
    <>
      <PageHeader
        title="Portfolio · Cuenta"
        sub="Capital depositado y retirado importado desde CSV"
      >
        <button onClick={loadData} style={{ fontSize:11, color:'var(--t3)', background:'transparent', border:'1px solid var(--border)', borderRadius:6, padding:'4px 10px', cursor:'pointer' }}>
          ↻ Actualizar
        </button>
      </PageHeader>

      {error && (
        <div style={{ padding:'12px 16px', background:'rgba(255,92,122,0.08)', borderRadius:8, color:'var(--red)', fontSize:12, marginBottom:14 }}>
          ✕ {error}
        </div>
      )}

      {/* ── Stats ── */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:14, marginBottom:14 }}>
        {[
          { label:'Total depositado', val:totalDep,    color:'var(--green)',  sign:'+', count: depositos.length },
          { label:'Total retirado',   val:totalRet,    color:'var(--red)',    sign:'-', count: retiros.length   },
          { label:'Capital neto',     val:capitalNeto, color:'var(--accent)', sign: capitalNeto >= 0 ? '' : '-', count: movimientos.length },
        ].map(({ label, val, color, sign, count }) => (
          <Card key={label} style={{ textAlign:'center' }}>
            <div style={{ fontSize:11, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em', marginBottom:8 }}>{label}</div>
            <div style={{ fontFamily:'var(--mono)', fontSize:26, fontWeight:300, color, letterSpacing:'-1px' }}>
              {loading ? '…' : `${sign}$${Math.abs(val).toLocaleString('en', { minimumFractionDigits:2 })}`}
            </div>
            <div style={{ fontSize:11, color:'var(--t3)', marginTop:4 }}>
              {loading ? '' : `${count} movimiento${count !== 1 ? 's' : ''}`}
            </div>
          </Card>
        ))}
      </div>

      {/* ── Gráfico evolución ── */}
      {!loading && evolucion.length > 1 && (
        <Card style={{ marginBottom:14 }}>
          <CardHeader title="Evolución del capital" sub="Acumulado por movimientos del CSV" />
          <div ref={svgRef} style={{ position:'relative' }}>
            <svg width="100%" viewBox="0 0 800 120" preserveAspectRatio="none" style={{ display:'block', marginBottom:4 }}>
              {[30,60,90].map(y => <line key={y} x1="0" y1={y} x2="800" y2={y} stroke="rgba(255,255,255,0.04)" strokeWidth="1"/>)}
              {(() => {
                const step = 760 / (evolucion.length - 1)
                const pts  = evolucion.map((e, i) => `${20 + i * step},${100 - (e.acum / maxAcum) * 90}`)
                const area = `${pts.join(' ')} ${20 + (evolucion.length-1)*step},110 20,110`
                return (
                  <>
                    <polygon points={area} fill="rgba(124,92,252,0.1)"/>
                    <polyline points={pts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    {evolucion.map((e, i) => {
                      const cx = 20 + i * step
                      const cy = 100 - (e.acum / maxAcum) * 90
                      return (
                        <circle key={i}
                          cx={cx} cy={cy} r="5"
                          fill={e.type==='deposit' ? 'var(--green)' : 'var(--red)'}
                          stroke="var(--bg1)" strokeWidth="1.5"
                          style={{ cursor:'pointer' }}
                          onMouseEnter={() => {
                            if (!svgRef.current) return
                            const rect = svgRef.current.getBoundingClientRect()
                            const svgEl = svgRef.current.querySelector('svg')
                            const svgRect = svgEl.getBoundingClientRect()
                            // Convert SVG viewBox coords to % of rendered SVG
                            const xPct = cx / 800
                            const yPct = cy / 120
                            setTooltip({
                              x: xPct * svgRect.width,
                              y: yPct * svgRect.height,
                              data: e,
                            })
                          }}
                          onMouseLeave={() => setTooltip(null)}
                        />
                      )
                    })}
                  </>
                )
              })()}
              {[0, maxAcum/2, maxAcum].map((v, i) => (
                <text key={i} x="4" y={100 - (v/maxAcum)*90 + 4} fill="rgba(255,255,255,0.2)" fontSize="8" fontFamily="monospace">
                  ${(v/1000).toFixed(1)}k
                </text>
              ))}
            </svg>

            {/* Tooltip */}
            {tooltip && (() => {
              const isDeposit = tooltip.data.type === 'deposit'
              const color     = isDeposit ? 'var(--green)' : 'var(--red)'
              const colorBg   = isDeposit ? 'rgba(34,209,151,0.12)' : 'rgba(255,92,122,0.12)'
              const colorBorder = isDeposit ? 'rgba(34,209,151,0.3)' : 'rgba(255,92,122,0.3)'
              // Flip tooltip to left if too close to right edge
              const svgEl   = svgRef.current?.querySelector('svg')
              const svgW    = svgEl?.getBoundingClientRect().width ?? 800
              const tipW    = 160
              const leftPos = tooltip.x + 12 + tipW > svgW ? tooltip.x - tipW - 12 : tooltip.x + 12
              return (
                <div style={{
                  position:'absolute',
                  left: leftPos,
                  top:  tooltip.y - 40,
                  pointerEvents:'none',
                  background:'var(--bg1)',
                  border:`1px solid ${colorBorder}`,
                  borderRadius:8,
                  padding:'8px 12px',
                  fontSize:11,
                  width: tipW,
                  boxShadow:'0 4px 16px rgba(0,0,0,0.4)',
                  zIndex:10,
                }}>
                  <div style={{ fontWeight:500, color, marginBottom:4 }}>
                    {isDeposit ? '↓ Depósito' : '↑ Retiro'}
                  </div>
                  <div style={{ fontFamily:'var(--mono)', fontSize:13, color:'var(--t1)', marginBottom:4 }}>
                    {isDeposit ? '+' : '-'}${tooltip.data.amount.toLocaleString('en', { minimumFractionDigits:2 })}
                  </div>
                  <div style={{ color:'var(--t3)', marginBottom:2 }}>{tooltip.data.date}</div>
                  <div style={{ borderTop:`1px solid ${colorBorder}`, marginTop:6, paddingTop:6 }}>
                    <span style={{ color:'var(--t3)' }}>Acumulado: </span>
                    <span style={{ fontFamily:'var(--mono)', color:'var(--accent)' }}>
                      ${tooltip.data.acum.toLocaleString('en', { minimumFractionDigits:2 })}
                    </span>
                  </div>
                  {tooltip.data.notes && (
                    <div style={{ marginTop:4, color:'var(--t3)', fontSize:10, fontStyle:'italic' }}>
                      {tooltip.data.notes}
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
          <div style={{ display:'flex', gap:16, fontSize:11, color:'var(--t3)' }}>
            <span><span style={{ color:'var(--green)' }}>●</span> Depósito</span>
            <span><span style={{ color:'var(--red)' }}>●</span> Retiro</span>
            <span style={{ marginLeft:'auto' }}>
              Capital neto: <span style={{ color:'var(--accent)', fontFamily:'var(--mono)' }}>
                ${capitalNeto.toLocaleString('en', { minimumFractionDigits:2 })}
              </span>
            </span>
          </div>
        </Card>
      )}

      {/* ── Tabla ── */}
      <Card>
        <div style={{ marginBottom:14 }}>
          <div style={{ fontSize:13, fontWeight:500 }}>Movimientos de cuenta</div>
          <div style={{ fontSize:11, color:'var(--t3)', marginTop:2 }}>
            {loading ? 'Cargando…' : `${movimientos.length} registros importados desde CSV`}
          </div>
        </div>

        {loading ? (
          <div style={{ padding:'32px', textAlign:'center', color:'var(--t3)', fontSize:12 }}>Cargando…</div>
        ) : movimientos.length === 0 ? (
          <div style={{ padding:'32px', textAlign:'center', color:'var(--t3)', fontSize:12, background:'var(--bg2)', borderRadius:8 }}>
            No hay movimientos de cuenta. Importá un CSV en <strong>Portfolio → Importar CSV</strong>.
          </div>
        ) : (
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12, tableLayout:'fixed' }}>
            <thead>
              <tr>
                {['Tipo','Fecha','Monto','Nota','Acumulado'].map(h => (
                  <th key={h} style={{ textAlign:'left', padding:'0 10px 10px', color:'var(--t3)', fontWeight:500, fontSize:10, textTransform:'uppercase', letterSpacing:'.06em', borderBottom:'1px solid var(--border)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {evolucion.map((row, i) => (
                <tr key={i}
                  onMouseEnter={e => e.currentTarget.style.background='var(--bg2)'}
                  onMouseLeave={e => e.currentTarget.style.background='transparent'}
                >
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)' }}>
                    <span style={{
                      fontSize:11, padding:'2px 9px', borderRadius:5, fontWeight:500,
                      background: row.type==='deposit' ? 'rgba(34,209,151,0.12)' : 'rgba(255,92,122,0.12)',
                      color:      row.type==='deposit' ? 'var(--green)'           : 'var(--red)',
                    }}>
                      {row.type==='deposit' ? '↓ Depósito' : '↑ Retiro'}
                    </span>
                  </td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', color:'var(--t2)' }}>{row.date}</td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', fontWeight:500,
                    color: row.type==='deposit' ? 'var(--green)' : 'var(--red)' }}>
                    {row.type==='deposit' ? '+' : '-'}${row.amount.toLocaleString('en', { minimumFractionDigits:2 })}
                  </td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', color:'var(--t3)', fontSize:11 }}>{row.notes || '—'}</td>
                  <td style={{ padding:'10px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', color:'var(--accent)' }}>
                    ${row.acum.toLocaleString('en', { minimumFractionDigits:2 })}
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
