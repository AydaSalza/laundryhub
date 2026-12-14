import { useEffect, useRef } from 'react'

import { animate, useMotionValue, useReducedMotion } from 'framer-motion'

const numberFormatter = new Intl.NumberFormat('id-ID')
const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

function formatValue(value, format) {
  if (format === 'rupiah') return rupiahFormatter.format(value)
  if (format === 'percent') return `${Math.round(value)}%`
  return numberFormatter.format(Math.round(value))
}

/**
 * Angka yang beranimasi menuju nilai target memakai Framer Motion.
 * Nilai awal dirender langsung agar tidak ada layout shift saat SSR.
 */
export function AnimatedNumber({ value = 0, format = 'number', duration = 0.75, className }) {
  const ref = useRef(null)
  const reducedMotion = useReducedMotion()
  const target = Number(value) || 0
  const motionValue = useMotionValue(0)

  useEffect(() => {
    if (reducedMotion) {
      if (ref.current) ref.current.textContent = formatValue(target, format)
      return undefined
    }

    const controls = animate(motionValue, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        if (ref.current) ref.current.textContent = formatValue(latest, format)
      },
    })

    return () => controls.stop()
  }, [target, duration, format, motionValue, reducedMotion])

  return (
    <span ref={ref} className={className}>
      {formatValue(target, format)}
    </span>
  )
}
