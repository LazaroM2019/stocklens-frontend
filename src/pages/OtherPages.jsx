import React from 'react'
import { PageHeader, Card, CardHeader } from '../components/UI'

/* ─── HISTORIAL FIFO ─────────────────────────────────────────────────────── */
export function HistorialFIFO() {
  const lots = [
    { ticker:'AAPL', date:'12/mar/24', qty:10, buyPrice:165.40, currentPrice:228.40, status:'open' },
    { ticker:'AAPL', date:'05/jun/24', qty:8,  buyPrice:192.80, currentPrice:228.40, status:'open' },
    { ticker:'NVDA', date:'03/ene/24', qty:5,  buyPrice:495.00, currentPrice:875.20, status:'open' },
    { ticker:'TSLA', date:'20/feb/24', qty:10, buyPrice:195.00, currentPrice:172.80, status:'open' },
    { ticker:'AAPL', date:'10/ene/23', qty:5,  buyPrice:130.00, sellPrice:178.20,    status:'sold', soldDate:'15/ago/23' },
    { ticker:'MSFT', date:'04/mar/23', qty:3,  buyPrice:260.00, sellPrice:310.50,    status:'sold', soldDate:'02/dic/23' },
  ]

  return (
    <>
      <PageHeader title="Historial FIFO" sub="Todos tus lotes ordenados por fecha de compra (FIFO)">
        <button style={{ padding:'9px 16px',borderRadius:8,border:'none',background:'var(--accent)',color:'#fff',fontSize:12,fontWeight:500,cursor:'pointer' }}>
          + Registrar compra
        </button>
      </PageHeader>

      <div style={{ display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12,marginBottom:20 }}>
        {[
          {label:'Lotes abiertos',  val:'12', color:'var(--green)'},
          {label:'Lotes cerrados',  val:'8',  color:'var(--blue)'},
          {label:'P&L realizado',   val:'+$2,840', color:'var(--amber)'},
        ].map(({label,val,color})=>(
          <div key={label} style={{ background:'var(--bg1)',border:'1px solid var(--border)',borderRadius:'var(--r)',padding:'14px 16px' }}>
            <div style={{ fontSize:11,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.06em',fontWeight:500 }}>{label}</div>
            <div style={{ fontFamily:'var(--mono)',fontSize:22,fontWeight:300,color,margin:'5px 0' }}>{val}</div>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader title="Todos los lotes" sub="Ordenados por fecha ascendente (FIFO)" action="Exportar CSV" />
        <table style={{ width:'100%',borderCollapse:'collapse',fontSize:12,tableLayout:'fixed' }}>
          <thead>
            <tr>
              {['#','Ticker','Fecha compra','Cant.','Precio compra','Precio actual / venta','P&L','Estado'].map(h=>(
                <th key={h} style={{ textAlign:'left',padding:'0 8px 8px',color:'var(--t3)',fontWeight:500,fontSize:10,textTransform:'uppercase',letterSpacing:'.06em',borderBottom:'1px solid var(--border)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lots.map((lot,i)=>{
              const pl = lot.status==='open'
                ? (lot.currentPrice - lot.buyPrice) * lot.qty
                : (lot.sellPrice   - lot.buyPrice) * lot.qty
              const plPct = lot.status==='open'
                ? ((lot.currentPrice - lot.buyPrice)/lot.buyPrice*100)
                : ((lot.sellPrice   - lot.buyPrice)/lot.buyPrice*100)
              return (
                <tr key={i}>
                  <td style={{ padding:'10px 8px',borderBottom:'1px solid var(--border)',color:'var(--t3)',fontFamily:'var(--mono)' }}>
                    {lot.status==='open' && i < 4 ? <span style={{ fontSize:9,background:'var(--amber-d)',color:'var(--amber)',padding:'1px 5px',borderRadius:4 }}>FIFO</span> : i+1}
                  </td>
                  <td style={{ padding:'10px 8px',borderBottom:'1px solid var(--border)',fontFamily:'var(--mono)',fontWeight:500 }}>{lot.ticker}</td>
                  <td style={{ padding:'10px 8px',borderBottom:'1px solid var(--border)',color:'var(--t2)' }}>{lot.date}</td>
                  <td style={{ padding:'10px 8px',borderBottom:'1px solid var(--border)',fontFamily:'var(--mono)' }}>{lot.qty}</td>
                  <td style={{ padding:'10px 8px',borderBottom:'1px solid var(--border)',fontFamily:'var(--mono)' }}>${lot.buyPrice.toFixed(2)}</td>
                  <td style={{ padding:'10px 8px',borderBottom:'1px solid var(--border)',fontFamily:'var(--mono)',color:'var(--t2)' }}>
                    ${(lot.status==='open'?lot.currentPrice:lot.sellPrice).toFixed(2)}
                    {lot.status==='sold' && <div style={{ fontSize:10,color:'var(--t3)' }}>Vendido {lot.soldDate}</div>}
                  </td>
                  <td style={{ padding:'10px 8px',borderBottom:'1px solid var(--border)',fontFamily:'var(--mono)',color:pl>=0?'var(--green)':'var(--red)' }}>
                    {pl>=0?'+':''}{pl.toFixed(0)} <span style={{ fontSize:10 }}>({plPct>=0?'+':''}{plPct.toFixed(1)}%)</span>
                  </td>
                  <td style={{ padding:'10px 8px',borderBottom:'1px solid var(--border)' }}>
                    <span className={`pill ${lot.status==='open'?'pill-green':'pill-blue'}`}>
                      {lot.status==='open'?'Abierto':'Cerrado'}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>
    </>
  )
}

/* ─── PREDICCIÓN ML ──────────────────────────────────────────────────────── */
export function PrediccionML() {
  return (
    <>
      <PageHeader title="Predicción ML · Precio objetivo" sub="Modelo no entrenado · Conectá yfinance y agregá datos históricos primero" />
      <div style={{ display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12,marginBottom:20 }}>
        {['AAPL','NVDA','TSLA'].map(t=>(
          <div key={t} style={{ background:'var(--bg1)',border:'1px solid var(--border)',borderRadius:'var(--r)',padding:20,textAlign:'center' }}>
            <div style={{ fontFamily:'var(--mono)',fontSize:13,color:'var(--t2)',marginBottom:6 }}>{t}</div>
            <div style={{ fontFamily:'var(--mono)',fontSize:28,fontWeight:300,color:'var(--t3)',margin:'8px 0' }}>—</div>
            <div style={{ fontSize:11,color:'var(--t3)' }}>Sin datos suficientes</div>
            <div style={{ marginTop:12,fontSize:10,background:'var(--accent-d)',color:'var(--accent)',padding:'3px 10px',borderRadius:20,display:'inline-block' }}>Pendiente de entrenamiento</div>
          </div>
        ))}
      </div>
      <Card>
        <CardHeader title="Estado del modelo" sub="Requiere al menos 90 días de datos históricos por ticker" />
        <div style={{ display:'flex',flexDirection:'column',gap:10 }}>
          {[
            {step:1,label:'Recolectar datos históricos via yfinance',done:false},
            {step:2,label:'Feature engineering (EMAs, RSI, volumen, etc.)',done:false},
            {step:3,label:'Entrenamiento del modelo',done:false},
            {step:4,label:'Validación y backtesting',done:false},
            {step:5,label:'Deploy y predicciones en vivo',done:false},
          ].map(({step,label,done})=>(
            <div key={step} style={{ display:'flex',alignItems:'center',gap:12,padding:'10px 14px',background:'var(--bg2)',borderRadius:8,fontSize:13 }}>
              <div style={{ width:24,height:24,borderRadius:'50%',background:done?'var(--green-d)':'var(--bg3)',border:`1px solid ${done?'var(--green)':'var(--border)'}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:500,color:done?'var(--green)':'var(--t3)',flexShrink:0 }}>{done?'✓':step}</div>
              <span style={{ color:done?'var(--t1)':'var(--t2)' }}>{label}</span>
            </div>
          ))}
        </div>
      </Card>
    </>
  )
}

/* ─── ALERTAS MÉTRICAS ───────────────────────────────────────────────────── */
export function AlertasMetricas() {
  return (
    <>
      <PageHeader title="Alertas de métricas técnicas" sub="RSI, MACD, Bollinger y más">
        <button style={{ padding:'9px 16px',borderRadius:8,border:'none',background:'var(--accent)',color:'#fff',fontSize:12,fontWeight:500,cursor:'pointer' }}>
          + Nueva alerta
        </button>
      </PageHeader>
      <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:12 }}>
        <div style={{ background:'rgba(255,92,122,0.04)',border:'1px solid rgba(255,92,122,0.35)',borderRadius:'var(--r)',padding:16 }}>
          <div style={{ fontSize:10,background:'var(--accent-d)',color:'var(--accent)',padding:'2px 7px',borderRadius:20,display:'inline-block',marginBottom:8 }}>RSI · 14 períodos</div>
          <div style={{ display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:12 }}>
            <div style={{ display:'flex',alignItems:'center',gap:10 }}>
              <div style={{ width:36,height:36,borderRadius:10,background:'var(--red-d)',color:'var(--red)',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'var(--mono)',fontSize:11,fontWeight:500 }}>TSLA</div>
              <div>
                <div style={{ fontFamily:'var(--mono)',fontSize:15,fontWeight:500 }}>TSLA</div>
                <div style={{ fontSize:11,color:'var(--t3)' }}>Tesla Inc.</div>
              </div>
            </div>
          </div>
          <div style={{ background:'var(--bg2)',borderRadius:8,padding:'10px 12px',marginBottom:12,display:'flex',alignItems:'center',gap:8,fontSize:13 }}>
            <span style={{ fontSize:16,color:'var(--red)' }}>↓</span>
            <span style={{ flex:1,color:'var(--t2)' }}>RSI baja de</span>
            <span style={{ fontFamily:'var(--mono)',fontWeight:500 }}>30 (sobreventa)</span>
          </div>
          <div style={{ marginBottom:10 }}>
            <div style={{ display:'flex',justifyContent:'space-between',fontSize:10,color:'var(--t3)',marginBottom:5 }}>
              <span>Actual: <strong style={{ color:'var(--red)' }}>RSI 28.4</strong></span>
              <span>Umbral: 30</span>
            </div>
            <div style={{ height:4,background:'var(--bg3)',borderRadius:2,overflow:'hidden' }}>
              <div style={{ height:'100%',width:'95%',background:'var(--red)',borderRadius:2 }}/>
            </div>
          </div>
          <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between' }}>
            <span style={{ fontSize:10,fontWeight:500,padding:'3px 9px',borderRadius:20,background:'var(--red-d)',color:'var(--red)' }}>● Disparada</span>
            <span style={{ fontSize:10,color:'var(--t3)' }}>Hace 8 min · Push + email</span>
          </div>
        </div>
        <div onClick={()=>{}} style={{ border:'1px dashed var(--border)',borderRadius:'var(--r)',background:'transparent',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',minHeight:180,cursor:'pointer',transition:'all .15s' }}
          onMouseEnter={e=>{e.currentTarget.style.borderColor='var(--accent)'}}
          onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--border)'}}>
          <div style={{ fontSize:24,color:'var(--t3)',marginBottom:8 }}>+</div>
          <div style={{ fontSize:13,fontWeight:500,color:'var(--t2)' }}>Nueva alerta de métrica</div>
          <div style={{ fontSize:11,color:'var(--t3)',marginTop:4 }}>RSI, MACD, Bollinger, EMA...</div>
        </div>
      </div>
    </>
  )
}

/* ─── AJUSTES ────────────────────────────────────────────────────────────── */
export function Ajustes() {
  return (
    <>
      <PageHeader title="Ajustes" sub="Configuración de la app y conexión con yfinance" />
      <div style={{ display:'flex',flexDirection:'column',gap:14,maxWidth:600 }}>
        {[
          { title:'Conexión yfinance', sub:'Intervalo de actualización automática',
            content: (
              <div style={{ display:'flex',alignItems:'center',gap:12 }}>
                <select style={{ background:'var(--bg2)',border:'1px solid var(--border)',borderRadius:8,padding:'8px 12px',fontSize:13,color:'var(--t1)',outline:'none',cursor:'pointer' }}>
                  <option>Cada 5 minutos</option>
                  <option>Cada 15 minutos</option>
                  <option>Cada 30 minutos</option>
                  <option>Manual</option>
                </select>
                <button style={{ padding:'8px 14px',borderRadius:8,border:'none',background:'var(--accent)',color:'#fff',fontSize:12,cursor:'pointer' }}>Guardar</button>
              </div>
            )
          },
          { title:'Notificaciones', sub:'Configurá los canales de alerta por defecto',
            content: (
              <div style={{ display:'flex',gap:8 }}>
                {['Email','Push','En app'].map(c=>(
                  <div key={c} style={{ padding:'6px 12px',borderRadius:20,fontSize:12,cursor:'pointer',background:'var(--accent-d)',color:'var(--accent)',border:'1px solid var(--accent)' }}>{c}</div>
                ))}
              </div>
            )
          },
          { title:'Tickers del portfolio', sub:'Los tickers que aparecen en toda la app',
            content: (
              <div style={{ display:'flex',gap:8,flexWrap:'wrap' }}>
                {['AAPL','NVDA','TSLA','MSFT'].map(t=>(
                  <span key={t} style={{ padding:'5px 12px',borderRadius:8,fontSize:13,fontFamily:'var(--mono)',fontWeight:500,background:'var(--bg2)',border:'1px solid var(--border)',color:'var(--t1)' }}>{t}</span>
                ))}
                <button style={{ padding:'5px 12px',borderRadius:8,fontSize:13,background:'transparent',border:'1px dashed var(--border)',color:'var(--t3)',cursor:'pointer' }}>+ Agregar</button>
              </div>
            )
          },
        ].map(({title,sub,content})=>(
          <Card key={title}>
            <CardHeader title={title} sub={sub}/>
            {content}
          </Card>
        ))}
      </div>
    </>
  )
}

export default HistorialFIFO
