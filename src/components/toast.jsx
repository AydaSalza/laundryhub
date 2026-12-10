import { useCallback, useMemo, useState } from 'react'

import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

import { ToastContext } from '@/lib/toast-context'
import { toastVariants } from '@/lib/motion'

const TONES = {
  success: { icon: CheckCircle2, className: 'border-success/30 bg-success-container text-success-on-container' },
  error: { icon: AlertCircle, className: 'border-danger/30 bg-danger-container text-danger-on-container' },
  info: { icon: Info, className: 'border-info/30 bg-info-container text-info-on-container' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback(
    (message, tone = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((current) => [...current, { id, message, tone }])
      setTimeout(() => dismiss(id), 4500)
      return id
    },
    [dismiss],
  )

  const value = useMemo(
    () => ({
      toast: show,
      success: (message) => show(message, 'success'),
      error: (message) => show(message, 'error'),
      info: (message) => show(message, 'info'),
    }),
    [show],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-3 bottom-20 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => {
            const tone = TONES[item.tone] ?? TONES.info
            const Icon = tone.icon
            return (
              <motion.div
                key={item.id}
                layout
                role={item.tone === 'error' ? 'alert' : 'status'}
                variants={toastVariants}
                initial="hidden"
                animate="show"
                exit="exit"
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3 shadow-overlay ${tone.className}`}
              >
                <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                <p className="flex-1 text-sm font-semibold">{item.message}</p>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Tutup notifikasi"
                  className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-black/5 active:bg-black/10"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
