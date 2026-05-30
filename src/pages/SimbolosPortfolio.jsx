import React, { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { PageHeader, StatCard, Card, CardHeader, Toggle } from '../components/UI'

const API = 'http://localhost:5000'

const FILTERS = [
  { key: 'all',      label: 'Todos' },
  { key: 'active',   label: 'Activos' },
  { key: 'inactive', label: 'Inactivos' },
]

export default function SimbolosPortfolio() {
  const [symbols, setSymbols]   = useState([])
  const [filter, setFilter]     = useState('all')
  const [loading, setLoading]   = useState(true)
  const [toggling, setToggling] = useState(null)
  const [error, setError]       = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get(`${API}/api/portfolio/symbols`)
      setSymbols(res.data)
    } catch {
      setError('No se pudieron cargar los símbolos.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const toggle = async (ticker, currentActive) => {
    setToggling(ticker)
    try {
      const res = await axios.patch(`${API}/api/portfolio/symbols/${ticker}`, {
        active: !currentActive,
      })
      setSymbols(prev =>
        prev.map(s => s.ticker === ticker ? { ...s, active: res.data.active } : s)
      )
    } catch {
      setError(`Error actualizando ${ticker}.`)
    } finally {
      setToggling(null)
    }
  }

  const activeCount   = symbols.filter(s => s.active).length
  const inactiveCount = symbols.filter(s => !s.active).length

  const visible = symbols.filter(s => {
    if (filter === 'active')   return s.active
    if (filter === 'inactive') return !s.active
    return true
  })

  return (
    <>
      <PageHeader
        title="Símbolos del portfolio"
        sub="Activá o desactivá símbolos para incluirlos o excluirlos del estado del portfolio"
      >
        <button
          onClick={load}
          style={{ fontSize:11, color:'var(--t3)', background:'transparent', border:'1px solid var(--border)', borderRadius:6, padding:'4px 10px', cursor:'pointer' }}
        >
          ↻ Actualizar
        </button>
      </PageHeader>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12, marginBottom:20 }}>
        <StatCard label="Total símbolos"  value={loading ? '…' : String(symbols.length)} changeDir="none" accentColor="accent" />
        <StatCard label="Activos"         value={loading ? '…' : String(activeCount)}    changeDir="none" accentColor="green" />
        <StatCard label="Inactivos"       value={loading ? '…' : String(inactiveCount)}  changeDir="none" accentColor="amber" />
      </div>

      <Card>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
          <CardHeader title={`Símbolos (${visible.length})`} sub="Los inactivos se excluyen del estado del portfolio" />
          <div style={{ display:'flex', gap:4 }}>
            {FILTERS.map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                style={{
                  fontSize:11, padding:'4px 10px', borderRadius:6, cursor:'pointer',
                  border: filter === f.key ? '1px solid var(--accent)' : '1px solid var(--border)',
                  background: filter === f.key ? 'rgba(99,102,241,0.12)' : 'transparent',
                  color: filter === f.key ? 'var(--accent)' : 'var(--t3)',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div style={{ padding:'12px 14px', background:'rgba(255,92,122,0.08)', borderRadius:8, color:'var(--red)', fontSize:12, marginBottom:12 }}>
            ✕ {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding:'32px', textAlign:'center', color:'var(--t3)', fontSize:12 }}>Cargando símbolos…</div>
        ) : visible.length === 0 ? (
          <div style={{ padding:'32px', textAlign:'center', color:'var(--t3)', fontSize:12, background:'var(--bg2)', borderRadius:8 }}>
            No hay símbolos en esta categoría.
          </div>
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(180px, 1fr))', gap:8 }}>
            {visible.map(s => (
              <div
                key={s.ticker}
                style={{
                  display:'flex', alignItems:'center', justifyContent:'space-between',
                  padding:'10px 14px',
                  background: s.active ? 'var(--bg2)' : 'transparent',
                  border: `1px solid ${s.active ? 'var(--border-hi)' : 'var(--border)'}`,
                  borderRadius:8,
                  opacity: toggling === s.ticker ? 0.5 : 1,
                  transition:'opacity .15s, background .15s',
                }}
              >
                <span style={{
                  fontFamily:'var(--mono)', fontWeight:500, fontSize:13,
                  color: s.active ? 'var(--t1)' : 'var(--t3)',
                }}>
                  {s.ticker}
                </span>
                <Toggle
                  checked={s.active}
                  onChange={() => toggling === null && toggle(s.ticker, s.active)}
                />
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  )
}
