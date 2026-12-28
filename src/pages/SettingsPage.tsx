import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, TopBar, toast } from '../components/ui'
import * as repo from '../db/repositories'

interface Draft {
  nickname: string
  examDate: string
  dailyNewLimit: number
  dailyReviewLimit: number
  checkinGoalMinutes: number
  reminderTime: string
}

function clampInt(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback
  return Math.min(max, Math.max(min, Math.round(v)))
}

const num = (e: React.ChangeEvent<HTMLInputElement>) => (e.target.value === '' ? NaN : Number(e.target.value))

// 学习设置：昵称、考试日期、每日新学/复习上限、打卡目标、提醒时间（保存到 settings 表）
export default function SettingsPage() {
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void repo.getSettings().then((s) =>
      setDraft({
        nickname: s.nickname,
        examDate: s.examDate ?? '',
        dailyNewLimit: s.dailyNewLimit,
        dailyReviewLimit: s.dailyReviewLimit,
        checkinGoalMinutes: s.checkinGoalMinutes,
        reminderTime: s.reminderTime,
      }),
    )
  }, [])

  if (!draft) {
    return (
      <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4">
        <TopBar title="学习设置" onBack={() => navigate('/me')} />
        <p className="py-10 text-center text-sm text-ink-3">加载中…</p>
      </div>
    )
  }

  async function save() {
    if (!draft || saving) return
    setSaving(true)
    try {
      const next: Draft = {
        nickname: draft.nickname.trim() || '同学',
        examDate: draft.examDate,
        dailyNewLimit: clampInt(draft.dailyNewLimit, 0, 200, 10),
        dailyReviewLimit: clampInt(draft.dailyReviewLimit, 1, 500, 30),
        checkinGoalMinutes: clampInt(draft.checkinGoalMinutes, 1, 300, 15),
        reminderTime: draft.reminderTime || '20:00',
      }
      await repo.updateSettings({
        nickname: next.nickname,
        examDate: next.examDate || undefined,
        dailyNewLimit: next.dailyNewLimit,
        dailyReviewLimit: next.dailyReviewLimit,
        checkinGoalMinutes: next.checkinGoalMinutes,
        reminderTime: next.reminderTime,
      })
      setDraft(next)
      toast('设置已保存', 'success')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-28">
      <TopBar title="学习设置" onBack={() => navigate('/me')} />

      <Card className="mb-4">
        <h2 className="mb-3 text-sm font-bold text-ink">个人信息</h2>
        <div className="grid gap-3">
          <Field label="昵称" hint="首页问候语里会显示">
            <input
              value={draft.nickname}
              onChange={(e) => setDraft({ ...draft, nickname: e.target.value })}
              maxLength={12}
              placeholder="同学"
              className={INPUT}
            />
          </Field>
          <Field label="考试日期" hint="用于首页倒计时；离考试越近，复习间隔会自动收紧。不填则一直按标准间隔复习。">
            <input
              type="date"
              value={draft.examDate}
              onChange={(e) => setDraft({ ...draft, examDate: e.target.value })}
              className={INPUT}
            />
          </Field>
        </div>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-3 text-sm font-bold text-ink">复习计划</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="每天新学上限（张）" hint="复习计划页「还没学的新知识卡」一次展示几张">
            <input type="number" inputMode="numeric" value={Number.isFinite(draft.dailyNewLimit) ? draft.dailyNewLimit : ''} onChange={(e) => setDraft({ ...draft, dailyNewLimit: num(e) })} className={INPUT} />
          </Field>
          <Field label="每天复习上限（项）" hint="到期太多时超出部分顺延到明天">
            <input type="number" inputMode="numeric" value={Number.isFinite(draft.dailyReviewLimit) ? draft.dailyReviewLimit : ''} onChange={(e) => setDraft({ ...draft, dailyReviewLimit: num(e) })} className={INPUT} />
          </Field>
        </div>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-3 text-sm font-bold text-ink">打卡与提醒</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="自动打卡目标（分钟）" hint="当天专注满这么多分钟就自动满足打卡条件">
            <input type="number" inputMode="numeric" value={Number.isFinite(draft.checkinGoalMinutes) ? draft.checkinGoalMinutes : ''} onChange={(e) => setDraft({ ...draft, checkinGoalMinutes: num(e) })} className={INPUT} />
          </Field>
          <Field label="每天提醒时间" hint="导出日历提醒时使用（打卡页）">
            <input type="time" value={draft.reminderTime} onChange={(e) => setDraft({ ...draft, reminderTime: e.target.value })} className={INPUT} />
          </Field>
        </div>
      </Card>

      <p className="mb-3 text-center text-[11px] leading-relaxed text-ink-3">所有设置只保存在这台手机上，保存后立即生效。</p>

      <div
        className="fixed bottom-0 left-1/2 z-20 w-full max-w-[480px] lg:max-w-3xl -translate-x-1/2 border-t border-line bg-bg/95 px-4 pt-3 backdrop-blur"
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
      >
        <Button block size="lg" disabled={saving} onClick={save}>
          {saving ? '保存中…' : '保存设置'}
        </Button>
      </div>
    </div>
  )
}

const INPUT =
  'h-11 w-full rounded-2xl border-[1.5px] border-line bg-bg px-4 text-[15px] text-ink outline-none placeholder:text-ink-3 focus:border-primary'

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-snug text-ink-3">{hint}</span>}
    </label>
  )
}
