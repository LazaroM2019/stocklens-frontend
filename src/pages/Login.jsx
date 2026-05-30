import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import styles from './Login.module.css'

const BROKERS = [
  {
    id: 'schwab',
    name: 'Charles Schwab',
    short: 'Schwab',
    color: '#0057A8',
    colorD: 'rgba(0,87,168,0.15)',
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
        <rect width="28" height="28" rx="6" fill="#0057A8" />
        <text x="14" y="19" textAnchor="middle" fill="white" fontSize="13" fontWeight="700" fontFamily="sans-serif">CS</text>
      </svg>
    ),
  },
  {
    id: 'ibkr',
    name: 'Interactive Brokers',
    short: 'IBKR',
    color: '#D42026',
    colorD: 'rgba(212,32,38,0.15)',
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
        <rect width="28" height="28" rx="6" fill="#D42026" />
        <text x="14" y="19" textAnchor="middle" fill="white" fontSize="11" fontWeight="700" fontFamily="sans-serif">IBKR</text>
      </svg>
    ),
  },
]

// ── Local user store (placeholder until real backend) ──────────────────────
function getUsers() {
  try { return JSON.parse(localStorage.getItem('sl_users') || '[]') } catch { return [] }
}
function saveUsers(users) {
  localStorage.setItem('sl_users', JSON.stringify(users))
}

