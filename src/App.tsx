import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { useAnonymousAuth } from './hooks/useAuth'
import { errorMessage } from './i18n/errors'
import { HomePage } from './pages/HomePage'
import { RoomPage } from './pages/RoomPage'
import { SetupNeeded } from './pages/SetupNeeded'

function LoadingScreen() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-ink px-4 text-paper">
      <span className="station-badge h-14 w-14 animate-pulse bg-line text-base text-ink">
        JY
      </span>
      <p
        className="font-mono text-sm font-semibold text-paper-3"
        role="status"
      >
        正在连接服务器…
      </p>
    </div>
  )
}

function NotFoundPage() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-ink px-4 py-10">
      <div className="sign-panel w-full max-w-md p-5 sm:p-6">
        <p className="eyebrow">404 · PAGE NOT FOUND</p>
        <h1 className="mt-1 text-2xl font-black text-ink">这一站不存在</h1>
        <p className="mt-3 text-sm font-medium leading-relaxed text-ink-3">
          你访问的页面不在山手线的环线上，回到首页重新出发吧。
        </p>
        <Link to="/" className="btn btn-primary mt-5 w-full">
          返回首页
        </Link>
      </div>
    </div>
  )
}

function AppGate() {
  const { status, error } = useAnonymousAuth()

  if (status === 'loading') {
    return <LoadingScreen />
  }

  if (status === 'error') {
    if (!error || error.code === 'SUPABASE_NOT_CONFIGURED') {
      return <SetupNeeded />
    }
    return (
      <SetupNeeded
        title="无法连接 Supabase 服务"
        message={errorMessage(error)}
      />
    )
  }

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/room/:roomId" element={<RoomPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

export default function App() {
  return (
    <BrowserRouter basename={basename || undefined}>
      <AppGate />
    </BrowserRouter>
  )
}