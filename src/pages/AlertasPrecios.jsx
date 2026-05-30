import React, { useState } from 'react'
import { PageHeader, Card } from '../components/UI'

const INITIAL_ALERTS = [
  { id:1, ticker:'TSLA', name:'Tesla Inc.',      direction:'down', conditionType:'absolute',     threshold:175,   currentPrice:172.80, progress:0.98, status:'triggered', channels:['email'],        createdAt:'hace 14 min' },
  { id:2, ticker:'NVDA', name:'NVIDIA Corp.',    direction:'up',   conditionType:'absolute',     threshold:900,   currentPrice:875.20, progress:0.88, status:'near',      channels:['push'],         createdAt:'hace 3 días' },
  { id:3, ticker:'AAPL', name:'Apple Inc.',      direction:'down', conditionType:'absolute',     threshold:215,   currentPrice:228.40, progress:0.40, status:'active',    channels:['email'],        createdAt:'20/mar' },
  { id:4, ticker:'MSFT', name:'Microsoft Corp.', direction:'up',   conditionType:'pct_from_buy', threshold:450,   currentPrice:415.60, progress:0.55, status:'active',    channels:['push','email'], createdAt:'18/mar' },
]

const STATUS_CONFIG = {
  triggered: { label:'● Disparada', bg:'var(--red-d)',   color:'var(--red)'   },
  near:      { label:'◐ Cerca',     bg:'var(--amber-d)', color:'var(--amber)' },
  active:    { label:'● Activa',    bg:'var(--blue-d)',  color:'var(--blue)'  },
  paused:    { label:'○ Pausada',   bg:'var(--bg3)',     color:'var(--t3)'    },
}

const CONDITION_TYPES = [
  { id:'absolute',     label:'Precio absoluto',    icon:'$',  sub:'Sube o baja de un valor fijo' },
  { id:'pct_from_date',label:'% desde fecha',       icon:'📅', sub:'Cambia X% desde un día fijo' },
  { id:'pct_from_buy', label:'% desde compra',      icon:'◈',  sub:'Basado en tu P&L del lote' },
]

const LOTS = [
  { value:'aapl-1', label:'AAPL — $165.40 · 12/mar/24', price:165.40 },
  { value:'nvda-1', label:'NVDA — $495.00 · 03/ene/24', price:495.00 },
  { value:'tsla-1', label:'TSLA — $195.00 · 20/feb/24', price:195.00 },
  { value:'msft-1', label:'MSFT — $374.00 · 08/ene/24', price:374.00 },
]

