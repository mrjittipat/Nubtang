import { BrowserRouter, Routes, Route, Navigate } from 'react-router'
import AppShell, { Frame } from './components/AppShell'
import Welcome from './pages/Welcome'
import Login from './pages/Login'
import Register from './pages/Register'
import Home from './pages/Home'
import Add from './pages/Add'
import Summary from './pages/Summary'
import Budget from './pages/Budget'
import Wallets from './pages/Wallets'
import Installments from './pages/Installments'
import Scan from './pages/Scan'
import ScanMulti from './pages/ScanMulti'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/welcome" element={<Frame><Welcome /></Frame>} />
        <Route path="/login" element={<Frame><Login /></Frame>} />
        <Route path="/register" element={<Frame><Register /></Frame>} />
        <Route element={<AppShell />}>
          <Route path="/" element={<Home />} />
          <Route path="/summary" element={<Summary />} />
          <Route path="/budget" element={<Budget />} />
          <Route path="/wallets" element={<Wallets />} />
        </Route>
        <Route path="/add" element={<Frame><Add /></Frame>} />
        <Route path="/installments" element={<Frame><Installments /></Frame>} />
        <Route path="/scan" element={<Frame dark><Scan /></Frame>} />
        <Route path="/scan/multi" element={<Frame><ScanMulti /></Frame>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
