import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/layout/AppShell'
import TodayPage from './pages/TodayPage'
import QuizPage from './pages/QuizPage'
import KnowledgePage from './pages/KnowledgePage'
import MePage from './pages/MePage'

// 系解通 · 路由（HashRouter：静态托管零配置，刷新不 404）
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/today" element={<TodayPage />} />
          <Route path="/quiz" element={<QuizPage />} />
          <Route path="/knowledge" element={<KnowledgePage />} />
          <Route path="/me" element={<MePage />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