function NewAlertModal({ onClose }) {
  const [condType, setCondType]   = useState('absolute')
  const [direction, setDirection] = useState('down')
  const [ticker, setTicker]       = useState('')
  const [absPrice, setAbsPrice]   = useState('')
  const [refDate, setRefDate]     = useState('')
  const [pctDate, setPctDate]     = useState('')
  const [lotVal, setLotVal]       = useState('')
  const [pctBuy, setPctBuy]       = useState('')
  const [channels, setChannels]   = useState(['email'])
  const [repeat, setRepeat]       = useState('once')

  const toggleChannel = c => setChannels(prev =>
    prev.includes(c) ? prev.filter(x=>x!==c) : [...prev, c]
  )

  const selectedLot = LOTS.find(l => l.value === lotVal)

  const getPreview = () => {
    const t = ticker.toUpperCase() || 'TICKER'
    const dir = direction === 'down' ? 'baje' : 'suba'
    if (condType === 'absolute' && absPrice)
      return `Alertar cuando ${t} ${dir} de $${parseFloat(absPrice).toFixed(2)}`
    if (condType === 'pct_from_date' && refDate && pctDate) {
      const ref = new Date(refDate+'T12:00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'short',year:'numeric'})
      const refPrice = 220
      const calc = (refPrice * (direction==='down' ? 1-pctDate/100 : 1+pctDate/100)).toFixed(2)
      return `Alertar cuando ${t} ${dir} un ${parseFloat(pctDate).toFixed(1)}% desde el ${ref} → umbral: $${calc}`
    }
    if (condType === 'pct_from_buy' && selectedLot && pctBuy) {
      const calc = (selectedLot.price * (direction==='down' ? 1-pctBuy/100 : 1+pctBuy/100)).toFixed(2)
      return `Alertar cuando ${selectedLot.label.split(' —')[0]} ${dir} un ${parseFloat(pctBuy).toFixed(1)}% desde precio de compra $${selectedLot.price.toFixed(2)} → umbral: $${calc}`
    }
    return null
  }
  const preview = getPreview()

  return (
    <div onClick={e=>e.target===e.currentTarget&&onClose()} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.65)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:50 }}>
      <div style={{ background:'var(--bg1)',border:'1px solid var(--border-hi)',borderRadius:'var(--r)',width:440,maxHeight:'90vh',overflowY:'auto' }}>
        <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',padding:'16px 18px',borderBottom:'1px solid var(--border)' }}>
          <div style={{ fontSize:14,fontWeight:500 }}>Nueva alerta de precio</div>
          <button onClick={onClose} style={{ width:26,height:26,borderRadius:7,background:'var(--bg3)',border:'none',color:'var(--t2)',cursor:'pointer',fontSize:14 }}>✕</button>
        </div>
        <div style={{ padding:18 }}>
          {/* Ticker */}
          <div style={{ marginBottom:16 }}>
            <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:6 }}>Ticker</label>
            <input value={ticker} onChange={e=>setTicker(e.target.value)} placeholder="Ej: AAPL, NVDA, TSLA..."
              style={{ width:'100%',background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:8,padding:'9px 12px',fontSize:13,color:'var(--t1)',outline:'none',fontFamily:'var(--font)' }}/>
          </div>

          {/* Condition type */}
          <div style={{ marginBottom:18 }}>
            <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:6 }}>Tipo de condición</label>
            <div style={{ display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8 }}>
              {CONDITION_TYPES.map(ct => (
                <div key={ct.id} onClick={()=>setCondType(ct.id)} style={{
                  padding:'12px 10px',borderRadius:10,textAlign:'center',cursor:'pointer',transition:'all .15s',
                  border:`1px solid ${condType===ct.id?'var(--accent)':'var(--border)'}`,
                  background: condType===ct.id?'var(--accent-d)':'transparent',
                }}>
                  <div style={{ fontSize:20,marginBottom:6,lineHeight:1 }}>{ct.icon}</div>
                  <div style={{ fontSize:12,fontWeight:500 }}>{ct.label}</div>
                  <div style={{ fontSize:10,color:'var(--t3)',marginTop:4 }}>{ct.sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Direction */}
          <div style={{ marginBottom:14 }}>
            <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:6 }}>Dirección</label>
            <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:4,background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:8,padding:3 }}>
              {[{val:'down',label:'↓ Baja de'},{val:'up',label:'↑ Sube de'}].map(d=>(
                <button key={d.val} onClick={()=>setDirection(d.val)} style={{
                  padding:7,borderRadius:6,fontSize:12,border:'none',cursor:'pointer',fontFamily:'var(--font)',
                  background: direction===d.val ? (d.val==='down'?'var(--red-d)':'var(--green-d)') : 'transparent',
                  color:      direction===d.val ? (d.val==='down'?'var(--red)':'var(--green)') : 'var(--t3)',
                  transition:'all .15s',
                }}>{d.label}</button>
              ))}
            </div>
          </div>

          {/* Condition fields */}
          {condType === 'absolute' && (
            <div style={{ background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:10,padding:14,marginBottom:14 }}>
              <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:8 }}>Precio umbral</label>
              <div style={{ position:'relative' }}>
                <span style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',color:'var(--t3)',fontSize:13,pointerEvents:'none' }}>$</span>
                <input type="number" value={absPrice} onChange={e=>setAbsPrice(e.target.value)} placeholder="0.00"
                  style={{ width:'100%',background:'var(--bg3)',border:'1px solid var(--border)',borderRadius:8,padding:'9px 12px 9px 28px',fontSize:13,color:'var(--t1)',outline:'none',fontFamily:'var(--mono)' }}/>
              </div>
            </div>
          )}
          {condType === 'pct_from_date' && (
            <div style={{ background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:10,padding:14,marginBottom:14 }}>
              <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:10 }}>
                <div>
                  <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:6 }}>Fecha de referencia</label>
                  <input type="date" value={refDate} onChange={e=>setRefDate(e.target.value)}
                    style={{ width:'100%',background:'var(--bg3)',border:'1px solid var(--border)',borderRadius:8,padding:'9px 12px',fontSize:13,color:'var(--t1)',outline:'none' }}/>
                </div>
                <div>
                  <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:6 }}>Cambio %</label>
                  <input type="number" min="0" max="100" step="0.1" value={pctDate} onChange={e=>setPctDate(e.target.value)} placeholder="3.0"
                    style={{ width:'100%',background:'var(--bg3)',border:'1px solid var(--border)',borderRadius:8,padding:'9px 12px',fontSize:13,color:'var(--t1)',outline:'none',fontFamily:'var(--mono)' }}/>
                </div>
              </div>
              {refDate && pctDate && (
                <div style={{ display:'flex',alignItems:'center',gap:8,padding:'8px 10px',background:'var(--bg3)',borderRadius:7,fontSize:12 }}>
                  <div style={{ width:6,height:6,borderRadius:'50%',background:'var(--accent)' }}/>
                  <span style={{ color:'var(--t3)' }}>Precio en esa fecha</span>
                  <span style={{ fontFamily:'var(--mono)',marginLeft:'auto' }}>$220.00</span>
                  <span style={{ color:'var(--t3)',marginLeft:8 }}>Umbral</span>
                  <span style={{ fontFamily:'var(--mono)',color:'var(--amber)' }}>${(220*(direction==='down'?1-pctDate/100:1+pctDate/100)).toFixed(2)}</span>
                </div>
              )}
            </div>
          )}
          {condType === 'pct_from_buy' && (
            <div style={{ background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:10,padding:14,marginBottom:14 }}>
              <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:10 }}>
                <div>
                  <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:6 }}>Lote de referencia</label>
                  <select value={lotVal} onChange={e=>setLotVal(e.target.value)}
                    style={{ width:'100%',background:'var(--bg3)',border:'1px solid var(--border)',borderRadius:8,padding:'9px 12px',fontSize:13,color:'var(--t1)',outline:'none',cursor:'pointer' }}>
                    <option value="">Seleccioná un lote</option>
                    {LOTS.map(l=><option key={l.value} value={l.value}>{l.label}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:6 }}>Cambio %</label>
                  <input type="number" min="0" max="100" step="0.1" value={pctBuy} onChange={e=>setPctBuy(e.target.value)} placeholder="3.0"
                    style={{ width:'100%',background:'var(--bg3)',border:'1px solid var(--border)',borderRadius:8,padding:'9px 12px',fontSize:13,color:'var(--t1)',outline:'none',fontFamily:'var(--mono)' }}/>
                </div>
              </div>
              {selectedLot && pctBuy && (
                <div style={{ display:'flex',alignItems:'center',gap:8,padding:'8px 10px',background:'var(--bg3)',borderRadius:7,fontSize:12 }}>
                  <div style={{ width:6,height:6,borderRadius:'50%',background:'var(--accent)' }}/>
                  <span style={{ color:'var(--t3)' }}>Precio de compra</span>
                  <span style={{ fontFamily:'var(--mono)',marginLeft:'auto' }}>${selectedLot.price.toFixed(2)}</span>
                  <span style={{ color:'var(--t3)',marginLeft:8 }}>Umbral</span>
                  <span style={{ fontFamily:'var(--mono)',color:'var(--amber)' }}>${(selectedLot.price*(direction==='down'?1-pctBuy/100:1+pctBuy/100)).toFixed(2)}</span>
                </div>
              )}
            </div>
          )}

          {/* Preview */}
          {preview && (
            <div style={{ background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:8,padding:'12px 14px',marginBottom:14,fontSize:12,color:'var(--t2)',display:'flex',alignItems:'center',gap:8 }}>
              <span style={{ fontSize:16 }}>{direction==='down'?'↓':'↑'}</span>
              <span style={{ flex:1,lineHeight:1.5 }}>{preview}</span>
            </div>
          )}

          <div style={{ height:1,background:'var(--border)',margin:'0 0 14px' }}/>

          {/* Channels */}
          <div style={{ marginBottom:14 }}>
            <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:6 }}>Notificar por</label>
            <div style={{ display:'flex',gap:8 }}>
              {['Email','Push','En app'].map(c=>(
                <div key={c} onClick={()=>toggleChannel(c.toLowerCase())} style={{
                  padding:'6px 12px',borderRadius:20,fontSize:12,cursor:'pointer',transition:'all .15s',
                  border:`1px solid ${channels.includes(c.toLowerCase())?'var(--accent)':'var(--border)'}`,
                  background: channels.includes(c.toLowerCase())?'var(--accent-d)':'transparent',
                  color:      channels.includes(c.toLowerCase())?'var(--accent)':'var(--t3)',
                }}>{c}</div>
              ))}
            </div>
          </div>

          <div>
            <label style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500,display:'block',marginBottom:6 }}>Repetir</label>
            <select value={repeat} onChange={e=>setRepeat(e.target.value)}
              style={{ width:'100%',background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:8,padding:'9px 12px',fontSize:13,color:'var(--t1)',outline:'none',cursor:'pointer' }}>
              <option value="once">Una sola vez</option>
              <option value="always">Cada vez que se cumpla</option>
              <option value="daily">Una vez por día</option>
            </select>
          </div>
        </div>
        <div style={{ padding:'14px 18px',borderTop:'1px solid var(--border)',display:'flex',gap:8 }}>
          <button onClick={onClose} style={{ flex:1,padding:9,borderRadius:8,border:'1px solid var(--border)',background:'transparent',color:'var(--t2)',fontSize:12,cursor:'pointer' }}>Cancelar</button>
          <button style={{ flex:1,padding:9,borderRadius:8,border:'none',background:'var(--accent)',color:'#fff',fontSize:12,fontWeight:500,cursor:'pointer' }}>Guardar alerta</button>
        </div>
      </div>
    </div>
  )
}

