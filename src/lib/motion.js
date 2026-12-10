/**
 * Token animasi bersama.
 *
 * Semua durasi dan easing sengaja dibuat pendek agar perubahan state terasa
 * responsif, bukan dekoratif. Nilai ini dipakai ulang oleh seluruh halaman
 * supaya ritme gerak aplikasi tetap konsisten.
 */

export const easeOutExpo = [0.22, 1, 0.36, 1]

export const spring = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.8,
}

export const softSpring = {
  type: 'spring',
  stiffness: 260,
  damping: 28,
  mass: 0.9,
}

export const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: easeOutExpo } },
}

export const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.24, ease: easeOutExpo } },
}

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.96 },
  show: { opacity: 1, scale: 1, transition: spring },
}

export const stagger = (delay = 0.045, start = 0.02) => ({
  hidden: {},
  show: { transition: { staggerChildren: delay, delayChildren: start } },
})

export const rowVariant = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.26, ease: easeOutExpo } },
}

export const cardVariant = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.34, ease: easeOutExpo } },
}

export const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: easeOutExpo } },
  exit: { opacity: 0, y: -4, transition: { duration: 0.14, ease: easeOutExpo } },
}

export const stepVariants = {
  hidden: { opacity: 0, x: 16 },
  show: { opacity: 1, x: 0, transition: { duration: 0.24, ease: easeOutExpo } },
  exit: { opacity: 0, x: -12, transition: { duration: 0.14, ease: easeOutExpo } },
}

export const backdropVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2, ease: easeOutExpo } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: easeOutExpo } },
}

export const modalVariants = {
  hidden: { opacity: 0, y: 24, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: spring },
  exit: { opacity: 0, y: 16, scale: 0.98, transition: { duration: 0.16, ease: easeOutExpo } },
}

export const popVariants = {
  hidden: { opacity: 0, y: -8, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: spring },
  exit: { opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.14, ease: easeOutExpo } },
}

export const toastVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: spring },
  exit: { opacity: 0, x: 24, transition: { duration: 0.16, ease: easeOutExpo } },
}

export const drawerVariants = {
  hidden: { x: '-100%' },
  show: { x: 0, transition: spring },
  exit: { x: '-100%', transition: { duration: 0.2, ease: easeOutExpo } },
}

/** Reveal saat elemen masuk viewport (dipakai di halaman publik). */
export const reveal = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: easeOutExpo } },
}
