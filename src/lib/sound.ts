// 系解通 · 提示音（Web Audio 现场合成，不需要音频文件）
// 注意：浏览器要求先有用户点击才能出声，所以开始计时时调用 ensureAudioUnlocked()

let ctx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  try {
    if (ctx) return ctx
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    return ctx
  } catch {
    return null
  }
}

/** 在用户点击"开始"时调用：创建/唤醒音频环境 */
export function ensureAudioUnlocked(): void {
  const c = getAudioContext()
  if (c && c.state === 'suspended') void c.resume()
}

/** 播放结束提示音：上行三音（G5 → B5 → D6） */
export function playChime(): void {
  try {
    const c = getAudioContext()
    if (!c) return
    if (c.state === 'suspended') void c.resume()
    const t0 = c.currentTime + 0.02
    const notes = [784, 988, 1175]
    notes.forEach((freq, i) => {
      const osc = c.createOscillator()
      const gain = c.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const t = t0 + i * 0.18
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55)
      osc.connect(gain)
      gain.connect(c.destination)
      osc.start(t)
      osc.stop(t + 0.6)
    })
  } catch {
    /* 静默失败：没有声音也不影响计时 */
  }
}