export default function Login() {
  const navigate  = useNavigate()
  const { login } = useAuth()

  const [mode, setMode] = useState('login') // 'login' | 'register'

  // login fields
  const [broker,   setBroker]   = useState(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)

  // register extra fields
  const [regUsername,  setRegUsername]  = useState('')
  const [regPassword,  setRegPassword]  = useState('')
  const [regConfirm,   setRegConfirm]   = useState('')

  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState('')

  function switchMode(next) {
    setMode(next)
    setError('')
    setSuccess('')
  }

  // ── Login ──────────────────────────────────────────────────────────────────
  function handleLogin(e) {
    e.preventDefault()
    if (!broker)   { setError('Seleccioná un broker para continuar.'); return }
    if (!username) { setError('Ingresá tu nombre de usuario.'); return }
    if (!password) { setError('Ingresá tu contraseña.'); return }

    setError('')
    setLoading(true)

    setTimeout(() => {
      const users = getUsers()
      const found = users.find(u => u.username === username && u.password === password)

      if (!found) {
        setError('Usuario o contraseña incorrectos.')
        setLoading(false)
        return
      }

      setLoading(false)
      login({ username, broker }, remember)
      navigate('/portfolio/estado')
    }, 700)
  }

  // ── Register ───────────────────────────────────────────────────────────────
  function handleRegister(e) {
    e.preventDefault()
    if (!regUsername)               { setError('Ingresá un nombre de usuario.'); return }
    if (regUsername.length < 3)     { setError('El usuario debe tener al menos 3 caracteres.'); return }
    if (!regPassword)               { setError('Ingresá una contraseña.'); return }
    if (regPassword.length < 6)     { setError('La contraseña debe tener al menos 6 caracteres.'); return }
    if (regPassword !== regConfirm) { setError('Las contraseñas no coinciden.'); return }

    setError('')
    setLoading(true)

    setTimeout(() => {
      const users = getUsers()
      if (users.find(u => u.username === regUsername)) {
        setError('Ese nombre de usuario ya está en uso.')
        setLoading(false)
        return
      }

      saveUsers([...users, { username: regUsername, password: regPassword }])
      setLoading(false)
      setSuccess('¡Cuenta creada! Ya podés iniciar sesión.')
      setRegUsername('')
      setRegPassword('')
      setRegConfirm('')
      setTimeout(() => { switchMode('login') }, 1400)
    }, 700)
  }

  const selectedBroker = BROKERS.find(b => b.id === broker)

  return (
    <div className={styles.root}>
      <div className={styles.grid} />

      <div className={styles.card}>
        {/* Logo */}
        <div className={styles.logo}>
          <span className={styles.logoDot} />
          StockLens
        </div>

        {/* Mode tabs */}
        <div className={styles.tabs}>
          <button
            type="button"
            className={`${styles.tab} ${mode === 'login' ? styles.tabActive : ''}`}
            onClick={() => switchMode('login')}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            className={`${styles.tab} ${mode === 'register' ? styles.tabActive : ''}`}
            onClick={() => switchMode('register')}
          >
            Crear cuenta
          </button>
        </div>

        {/* ── LOGIN FORM ── */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} noValidate>

            <div className={styles.fieldLabel}>Broker</div>
            <div className={styles.brokerRow}>
              {BROKERS.map(b => (
                <button
                  key={b.id}
                  type="button"
                  className={`${styles.brokerCard} ${broker === b.id ? styles.brokerSelected : ''}`}
                  style={broker === b.id ? {
                    borderColor: b.color,
                    background: b.colorD,
                    boxShadow: `0 0 0 1px ${b.color}40`,
                  } : {}}
                  onClick={() => { setBroker(b.id); setError('') }}
                >
                  {b.icon}
                  <div className={styles.brokerInfo}>
                    <span className={styles.brokerName}>{b.name}</span>
                    <span className={styles.brokerShort}>{b.short}</span>
                  </div>
                  <span
                    className={styles.brokerCheck}
                    style={broker === b.id ? { background: b.color, borderColor: b.color } : {}}
                  >
                    {broker === b.id && (
                      <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
                        <path d="M1 3l2 2 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </span>
                </button>
              ))}
            </div>

            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="username">Usuario</label>
              <input
                id="username"
                type="text"
                className={styles.input}
                placeholder="tu_usuario"
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoComplete="username"
              />
            </div>

            <div className={styles.field}>
              <div className={styles.fieldRow}>
                <label className={styles.fieldLabel} htmlFor="password">Contraseña</label>
                <button type="button" className={styles.forgotLink}>¿Olvidaste tu contraseña?</button>
              </div>
              <input
                id="password"
                type="password"
                className={styles.input}
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            <label className={styles.rememberRow}>
              <span
                className={`${styles.checkbox} ${remember ? styles.checkboxOn : ''}`}
                onClick={() => setRemember(r => !r)}
              >
                {remember && (
                  <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
                    <path d="M1 3l2 2 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </span>
              <span className={styles.rememberText}>Recordar sesión</span>
            </label>

            {error && <div className={styles.error}>{error}</div>}

            <button
              type="submit"
              className={styles.submitBtn}
              style={selectedBroker ? { background: selectedBroker.color } : {}}
              disabled={loading}
            >
              {loading ? <span className={styles.spinner} /> : 'Iniciar sesión'}
            </button>
          </form>
        )}

        {/* ── REGISTER FORM ── */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} noValidate>

            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="reg-username">Usuario</label>
              <input
                id="reg-username"
                type="text"
                className={styles.input}
                placeholder="tu_usuario"
                value={regUsername}
                onChange={e => setRegUsername(e.target.value)}
                autoComplete="username"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="reg-password">Contraseña</label>
              <input
                id="reg-password"
                type="password"
                className={styles.input}
                placeholder="Mínimo 6 caracteres"
                value={regPassword}
                onChange={e => setRegPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.fieldLabel} htmlFor="reg-confirm">Confirmar contraseña</label>
              <input
                id="reg-confirm"
                type="password"
                className={styles.input}
                placeholder="Repetí la contraseña"
                value={regConfirm}
                onChange={e => setRegConfirm(e.target.value)}
                autoComplete="new-password"
              />
            </div>

            {error   && <div className={styles.error}>{error}</div>}
            {success && <div className={styles.successMsg}>{success}</div>}

            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? <span className={styles.spinner} /> : 'Crear cuenta'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
