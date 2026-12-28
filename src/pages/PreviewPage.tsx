import { useState, type ReactNode } from 'react'
import { Star, Timer } from 'lucide-react'
import { BottomSheet, Button, Card, EmptyState, FlipCard, Pill, ProgressRing, TopBar, toast } from '../components/ui'

// 组件预览页：只在开发环境（import.meta.env.DEV）挂载，用来检查组件样式；不进底部导航
export default function PreviewPage() {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [flipped, setFlipped] = useState(false)

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-4xl px-4 pb-10">
      <TopBar title="组件预览（开发用）" />
      <div className="space-y-5">
        <Section title="Pill 标签">
          <div className="flex flex-wrap gap-2">
            <Pill tone="mint">人卫10版</Pill>
            <Pill tone="pink">口腔重点</Pill>
            <Pill tone="cream">口诀</Pill>
            <Pill tone="lavender">神经系统</Pill>
            <Pill tone="sky">番茄钟</Pill>
            <Pill tone="coral">易错</Pill>
            <Pill tone="primary">已核对</Pill>
            <Pill tone="warning">待核对</Pill>
            <Pill tone="error">答错了</Pill>
            <Pill tone="neutral">示例</Pill>
            <Pill tone="cream">
              <Star size={12} /> 老师强调
            </Pill>
          </div>
        </Section>

        <Section title="Button 按钮">
          <div className="grid grid-cols-2 gap-2">
            <Button>主按钮</Button>
            <Button variant="secondary">次按钮</Button>
            <Button variant="ghost">文字按钮</Button>
            <Button variant="danger">危险按钮</Button>
            <Button size="sm">小按钮</Button>
            <Button size="sm" variant="secondary">
              小按钮
            </Button>
            <Button disabled>不可点</Button>
            <Button variant="secondary" disabled>
              不可点
            </Button>
          </div>
          <Button block size="lg" className="mt-2">
            <Timer size={18} /> 开始专注 25 分钟
          </Button>
        </Section>

        <Section title="Card 卡片">
          <div className="space-y-2">
            <Card>普通卡片：白底 + 20px 圆角 + 轻阴影</Card>
            <Card accent="mint">
              <p className="font-semibold text-ink">薄荷色条卡片</p>
              <p className="text-[13px] text-ink-2">左侧色条标识分类</p>
            </Card>
            <Card accent="lavender">薰衣草色条卡片</Card>
            <Card accent="coral">珊瑚橘色条卡片</Card>
          </div>
        </Section>

        <Section title="ProgressRing 进度环">
          <div className="flex items-center gap-5">
            <ProgressRing value={0.72}>
              <span className="text-lg font-bold text-ink">72%</span>
            </ProgressRing>
            <ProgressRing value={0.4} size={72} stroke={8} color="var(--color-sky)">
              <span className="text-sm font-bold text-ink">4/10</span>
            </ProgressRing>
            <ProgressRing value={1} size={56} stroke={7}>
              <span className="text-xs font-bold text-primary">✓</span>
            </ProgressRing>
          </div>
        </Section>

        <Section title="EmptyState 空状态">
          <EmptyState
            emoji="🌱"
            title="这里还空空的"
            description="开始第一次练习后，错题会出现在这里"
            action={
              <Button size="sm" variant="secondary">
                去刷题
              </Button>
            }
          />
        </Section>

        <Section title="FlipCard 翻卡（点击翻转）">
          <FlipCard
            className="h-40"
            flipped={flipped}
            onFlip={setFlipped}
            front={
              <div className="flex h-full flex-col items-center justify-center gap-2 rounded-[20px] bg-surface p-5 text-center shadow-[var(--shadow-card)]">
                <Pill tone="pink">示例题 · 名词解释</Pill>
                <p className="font-semibold text-ink">示例题干（占位文字，非真实考点）</p>
                <p className="text-xs text-ink-3">点击卡片查看答案</p>
              </div>
            }
            back={
              <div className="flex h-full flex-col items-center justify-center gap-1 rounded-[20px] bg-primary-soft p-5 text-center">
                <p className="text-xs text-primary">教材原文 · 示例</p>
                <p className="text-sm text-ink">示例答案（占位文字，非真实考点）</p>
              </div>
            }
          />
          <p className="mt-1 text-center text-xs text-ink-3">当前：{flipped ? '背面（答案）' : '正面（题干）'}</p>
        </Section>

        <Section title="BottomSheet 底部弹层 + Toast 轻提示">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSheetOpen(true)}>
              打开底部弹层
            </Button>
            <Button size="sm" variant="secondary" onClick={() => toast('已收藏')}>
              默认提示
            </Button>
            <Button size="sm" variant="secondary" onClick={() => toast('答对啦', 'success')}>
              成功提示
            </Button>
            <Button size="sm" variant="secondary" onClick={() => toast('答错了，已加入错题本', 'error')}>
              错误提示
            </Button>
          </div>
        </Section>
      </div>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="答题卡（示例）"
        footer={
          <Button block onClick={() => setSheetOpen(false)}>
            交卷
          </Button>
        }
      >
        <p className="text-sm text-ink-2">这里是弹层内容区，可以上下滚动。</p>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {Array.from({ length: 15 }, (_, i) => (
            <div key={i} className="flex h-10 items-center justify-center rounded-xl bg-primary-soft text-sm font-semibold text-primary">
              {i + 1}
            </div>
          ))}
        </div>
      </BottomSheet>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-ink-2">{title}</h2>
      {children}
    </section>
  )
}
