import { useNavigate } from 'react-router-dom'
import { Smartphone } from 'lucide-react'
import { Card, Pill, TopBar } from '../components/ui'

const ANDROID_STEPS = [
  '用手机自带的浏览器（或 Chrome）打开系解通链接。',
  '等页面加载好后，点浏览器右上角（或右下角）的「菜单」按钮（三个点或三条横线）。',
  '在菜单里找到并点「添加到主屏幕」或「安装应用」。',
  '确认后，手机桌面上会出现「系解通」的牙齿图标；以后直接点图标打开，就是全屏的 App 样子。',
]

const IOS_STEPS = [
  '用 iPhone 自带的 Safari 浏览器打开系解通链接（不要用微信里直接打开）。',
  '点屏幕底部中间的「分享」按钮（方框带向上箭头）。',
  '在弹出的列表里往下滑，点「添加到主屏幕」。',
  '点右上角「添加」，桌面上就会出现「系解通」图标；以后从图标打开，全屏无地址栏。',
]

// 安装到手机：安卓 / iPhone 添加到主屏幕图文步骤
export default function InstallGuidePage() {
  const navigate = useNavigate()
  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-10">
      <TopBar title="安装到手机" onBack={() => navigate('/me')} />

      <Card accent="mint" className="mb-4">
        <p className="flex items-center gap-2 font-bold text-ink">
          <Smartphone size={18} className="text-primary" /> 系解通是"网页版 App"，不用去应用商店下载
        </p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
          用手机浏览器打开链接 →「添加到主屏幕」→ 桌面出现「系解通」图标，打开后像 App 一样全屏使用，装好后<span className="font-semibold text-ink">没网也能用</span>。安卓和 iPhone 都可以。
        </p>
      </Card>

      <Card className="mb-4">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="text-base font-bold text-ink">安卓手机</h2>
          <Pill tone="mint">Chrome / 系统浏览器</Pill>
        </div>
        <ol className="grid gap-2.5">
          {ANDROID_STEPS.map((s, i) => (
            <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed text-ink">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                {i + 1}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="mb-4">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="text-base font-bold text-ink">iPhone</h2>
          <Pill tone="sky">Safari 浏览器</Pill>
        </div>
        <ol className="grid gap-2.5">
          {IOS_STEPS.map((s, i) => (
            <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed text-ink">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                {i + 1}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="mb-4 !bg-cream/50">
        <h2 className="mb-1.5 text-sm font-bold text-ink">几个小提醒</h2>
        <ul className="grid list-disc gap-1.5 pl-5 text-[13px] leading-relaxed text-ink-2">
          <li>微信/QQ 里直接打开链接功能不全，请点右上角「在浏览器打开」或复制链接到浏览器。</li>
          <li>学习记录存在当前手机、当前浏览器里：手机上固定用桌面那个「系解通」图标进入，不要换浏览器混着用。</li>
          <li>学习记录只保存在这台手机上：清理浏览器数据或换手机后会丢失，请留意不要误清浏览器数据。</li>
          <li>iPhone 必须"添加到主屏幕"后才能离线使用；安卓装好后断网也能打开。</li>
        </ul>
      </Card>
    </div>
  )
}