export default function AlertasPrecios() {
  const [alerts, setAlerts]     = useState(INITIAL_ALERTS)
  const [filter, setFilter]     = useState('todas')
  const [showModal, setShowModal] = useState(false)
  const [showBanner, setShowBanner] = useState(true)

  const filtered = alerts.filter(a => filter === 'todas' || a.status === filter)
  const triggered = alerts.filter(a => a.status === 'triggered')

  const toggleAlert = id => setAlerts(prev =>
    prev.map(a => a.id===id ? { ...a, status: a.status==='paused'?'active':'paused' } : a)
  )
  const deleteAlert = id => setAlerts(prev => prev.filter(a => a.id !== id))

  return (
    <>
      <PageHeader title="Alertas de precio" sub={`${alerts.length} alertas · ${triggered.length} disparada${triggered.length!==1?'s':''}`}>
        <button onClick={()=>setShowModal(true)} style={{ padding:'9px 16px',borderRadius:8,border:'none',background:'var(--accent)',color:'#fff',fontSize:12,fontWeight:500,cursor:'pointer',display:'flex',alignItems:'center',gap:6 }}>
          <span style={{ fontSize:16,lineHeight:1 }}>+</span> Nueva alerta
        </button>
      </PageHeader>

      {showBanner && triggered.length > 0 && (
        <div style={{ display:'flex',alignItems:'center',gap:8,background:'var(--red-d)',border:'1px solid rgba(255,92,122,0.25)',borderRadius:8,padding:'10px 14px',marginBottom:16,fontSize:12,color:'var(--red)' }}>
          <span style={{ fontSize:16 }}>▲</span>
          <div><strong>TSLA cayó por debajo de $175</strong> — Alerta disparada hace 14 min. Precio actual: $172.80.</div>
          <button onClick={()=>setShowBanner(false)} style={{ marginLeft:'auto',background:'none',border:'none',color:'inherit',cursor:'pointer',fontSize:16,opacity:.6 }}>✕</button>
        </div>
      )}

      <div style={{ display:'flex',alignItems:'center',gap:8,marginBottom:16,flexWrap:'wrap' }}>
        {[
          {key:'todas',label:`Todas (${alerts.length})`},
          {key:'active',label:`Activas (${alerts.filter(a=>a.status==='active').length})`},
          {key:'near',label:`Cerca (${alerts.filter(a=>a.status==='near').length})`},
          {key:'triggered',label:`Disparadas (${triggered.length})`},
          {key:'paused',label:`Pausadas (${alerts.filter(a=>a.status==='paused').length})`},
        ].map(f=>(
          <button key={f.key} onClick={()=>setFilter(f.key)} style={{
            padding:'5px 12px',borderRadius:20,fontSize:12,cursor:'pointer',transition:'all .15s',
            border:`1px solid ${filter===f.key?'var(--border-hi)':'var(--border)'}`,
            background: filter===f.key?'var(--bg2)':'transparent',
            color:      filter===f.key?'var(--t1)':'var(--t3)',
          }}>{f.label}</button>
        ))}
      </div>

      <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12 }}>
        {filtered.map(alert => {
          const sc = STATUS_CONFIG[alert.status] || STATUS_CONFIG.active
          return (
            <div key={alert.id} style={{
              background:'var(--bg1)',
              border:`1px solid ${alert.status==='triggered'?'rgba(255,92,122,0.35)':alert.status==='near'?'rgba(245,166,35,0.35)':'var(--border)'}`,
              background: alert.status==='triggered'?'rgba(255,92,122,0.04)':alert.status==='near'?'rgba(245,166,35,0.04)':'var(--bg1)',
              borderRadius:'var(--r)',padding:16,transition:'border-color .15s',
            }}>
              <div style={{ display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:12 }}>
                <div style={{ display:'flex',alignItems:'center',gap:10 }}>
                  <div style={{ width:36,height:36,borderRadius:10,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'var(--mono)',fontSize:11,fontWeight:500,
                    background:alert.status==='triggered'?'var(--red-d)':alert.status==='near'?'var(--amber-d)':'var(--blue-d)',
                    color:alert.status==='triggered'?'var(--red)':alert.status==='near'?'var(--amber)':'var(--blue)',
                  }}>{alert.ticker}</div>
                  <div>
                    <div style={{ fontFamily:'var(--mono)',fontSize:15,fontWeight:500 }}>{alert.ticker}</div>
                    <div style={{ fontSize:11,color:'var(--t3)',marginTop:2 }}>{alert.name}</div>
                  </div>
                </div>
                <div style={{ display:'flex',gap:6,alignItems:'center' }}>
                  <div style={{ position:'relative',width:36,height:20,flexShrink:0 }}>
                    <input type="checkbox" checked={alert.status!=='paused'} onChange={()=>toggleAlert(alert.id)}
                      style={{ position:'absolute',opacity:0,width:'100%',height:'100%',cursor:'pointer',margin:0,zIndex:1 }}/>
                    <div style={{ width:36,height:20,background:alert.status!=='paused'?'var(--accent)':'var(--bg3)',borderRadius:10,border:`1px solid ${alert.status!=='paused'?'var(--accent)':'var(--border)'}`,transition:'background .2s' }}/>
                    <div style={{ position:'absolute',top:2,left:2,width:16,height:16,background:'#fff',borderRadius:'50%',transition:'transform .2s',pointerEvents:'none',transform:alert.status!=='paused'?'translateX(16px)':'translateX(0)' }}/>
                  </div>
                  <button style={{ width:28,height:28,borderRadius:7,background:'var(--bg3)',border:'1px solid var(--border)',color:'var(--t3)',cursor:'pointer',fontSize:13 }}>✎</button>
                  <button onClick={()=>deleteAlert(alert.id)} style={{ width:28,height:28,borderRadius:7,background:'var(--bg3)',border:'1px solid var(--border)',color:'var(--t3)',cursor:'pointer',fontSize:13 }}>✕</button>
                </div>
              </div>

              <div style={{ background:'var(--bg2)',borderRadius:8,padding:'10px 12px',marginBottom:12,display:'flex',alignItems:'center',gap:8,fontSize:13 }}>
                <span style={{ fontSize:16,color:alert.direction==='down'?'var(--red)':'var(--green)' }}>{alert.direction==='down'?'↓':'↑'}</span>
                <span style={{ flex:1,color:'var(--t2)' }}>Precio {alert.direction==='down'?'baja de':'sube de'}</span>
                <span style={{ fontFamily:'var(--mono)',fontWeight:500 }}>${alert.threshold.toFixed(2)}</span>
              </div>

              <div style={{ marginBottom:10 }}>
                <div style={{ display:'flex',justifyContent:'space-between',fontSize:10,color:'var(--t3)',marginBottom:5 }}>
                  <span>Actual: <strong style={{ color:alert.status==='triggered'?'var(--red)':alert.status==='near'?'var(--amber)':'var(--green)' }}>${alert.currentPrice.toFixed(2)}</strong></span>
                  <span>Umbral: ${alert.threshold.toFixed(2)}</span>
                </div>
                <div style={{ height:4,background:'var(--bg3)',borderRadius:2,overflow:'hidden' }}>
                  <div style={{ height:'100%',width:`${alert.progress*100}%`,borderRadius:2,
                    background:alert.status==='triggered'?'var(--red)':alert.status==='near'?'var(--amber)':'var(--blue)',
                    transition:'width .3s' }}/>
                </div>
              </div>

              <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between' }}>
                <span style={{ fontSize:10,fontWeight:500,padding:'3px 9px',borderRadius:20,background:sc.bg,color:sc.color }}>{sc.label}</span>
                <span style={{ fontSize:10,color:'var(--t3)' }}>{alert.createdAt} · {alert.channels.join(' + ')}</span>
              </div>
            </div>
          )
        })}
      </div>

      {showModal && <NewAlertModal onClose={()=>setShowModal(false)}/>}
    </>
  )
}
