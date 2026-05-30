import React, { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { PageHeader, StatCard, Card, CardHeader } from '../components/UI'

const API = 'http://localhost:5000'

function FIFOModal({ position, lots, onClose }) {
  if (!position) return null

  const buyLots = lots
    .filter(t => t.ticker === position.ticker && t.type === 'buy')
    .sort((a, b) => a.date.localeCompare(b.date))

  const price = position.price ?? 0

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position:'fixed', inset:0, background:'rgba(0,0,0,0.65)',
        display:'flex', alignItems:'center', justifyContent:'flex-end',
        padding:24, zIndex:50,
      }}
    >
      <div style={{
        background:'var(--bg1)', border:'1px solid var(--border-hi)',
        borderRadius:'var(--r)', width:380, maxHeight:'90vh', overflowY:'auto',
        animation:'slideIn .2s ease',
      }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 18px', borderBottom:'1px solid var(--border)' }}>
          <div style={{ fontSize:14, fontWeight:500 }}>Lotes y cola FIFO</div>
          <button onClick={onClose} style={{ width:26, height:26, borderRadius:7, background:'var(--bg3)', border:'none', color:'var(--t2)', fontSize:14, cursor:'pointer' }}>✕</button>
        </div>

        <div style={{ padding:'14px 18px', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:12 }}>
          <div>
            <div style={{ fontFamily:'var(--mono)', fontSize:22, fontWeight:300 }}>{position.ticker}</div>
            <div style={{ fontSize:11, color:'var(--t3)' }}>{position.qty} acciones en cartera</div>
          </div>
          <div style={{ marginLeft:'auto', textAlign:'right' }}>
            <div style={{ fontFamily:'var(--mono)', fontSize:18, fontWeight:300 }}>
              {price ? `$${price.toFixed(2)}` : '—'}
            </div>
            {position.pl_pct != null && (
              <div style={{ fontSize:11, color: position.pl_pct >= 0 ? 'var(--green)' : 'var(--red)' }}>
                {position.pl_pct >= 0 ? '+' : ''}{position.pl_pct.toFixed(2)}%
              </div>
            )}
          </div>
        </div>

        <div style={{ padding:'14px 18px', borderBottom:'1px solid var(--border)' }}>
          <div style={{ fontSize:10, textTransform:'uppercase', letterSpacing:'.08em', color:'var(--t3)', fontWeight:500, marginBottom:10 }}>
            Cola FIFO — orden de venta
          </div>
          <div style={{ background:'var(--amber-d)', border:'1px solid rgba(245,166,35,0.25)', borderRadius:8, padding:'8px 12px', marginBottom:10, fontSize:11, color:'var(--amber)' }}>
            ▲ Al vender, los lotes más antiguos salen primero
          </div>
          {buyLots.length === 0 && (
            <div style={{ fontSize:12, color:'var(--t3)', padding:'8px 0' }}>Sin lotes de compra registrados.</div>
          )}
          {buyLots.map((lot, i) => {
            const lotPl = price ? (price - lot.price) * lot.qty : null
            return (
              <div key={lot.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'7px 0', borderBottom:'1px solid var(--border)', fontSize:12 }}>
                <div style={{
                  width:22, height:22, borderRadius:6,
                  background: i === 0 ? 'var(--amber-d)' : 'var(--bg3)',
                  color: i === 0 ? 'var(--amber)' : 'var(--t3)',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  fontSize:10, fontWeight:500, flexShrink:0,
                }}>{i+1}</div>
                <div style={{ flex:1, color:'var(--t2)', fontFamily:'var(--mono)', fontSize:11 }}>{lot.date}</div>
                <div style={{ fontFamily:'var(--mono)', color:'var(--t2)', width:52, textAlign:'right' }}>{lot.qty} acc.</div>
                <div style={{ fontFamily:'var(--mono)', width:65, textAlign:'right' }}>${lot.price.toFixed(2)}</div>
                {lotPl != null && (
                  <div style={{ fontFamily:'var(--mono)', width:60, textAlign:'right', color: lotPl >= 0 ? 'var(--green)' : 'var(--red)', fontSize:11 }}>
                    {lotPl >= 0 ? '+' : ''}${Math.abs(lotPl).toFixed(0)}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <div style={{ padding:'14px 18px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
          <div>
            <div style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em', marginBottom:4 }}>Costo promedio</div>
            <div style={{ fontFamily:'var(--mono)', fontSize:16, fontWeight:300 }}>${position.avg_cost?.toFixed(2) ?? '—'}</div>
          </div>
          <div>
            <div style={{ fontSize:10, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em', marginBottom:4 }}>P&L realizado</div>
            <div style={{ fontFamily:'var(--mono)', fontSize:16, fontWeight:300, color: position.realized_pl >= 0 ? 'var(--green)' : 'var(--red)' }}>
              {position.realized_pl >= 0 ? '+' : ''}${position.realized_pl?.toFixed(2) ?? '0.00'}
            </div>
          </div>
        </div>
      </div>
      <style>{`@keyframes slideIn { from { transform:translateX(20px); opacity:0 } to { transform:translateX(0); opacity:1 } }`}</style>
    </div>
  )
}

export default function Portfolio() {
  const [positions, setPositions] = useState([])
  const [lots, setLots]           = useState([])
  const [selectedPos, setSelectedPos] = useState(null)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [sumRes, tradesRes] = await Promise.all([
        axios.get(`${API}/api/portfolio/summary`),
        axios.get(`${API}/api/portfolio/trades?category=trade`),
      ])
      setPositions(sumRes.data)
      setLots(tradesRes.data)
    } catch (err) {
      setError('No se pudieron cargar los datos. ¿Está el backend corriendo?')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])


  return (
    <>
      <PageHeader title="Mi portfolio · Estado" sub="Posiciones abiertas calculadas desde operaciones importadas">
        <button onClick={loadData} style={{ fontSize:11, color:'var(--t3)', background:'transparent', border:'1px solid var(--border)', borderRadius:6, padding:'4px 10px', cursor:'pointer' }}>
          ↻ Actualizar
        </button>
      </PageHeader>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(2,1fr)', gap:12, marginBottom:20 }}>
        <StatCard label="Posiciones abiertas" value={loading ? '…' : String(positions.length)} changeDir="none" accentColor="accent" />
        <StatCard label="Total acciones"      value={loading ? '…' : positions.reduce((s, p) => s + p.qty, 0).toLocaleString('en')} changeDir="none" accentColor="green" />
      </div>

      <Card>
        <CardHeader
          title={`Posiciones abiertas (${positions.length})`}
          sub="Hacé clic en una fila para ver lotes y cola FIFO"
        />

        {error && (
          <div style={{ padding:'16px', background:'rgba(255,92,122,0.08)', borderRadius:8, color:'var(--red)', fontSize:12, marginBottom:12 }}>
            ✕ {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding:'32px', textAlign:'center', color:'var(--t3)', fontSize:12 }}>Cargando posiciones…</div>
        ) : positions.length === 0 ? (
          <div style={{ padding:'32px', textAlign:'center', color:'var(--t3)', fontSize:12, background:'var(--bg2)', borderRadius:8 }}>
            No hay posiciones abiertas. Importá un CSV en <strong>Portfolio → Importar CSV</strong>.
          </div>
        ) : (
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12, tableLayout:'fixed' }}>
            <colgroup>
              <col style={{width:'14%'}}/><col style={{width:'72%'}}/><col style={{width:'14%'}}/>
            </colgroup>
            <thead>
              <tr>
                {['Símbolo','Descripción','Acciones'].map((h, i) => (
                  <th key={h} style={{ textAlign: i === 2 ? 'right' : 'left', padding:'0 8px 8px', color:'var(--t3)', fontWeight:500, fontSize:10, textTransform:'uppercase', letterSpacing:'.06em', borderBottom:'1px solid var(--border)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {positions
                .slice()
                .sort((a, b) => b.qty - a.qty)
                .map(pos => (
                <tr key={pos.ticker}
                  onClick={() => setSelectedPos(pos)}
                  style={{ cursor:'pointer' }}
                  onMouseEnter={e => Array.from(e.currentTarget.cells).forEach(c => c.style.background='var(--bg2)')}
                  onMouseLeave={e => Array.from(e.currentTarget.cells).forEach(c => c.style.background='')}
                >
                  <td style={{ padding:'10px 8px', borderBottom:'1px solid var(--border)' }}>
                    <span style={{ fontFamily:'var(--mono)', fontWeight:500, fontSize:13 }}>{pos.ticker}</span>
                  </td>
                  <td style={{ padding:'10px 8px', borderBottom:'1px solid var(--border)', color:'var(--t2)' }}>
                    {pos.description || <span style={{ color:'var(--t3)' }}>—</span>}
                  </td>
                  <td style={{ padding:'10px 8px', borderBottom:'1px solid var(--border)', fontFamily:'var(--mono)', textAlign:'right', fontWeight:500 }}>
                    {pos.qty.toLocaleString('en')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <FIFOModal position={selectedPos} lots={lots} onClose={() => setSelectedPos(null)} />
    </>
  )
}
