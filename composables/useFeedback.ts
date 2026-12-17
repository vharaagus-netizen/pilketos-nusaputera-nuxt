import Swal from 'sweetalert2'
import confetti from 'canvas-confetti'

export type UiSoundType = 'click' | 'select' | 'next' | 'celebration' | 'tada'
export type ConfettiType = 'cannon' | 'side-cannons' | 'burst'

let audioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (!import.meta.client) return null
  const Win = window as unknown as {
    AudioContext?: typeof AudioContext
    webkitAudioContext?: typeof AudioContext
  }
  const AudioClass = Win.AudioContext || Win.webkitAudioContext
  if (!audioCtx && AudioClass) {
    audioCtx = new AudioClass()
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function playUiSound(type: UiSoundType = 'click') {
  if (!import.meta.client) return
  try {
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime
    const gainNode = ctx.createGain()
    gainNode.connect(ctx.destination)

    if (type === 'click') {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(480, now)
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.04)
      gainNode.gain.setValueAtTime(0.04, now)
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.04)
      osc.connect(gainNode)
      osc.start(now)
      osc.stop(now + 0.04)
    } else if (type === 'select') {
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(520, now)
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.08)
      gainNode.gain.setValueAtTime(0.06, now)
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
      osc.connect(gainNode)
      osc.start(now)
      osc.stop(now + 0.09)
    } else if (type === 'next') {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(600, now)
      osc.frequency.exponentialRampToValueAtTime(900, now + 0.07)
      gainNode.gain.setValueAtTime(0.05, now)
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.08)
      osc.connect(gainNode)
      osc.start(now)
      osc.stop(now + 0.08)
    } else {
      const freqs = [523.25, 659.25, 783.99, 1046.5]
      freqs.forEach((freq, idx) => {
        const noteOsc = ctx.createOscillator()
        const noteGain = ctx.createGain()
        const noteTime = now + idx * 0.07
        noteOsc.type = 'sine'
        noteOsc.frequency.setValueAtTime(freq, noteTime)
        noteGain.gain.setValueAtTime(0.08, noteTime)
        noteGain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.45)
        noteOsc.connect(noteGain)
        noteGain.connect(ctx.destination)
        noteOsc.start(noteTime)
        noteOsc.stop(noteTime + 0.45)
      })
    }
  } catch {
    // Graceful no-op when audio context is blocked
  }
}

export function fireConfetti(type: ConfettiType = 'cannon') {
  if (!import.meta.client) return
  try {
    if (type === 'cannon') {
      const count = 200
      const defaults = {
        origin: { y: 0.7 },
        colors: ['#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'],
      }
      const fire = (ratio: number, opts: confetti.Options) => {
        confetti({ ...defaults, ...opts, particleCount: Math.floor(count * ratio) })
      }
      fire(0.25, { spread: 26, startVelocity: 55 })
      fire(0.2, { spread: 60 })
      fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 })
      fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 })
      fire(0.1, { spread: 120, startVelocity: 45 })
    } else if (type === 'side-cannons') {
      const end = Date.now() + 1500
      const colors = ['#6366f1', '#10b981', '#f59e0b', '#ec4899']
      const frame = () => {
        confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0, y: 0.8 }, colors })
        confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1, y: 0.8 }, colors })
        if (Date.now() < end) requestAnimationFrame(frame)
      }
      frame()
    } else {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } })
    }
  } catch {
    // Ignore confetti failure
  }
}

export function useFeedback() {
  const Toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3500,
    timerProgressBar: true,
    didOpen: (toast) => {
      toast.onmouseenter = Swal.stopTimer
      toast.onmouseleave = Swal.resumeTimer
    },
  })

  const showToast = (
    type: 'success' | 'error' | 'warning' | 'info',
    message: string,
    withEffect = true
  ) => {
    if (!import.meta.client) return
    Toast.fire({ icon: type, title: message })
    if (withEffect && type === 'success') {
      fireConfetti('burst')
      playUiSound('celebration')
    }
  }

  const showAlert = (
    type: 'success' | 'error' | 'warning' | 'info',
    title: string,
    text: string,
    withEffect = true
  ) => {
    if (!import.meta.client) return Promise.resolve()
    if (withEffect && type === 'success') {
      fireConfetti('burst')
      playUiSound('celebration')
    }
    return Swal.fire({
      icon: type,
      title,
      text,
      confirmButtonColor: '#3b82f6',
      confirmButtonText: 'Tutup',
    })
  }

  const confirmDialog = async (opts: {
    title: string
    text: string
    type?: 'warning' | 'question' | 'info'
    confirmText?: string
    confirmColor?: string
    cancelText?: string
  }): Promise<boolean> => {
    if (!import.meta.client) return false
    const res = await Swal.fire({
      title: opts.title,
      text: opts.text,
      icon: opts.type || 'warning',
      showCancelButton: true,
      confirmButtonColor: opts.confirmColor || '#3b82f6',
      cancelButtonColor: '#6b7280',
      confirmButtonText: opts.confirmText || 'Ya, Lanjutkan',
      cancelButtonText: opts.cancelText || 'Batal',
      reverseButtons: true,
    })
    return res.isConfirmed
  }

  return {
    playUiSound,
    fireConfetti,
    showToast,
    showAlert,
    confirmDialog,
  }
}

export function extractApiError(err: unknown, fallback = 'Terjadi kesalahan pada server.'): string {
  if (err && typeof err === 'object') {
    const e = err as { data?: { statusMessage?: string; message?: string }; statusMessage?: string; message?: string }
    return e.data?.statusMessage || e.data?.message || e.statusMessage || e.message || fallback
  }
  return fallback
}
