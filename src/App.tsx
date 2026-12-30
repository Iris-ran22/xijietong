import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/layout/AppShell'
import { ToastHost } from './components/ui'
import UpdatePrompt from './components/UpdatePrompt'
import TodayPage from './pages/TodayPage'
import QuizPage from './pages/QuizPage'
import KnowledgePage from './pages/KnowledgePage'
import MePage from './pages/MePage'
import PreviewPage from './pages/PreviewPage'
import ChapterPage from './pages/ChapterPage'
import CardPage from './pages/CardPage'
import QuizSessionPage from './pages/QuizSessionPage'
import WrongBookPage from './pages/WrongBookPage'
import FavoritesPage from './pages/FavoritesPage'
import StudyPage from './pages/StudyPage'
import ExperimentPage from './pages/ExperimentPage'
import MockExamPage from './pages/MockExamPage'
import ReviewPage from './pages/ReviewPage'
import CheckinPage from './pages/CheckinPage'
import PomodoroPage from './pages/PomodoroPage'
import StatsPage from './pages/StatsPage'
import SettingsPage from './pages/SettingsPage'
import InstallGuidePage from './pages/InstallGuidePage'
import AboutPage from './pages/AboutPage'
import ShishiReviewPage from './pages/ShishiReviewPage'
import PlanPage from './pages/PlanPage'
import KeyPointsPage from './pages/KeyPointsPage'
// 3D 查看器体积较大（three.js），按需加载：不打开 3D 页就不下载
const Anatomy3DPage = lazy(() => import('./pages/Anatomy3DPage'))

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
        {/* 知识模块二级页：不带底部导航，有自己的返回顶栏 */}
        <Route path="/knowledge/chapter/:chapterId" element={<ChapterPage />} />
        <Route path="/knowledge/card/:cardId" element={<CardPage />} />
        {/* 复习计划（今天/未来 6 天安排、每日一练、新学建议） */}
        <Route path="/plan" element={<PlanPage />} />
        {/* 老师考前串讲重点题库 */}
        <Route path="/keypoints" element={<KeyPointsPage />} />
        {/* 实物复习 · 看图认结构（直接看图片+结构名单，不做题） */}
        <Route path="/shishi" element={<ShishiReviewPage />} />
        {/* 第二期：3D 人体模型查看器（S6.3） */}
        <Route
          path="/anatomy3d"
          element={
            <Suspense fallback={<div className="flex min-h-dvh items-center justify-center text-sm text-ink-2">正在加载 3D 模块…</div>}>
              <Anatomy3DPage />
            </Suspense>
          }
        />
        {/* 刷题：答题页与各练习模式页（不带底部导航） */}
        <Route path="/quiz/session/:sessionId" element={<QuizSessionPage />} />
        <Route path="/quiz/wrong" element={<WrongBookPage />} />
        <Route path="/quiz/favorites" element={<FavoritesPage />} />
        <Route path="/quiz/study" element={<StudyPage />} />
        <Route path="/quiz/experiment" element={<ExperimentPage />} />
        <Route path="/quiz/mock" element={<MockExamPage />} />
        {/* 今日复习流程（翻卡复习到期知识卡） */}
        <Route path="/review" element={<ReviewPage />} />
        {/* 打卡页：月历 / 徽章 / 日历提醒导出 */}
        <Route path="/checkin" element={<CheckinPage />} />
        {/* 番茄钟 */}
        <Route path="/pomodoro" element={<PomodoroPage />} />
        {/* 学习统计 */}
        <Route path="/stats" element={<StatsPage />} />
        {/* 我的 → 设置 / 安装教程 / 关于 */}
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/install" element={<InstallGuidePage />} />
        <Route path="/about" element={<AboutPage />} />
        {/* 组件预览页：只在开发环境存在 */}
        {import.meta.env.DEV && <Route path="/preview" element={<PreviewPage />} />}
      </Routes>
      <ToastHost />
      <UpdatePrompt />
    </HashRouter>
  )
}
