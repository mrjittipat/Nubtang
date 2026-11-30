import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router'
import AppShell, { AuthFrame, Frame } from './components/AppShell'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { ToastProvider } from './components/Toast'
import { Mascot } from './components/ui'
import Welcome from './pages/Welcome'
import Login from './pages/Login'
import Register from './pages/Register'
const Home = lazy(() => import('./pages/Home'))
const Add = lazy(() => import('./pages/Add'))
const Summary = lazy(() => import('./pages/Summary'))
const Budget = lazy(() => import('./pages/Budget'))
const Wallets = lazy(() => import('./pages/Wallets'))
const Installments = lazy(() => import('./pages/Installments'))
const Scan = lazy(() => import('./pages/Scan'))
const ScanMulti = lazy(() => import('./pages/ScanMulti'))
const Settings = lazy(() => import('./pages/Settings'))

function Loading() {
  return (
    <Frame>
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3" role="status">
        <Mascot size={88} className="animate-pulse" />
        <p className="text-muted">กำลังโหลด…</p>
      </div>
    </Frame>
  )
}

/** หน้าที่ต้องล็อกอินก่อน */
function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const loc = useLocation()
  if (!ready) return <Loading />
  if (!user) return <Navigate to="/welcome" replace state={{ from: loc.pathname }} />
  return <>{children}</>
}

/** หน้าสำหรับคนที่ยังไม่ล็อกอิน */
function GuestOnly({ children, aside = true }: { children: ReactNode; aside?: boolean }) {
  const { user, ready } = useAuth()
  if (!ready) return <Loading />
  if (user) return <Navigate to="/" replace />
  return <AuthFrame aside={aside}>{children}</AuthFrame>
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/welcome" element={<GuestOnly><Welcome /></GuestOnly>} />
            <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
            <Route path="/register" element={<AuthFrame><Register /></AuthFrame>} />
            <Route element={<RequireAuth><AppShell /></RequireAuth>}>
              <Route path="/" element={<Home />} />
              <Route path="/summary" element={<Summary />} />
              <Route path="/budget" element={<Budget />} />
              <Route path="/wallets" element={<Wallets />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            <Route element={<RequireAuth><AppShell tabs={false} /></RequireAuth>}>
              <Route path="/add" element={<Add />} />
              <Route path="/installments" element={<Installments />} />
              <Route path="/scan/multi" element={<ScanMulti />} />
            </Route>
            <Route element={<RequireAuth><AppShell tabs={false} dark /></RequireAuth>}>
              <Route path="/scan" element={<Scan />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
