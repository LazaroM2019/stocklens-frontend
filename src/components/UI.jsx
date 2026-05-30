import React from 'react'

export function Card({ children, style, className = '' }) {
  return (
    <div style={{
      background: 'var(--bg1)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--r)',
      padding: '16px 18px',
      ...style
    }} className={className}>
      {children}
    </div>
  )
}

export function CardHeader({ title, sub, action }) {
  return (
    <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:14 }}>
      <div>
        <div style={{ fontSize:13, fontWeight:500 }}>{title}</div>
        {sub && <div style={{ fontSize:11, color:'var(--t3)', marginTop:2 }}>{sub}</div>}
      </div>
      {action && <div style={{ fontSize:11, color:'var(--accent)', cursor:'pointer' }}>{action}</div>}
    </div>
  )
}

export function StatCard({ label, value, change, changeDir, accentColor }) {
  const colors = {
    green: 'var(--green)',
    red:   'var(--red)',
    accent:'var(--accent)',
    amber: 'var(--amber)',
  }
  const color = colors[accentColor] || 'var(--accent)'

  return (
    <div style={{
      background: 'var(--bg1)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--r)',
      padding: '14px 16px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <div style={{
        position:'absolute', top:0, left:0, right:0, height:2,
        background: color,
      }}/>
      <div style={{ fontSize:11, color:'var(--t3)', textTransform:'uppercase', letterSpacing:'.06em', fontWeight:500 }}>
        {label}
      </div>
      <div style={{ fontFamily:'var(--mono)', fontSize:22, fontWeight:300, letterSpacing:'-1px', margin:'5px 0 3px' }}>
        {value}
      </div>
      {change && (
        <div style={{ fontSize:11, color: changeDir === 'up' ? 'var(--green)' : changeDir === 'down' ? 'var(--red)' : 'var(--t3)' }}>
          {change}
        </div>
      )}
    </div>
  )
}

export function Toggle({ checked, onChange }) {
  return (
    <div style={{ position:'relative', width:34, height:18, flexShrink:0 }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        style={{ position:'absolute', opacity:0, width:'100%', height:'100%', cursor:'pointer', margin:0, zIndex:1 }}
      />
      <div style={{
        width:34, height:18,
        background: checked ? 'var(--accent)' : 'var(--bg3)',
        borderRadius:9,
        border: `1px solid ${checked ? 'var(--accent)' : 'var(--border)'}`,
        transition:'background .2s',
      }}/>
      <div style={{
        position:'absolute', top:2, left:2,
        width:14, height:14,
        background:'#fff',
        borderRadius:'50%',
        transition:'transform .2s',
        pointerEvents:'none',
        transform: checked ? 'translateX(16px)' : 'translateX(0)',
      }}/>
    </div>
  )
}

export function PageHeader({ title, sub, children }) {
  return (
    <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:20, gap:12, flexWrap:'wrap' }}>
      <div>
        <div style={{ fontSize:20, fontWeight:500, letterSpacing:'-.4px' }}>{title}</div>
        {sub && <div style={{ fontSize:12, color:'var(--t3)', marginTop:3 }}>{sub}</div>}
      </div>
      {children}
    </div>
  )
}
