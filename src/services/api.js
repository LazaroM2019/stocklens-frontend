import axios from 'axios'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' })

// ─── Portfolio ────────────────────────────────────────────────────────────────
export const getPortfolio     = ()        => api.get('/portfolio')
export const addPosition      = (data)    => api.post('/portfolio/positions', data)
export const addLot           = (data)    => api.post('/portfolio/lots', data)
export const registerSale     = (data)    => api.post('/portfolio/sell', data)

// ─── Prices (yfinance) ───────────────────────────────────────────────────────
export const getQuote         = (ticker)  => api.get(`/quote/${ticker}`)
export const getHistory       = (ticker, interval) =>
  api.get(`/history/${ticker}`, { params: { interval } })

// ─── EMAs ─────────────────────────────────────────────────────────────────────
export const getEMAs          = (ticker, periods, interval) =>
  api.get(`/emas/${ticker}`, { params: { periods: periods.join(','), interval } })

// ─── Analyst data (yfinance Analysis) ────────────────────────────────────────
export const getAnalystTargets    = (ticker) => api.get(`/analyst/targets/${ticker}`)
export const getRecommendations   = (ticker) => api.get(`/analyst/recommendations/${ticker}`)
export const getUpgradesDowngrades= (ticker) => api.get(`/analyst/upgrades/${ticker}`)
export const getEarningsHistory   = (ticker) => api.get(`/analyst/earnings-history/${ticker}`)
export const getEPSTrend          = (ticker) => api.get(`/analyst/eps-trend/${ticker}`)
export const getGrowthEstimates   = (ticker) => api.get(`/analyst/growth/${ticker}`)

// ─── FIFO ─────────────────────────────────────────────────────────────────────
export const getFIFOQueue     = (ticker)  => api.get(`/fifo/${ticker}`)
export const getFIFOHistory   = ()        => api.get('/fifo/history')

// ─── Alerts ───────────────────────────────────────────────────────────────────
export const getAlerts        = ()        => api.get('/alerts')
export const createAlert      = (data)    => api.post('/alerts', data)
export const updateAlert      = (id,data) => api.put(`/alerts/${id}`, data)
export const deleteAlert      = (id)      => api.delete(`/alerts/${id}`)

// ─── ML Predictions ──────────────────────────────────────────────────────────
export const getPrediction    = (ticker)  => api.get(`/ml/predict/${ticker}`)
export const triggerRetrain   = ()        => api.post('/ml/retrain')
