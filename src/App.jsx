import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'

function ProtectedRoute({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}
import Portfolio from './pages/Portfolio'
import CuentaPortfolio from './pages/CuentaPortfolio'
import ImportarPortfolio from './pages/ImportarPortfolio'
import SimbolosPortfolio from './pages/SimbolosPortfolio'
import EMAsTecnico from './pages/EMAsTecnico'
import AnalistasTecnico from './pages/AnalistasTecnico'
import CambioPrecioTecnico from './pages/CambioPrecioTecnico'
import QuantAnalisis from './pages/QuantAnalisis'
import HMMAnalisis from './pages/HMMAnalisis'
import PrediccionML from './pages/PrediccionML'
import AlertasPrecios from './pages/AlertasPrecios'
import AlertasMetricas from './pages/AlertasMetricas'
import AnalisisTrader from './pages/AnalisisTrader'
import Ajustes from './pages/Ajustes'
import DescargaDatos from './pages/DescargaDatos'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/portfolio/estado" replace />} />
        <Route path="portfolio/estado" element={<Portfolio />} />
        <Route path="portfolio/cuenta" element={<CuentaPortfolio />} />
        <Route path="portfolio/importar" element={<ImportarPortfolio />} />
        <Route path="portfolio/simbolos" element={<SimbolosPortfolio />} />
        <Route path="tecnico/emas" element={<EMAsTecnico />} />
        <Route path="tecnico/analistas" element={<AnalistasTecnico />} />
        <Route path="tecnico/cambio-precio" element={<CambioPrecioTecnico />} />
        <Route path="tecnico/quant-zscore" element={<QuantAnalisis />} />
        <Route path="tecnico/hmm-markov" element={<HMMAnalisis />} />
        <Route path="ml/precio-objetivo" element={<PrediccionML />} />
        <Route path="alertas/precios" element={<AlertasPrecios />} />
        <Route path="alertas/metricas" element={<AlertasMetricas />} />
        <Route path="trader" element={<AnalisisTrader />} />
        <Route path="ajustes" element={<Ajustes />} />
        <Route path="data" element={<DescargaDatos />} />
      </Route>
    </Routes>
  )
}
