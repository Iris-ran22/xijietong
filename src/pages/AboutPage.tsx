import { useNavigate } from 'react-router-dom'
import { Card, Pill, TopBar } from '../components/ui'

// 关于系解通：内容来源、开源模型署名、免责声明、隐私说明
export default function AboutPage() {
  const navigate = useNavigate()
  return (
    <div className="mx-auto min-h-dvh max-w-[480px] px-4 pb-10">
      <TopBar title="关于系解通" onBack={() => navigate('/me')} />

      <Card className="mb-4 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-[20px] bg-gradient-to-br from-mint to-sky text-3xl shadow-[var(--shadow-card)]">
          🦷
        </div>
        <h1 className="mt-2 text-xl font-bold text-ink">系解通</h1>
        <p className="text-xs text-ink-2">系统解剖学复习助手 · v0.3.0</p>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-2">刷题 · 知识点 · 口诀 · 打卡 · 番茄钟 · 遗忘曲线复习计划</p>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-1.5 text-sm font-bold text-ink">内容来源</h2>
        <ul className="grid list-disc gap-1.5 pl-5 text-[13px] leading-relaxed text-ink-2">
          <li>人民卫生出版社《系统解剖学》第 10 版（丁文龙主审，崔慧先、刘学政主编）——知识点、名词解释原文、术语标准</li>
          <li>浙江大学出版社《人体解剖学实验·系统解剖学篇》（王俊波主编，袁张根、王征主编）——实验观察要点、标本辨认</li>
          <li>任课老师提供的学习资料（主观题、实验任务单、实物复习题等）——题目与重点范围</li>
        </ul>
        <p className="mt-2 text-xs leading-relaxed text-ink-2">
          名词解释的标准答案使用教材原话（仅做语句通顺的微调）；解析、口诀、自编客观题均以两本教材和老师资料为依据整理。题目上的来源标签（人卫10版 / 实验指导 / 老师主观题 / 自编）会告诉你每道题的出处。
        </p>
      </Card>

      <Card className="mb-4">
        <div className="mb-1.5 flex items-center gap-2">
          <h2 className="text-sm font-bold text-ink">开源 3D 人体模型</h2>
          <Pill tone="lavender">第二期接入</Pill>
        </div>
        <p className="text-[13px] leading-relaxed text-ink-2">3D 人体解剖模型将来自以下开源项目，按许可要求署名（第二期上线后在模型页底部也会显示）：</p>
        <ul className="mt-2 grid gap-1.5 text-[13px] leading-relaxed text-ink-2">
          <li>
            <span className="font-semibold text-ink">BodyParts3D</span> – The Database Center for Life Science – CC BY-SA 2.1 Japan
          </li>
          <li>
            <span className="font-semibold text-ink">Z-Anatomy</span> – The libre 3D atlas of anatomy – CC BY-SA 4.0
          </li>
        </ul>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-1.5 text-sm font-bold text-ink">你的数据</h2>
        <p className="text-[13px] leading-relaxed text-ink-2">
          系解通不注册账号、不联网收集任何信息：学习记录、设置全部只保存在这台手机的浏览器里，不会上传。也正因如此，清理浏览器数据或换手机后记录无法找回，请留意不要误清浏览器数据。
        </p>
      </Card>

      <Card className="mb-4 !bg-cream/50">
        <h2 className="mb-1.5 text-sm font-bold text-ink">免责声明</h2>
        <p className="text-[13px] leading-relaxed text-ink-2">
          本软件「系解通」仅供学习复习参考，不用于任何商业用途。知识点、名词解释、题目与解析均整理自公开出版教材及任课教师提供的学习资料，内容以教材和任课教师讲授为准；如发现出入，请以教材原文为准并反馈修订。如您是权利人并认为内容使用不当，请联系删除。
        </p>
      </Card>
    </div>
  )
}
