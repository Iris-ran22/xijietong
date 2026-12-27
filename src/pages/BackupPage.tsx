import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, FileCheck2, ShieldCheck, TriangleAlert, Upload } from 'lucide-react'
import { Button, Card, TopBar, toast } from '../components/ui'
import { exportAll } from '../db'
import {
  createBackup,
  parseBackup,
  restoreBackup,
  serializeBackup,
  type BackupFile,
} from '../lib/backup'
import { toDateKey } from '../lib/dates'

interface Counts {
  attempts: number
  checkins: number
  pomodoroSessions: number
  questionState: number
  cardState: number
  schedules: number
}

function countsOf(data: { [k: string]: unknown[] }): Counts {
  return {
    attempts: data.attempts?.length ?? 0,
    checkins: data.checkins?.length ?? 0,
    pomodoroSessions: data.pomodoroSessions?.length ?? 0,
    questionState: data.questionState?.length ?? 0,
    cardState: data.cardState?.length ?? 0,
    schedules: data.schedules?.length ?? 0,
  }
}

// 数据备份与恢复：导出 JSON 文件 / 导入前先校验（坏文件一律拒绝、现有数据不动）
export default function BackupPage() {
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [counts, setCounts] = useState<Counts | null>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(false)

  const refresh = useCallback(async () => {
    const data = await exportAll()
    setCounts(countsOf(data as unknown as Record<string, unknown[]>))
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function handleExport() {
    try {
      const file = await createBackup()
      const blob = new Blob([serializeBackup(file)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `系解通-学习数据备份-${toDateKey()}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast('备份文件已生成，请妥善保存', 'success')
    } catch {
      toast('导出失败，请重试', 'error')
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = '' // 允许重复选同一个文件
    if (!f) return
    setPending(null)
    setError(null)
    let text = ''
    try {
      text = await f.text()
    } catch {
      setError('读取文件失败，请重试')
      return
    }
    const res = parseBackup(text)
    if (!res.ok) {
      setError(res.error)
      toast('这个文件不能用来恢复', 'error')
      return
    }
    setPending(res.file)
  }

  async function confirmRestore() {
    if (!pending || restoring) return
    setRestoring(true)
    try {
      await restoreBackup(pending)
      toast('恢复成功！学习记录已还原', 'success')
      setPending(null)
      await refresh()
    } catch (err) {
      const msg = err instanceof Error ? err.message : '恢复失败'
      setError(msg)
      toast(msg, 'error')
    } finally {
      setRestoring(false)
    }
  }

  const pendingCounts = pending ? countsOf(pending.data as unknown as Record<string, unknown[]>) : null

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] px-4 pb-10">
      <TopBar title="数据备份与恢复" onBack={() => navigate('/me')} />

      {/* 当前数据概况 */}
      <Card className="mb-4">
        <h2 className="mb-2 text-sm font-bold text-ink">这台手机上现在的学习记录</h2>
        {counts ? (
          <div className="grid grid-cols-3 gap-2 text-center">
            <MiniStat label="答题记录" value={counts.attempts} />
            <MiniStat label="复习排程" value={counts.schedules} />
            <MiniStat label="题目状态" value={counts.questionState} />
            <MiniStat label="知识卡状态" value={counts.cardState} />
            <MiniStat label="打卡天数" value={counts.checkins} />
            <MiniStat label="番茄记录" value={counts.pomodoroSessions} />
          </div>
        ) : (
          <p className="text-sm text-ink-3">统计中…</p>
        )}
        <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-3">
          <ShieldCheck size={13} className="mt-0.5 shrink-0" />
          所有记录只存在这台手机的浏览器里，不会上传到任何服务器。换手机、清理浏览器数据前，请先导出一份备份。
        </p>
      </Card>

      {/* 导出 */}
      <Card className="mb-4">
        <h2 className="mb-1 text-sm font-bold text-ink">导出备份</h2>
        <p className="mb-3 text-xs leading-relaxed text-ink-2">
          把全部学习记录打包成一个 .json 文件保存到手机或电脑。备份文件里是纯文字，不会上传到网络。
        </p>
        <Button block onClick={handleExport}>
          <Download size={17} /> 导出备份文件
        </Button>
      </Card>

      {/* 导入 */}
      <Card className="mb-4">
        <h2 className="mb-1 text-sm font-bold text-ink">从备份恢复</h2>
        <p className="mb-3 text-xs leading-relaxed text-ink-2">
          选择之前导出的备份文件。系统会先检查文件是否完整、版本是否支持；<span className="font-semibold text-ink">文件有问题时不会改动你现在的数据</span>。确认恢复会覆盖当前手机上的学习记录。
        </p>
        <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleFile} className="hidden" aria-label="选择备份文件" />
        <Button block variant="secondary" onClick={() => fileRef.current?.click()}>
          <Upload size={17} /> 选择备份文件…
        </Button>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-error-soft px-3 py-2.5 text-xs leading-relaxed text-error" role="alert">
            <TriangleAlert size={15} className="mt-0.5 shrink-0" />
            <span>
              {error}
              <br />
              当前数据没有做任何改动。
            </span>
          </div>
        )}

        {pending && pendingCounts && (
          <div className="mt-3 rounded-2xl bg-primary-soft/70 p-3.5">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
              <FileCheck2 size={16} /> 备份文件检查通过
            </p>
            <p className="mt-1 text-xs text-ink-2">
              备份时间：{pending.exportedAt ? new Date(pending.exportedAt).toLocaleString('zh-CN') : '未知'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-2">
              包含：答题记录 {pendingCounts.attempts} · 复习排程 {pendingCounts.schedules} · 题目状态 {pendingCounts.questionState} · 知识卡状态 {pendingCounts.cardState} · 打卡 {pendingCounts.checkins} 天 · 番茄 {pendingCounts.pomodoroSessions} 条
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="sm" variant="secondary" onClick={() => setPending(null)}>
                取消
              </Button>
              <Button size="sm" disabled={restoring} onClick={confirmRestore}>
                {restoring ? '恢复中…' : '确认恢复'}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-bg py-2.5">
      <p className="text-xl font-bold text-ink">{value}</p>
      <p className="text-[11px] text-ink-2">{label}</p>
    </div>
  )
}
