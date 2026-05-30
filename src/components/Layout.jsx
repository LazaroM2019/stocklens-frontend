import React, { useState, useEffect } from 'react'
import { Outlet, NavLink, useLocation } from 'react-router-dom'
import styles from './Layout.module.css'

function isNYSEOpen() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(new Date())

  const get = type => parts.find(p => p.type === type)?.value
  const weekday = get('weekday')
  const mins = parseInt(get('hour')) * 60 + parseInt(get('minute'))

  return !['Sat', 'Sun'].includes(weekday) && mins >= 9 * 60 + 30 && mins < 16 * 60
}

function NavItem({ to, icon, label, badge, children }) {
  const [open, setOpen] = useState(true)
  const hasChildren = Boolean(children)
  const location = useLocation()
  const isParentActive = hasChildren && location.pathname.startsWith(to)

  return (
    <>
      {hasChildren ? (
        <div
          className={`${styles.navItem} ${isParentActive ? styles.active : ''}`}
          onClick={() => setOpen(o => !o)}
        >
          <span className={styles.navIcon}>{icon}</span>
          {label}
          <span className={`${styles.chevron} ${open ? styles.open : ''}`}>›</span>
        </div>
      ) : (
        <NavLink
          to={to}
          className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
        >
          <span className={styles.navIcon}>{icon}</span>
          {label}
          {badge && <span className={styles.navBadge}>{badge}</span>}
        </NavLink>
      )}
      {hasChildren && open && (
        <div className={styles.submenu}>
          {children}
        </div>
      )}
    </>
  )
}

function SubItem({ to, label, badge, soon }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => `${styles.subItem} ${isActive ? styles.subActive : ''}`}
    >
      <span className={styles.subDot} />
      {label}
      {badge && <span className={styles.subBadge}>{badge}</span>}
      {soon && <span className={styles.soonBadge}>Pronto</span>}
    </NavLink>
  )
}

export default function Layout() {
  const [lastUpdate] = useState('hace 2 min')
  const [marketOpen, setMarketOpen] = useState(isNYSEOpen)

  useEffect(() => {
    const id = setInterval(() => setMarketOpen(isNYSEOpen()), 60_000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className={styles.app}>
      {/* TOPBAR */}
      <header className={styles.topbar}>
        <div className={styles.logo}>
          <span className={styles.logoDot} />
          StockLens
        </div>
        <div className={marketOpen ? styles.liveBadge : styles.liveBadgePaused}>
          <span className={marketOpen ? styles.pulse : styles.pulsePaused} />
          {marketOpen ? 'En vivo · yfinance · cada 5 min' : 'Pausado · fuera de horario NYSE'}
        </div>
        <div className={styles.topbarRight}>
          <span className={styles.updateLabel}>Actualizado {lastUpdate}</span>
          <button className={styles.refreshBtn}>↻ Actualizar</button>
          <div className={styles.avatar}>JD</div>
        </div>
      </header>

      {/* SIDEBAR */}
      <aside className={styles.sidebar}>
        <div className={styles.navSection}>Principal</div>

        <NavItem to="/portfolio" label="Portfolio"
          icon={<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="9" width="3" height="6" rx="1" fill="currentColor" opacity=".5"/><rect x="6" y="5" width="3" height="10" rx="1" fill="currentColor" opacity=".7"/><rect x="11" y="1" width="3" height="14" rx="1" fill="currentColor"/></svg>}
        >
          <SubItem to="/portfolio/estado"    label="Estado" />
          <SubItem to="/portfolio/simbolos"  label="Símbolos" />
          <SubItem to="/portfolio/cuenta"    label="Depósito-Retiro" />
          <SubItem to="/portfolio/importar"  label="Importar CSV" />
        </NavItem>

        <NavItem to="/tecnico" label="Análisis técnico"
          icon={<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12L6 7L10 9L14 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none"/></svg>}
        >
          <SubItem to="/tecnico/emas" label="EMAs" />
          <SubItem to="/tecnico/analistas" label="Analistas" />
          <SubItem to="/tecnico/cambio-precio" label="% Cambio precio" />
          <SubItem to="/tecnico/quant-zscore" label="Quant Análisis" />
          <SubItem to="/tecnico/hmm-markov" label="HMM · Markov" />
        </NavItem>


        <NavItem to="/trader" label="Analisis del Trader"
          icon={<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="6" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.4"/><path d="M1 14c0-3 2-4.5 5-4.5s5 1.5 5 4.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/><path d="M11 7l1.5 1.5L15 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>}
        />

        <NavItem to="/data" label="Download Data"
          icon={<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2v8M5 7l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M3 12h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
        />

<NavItem to="/ml" label="Predicción ML"
          icon={<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5.5 8h5M8 5.5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
        >
          <SubItem to="/ml/precio-objetivo" label="Precio objetivo" />
          <SubItem to="/ml/senales" label="Señales de entrada" soon />
          <SubItem to="/ml/backtesting" label="Backtesting" soon />
        </NavItem>

        <NavItem to="/alertas" label="Alertas"
          icon={<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2c0 0-5 3.5-5 7a5 5 0 0 0 10 0C13 5.5 8 2 8 2Z" stroke="currentColor" strokeWidth="1.5" fill="none"/><path d="M8 10V7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><circle cx="8" cy="12" r=".8" fill="currentColor"/></svg>}
          badge={4}
        >
          <SubItem to="/alertas/precios"   label="Alertas de precio"   badge={3} />
          <SubItem to="/alertas/metricas"  label="Métricas técnicas"   badge={1} />
        </NavItem>

        <div className={styles.navSection}>Config</div>
        <NavItem to="/ajustes" label="Ajustes"
          icon={<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.5"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.5 3.5l1.4 1.4M11.1 11.1l1.4 1.4M3.5 12.5l1.4-1.4M11.1 4.9l1.4-1.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>}
        />
      </aside>

      {/* MAIN CONTENT */}
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}
