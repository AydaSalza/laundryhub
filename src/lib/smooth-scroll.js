import { useEffect, useRef } from 'react'

import { useRouterState } from '@tanstack/react-router'
import Lenis from 'lenis'

let activeLenis = null
let lockCount = 0

/** Hentikan sementara Lenis saat modal/drawer fullscreen terbuka. */
export function pauseSmoothScroll() {
  lockCount += 1
  if (activeLenis) activeLenis.stop()
}

/** Aktifkan kembali Lenis setelah semua modal/drawer ditutup. */
export function resumeSmoothScroll() {
  lockCount = Math.max(0, lockCount - 1)
  if (lockCount === 0 && activeLenis) activeLenis.start()
}

export function scrollToTop(immediate = true) {
  if (activeLenis) {
    activeLenis.scrollTo(0, { immediate })
    return
  }
  if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' })
}

/**
 * Inersia smooth-scrolling bergaya Framer dengan Lenis.
 *
 * - Hanya aktif di klien dan menghormati `prefers-reduced-motion`.
 * - Otomatis kembali ke atas saat pathname berubah.
 * - Anchor `#id` di halaman yang sama digulir mulus dengan offset header.
 */
export function useSmoothScroll() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const firstRun = useRef(true)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReduced) {
      activeLenis = null
      return undefined
    }

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
      wheelMultiplier: 0.95,
      autoRaf: false,
    })

    activeLenis = lenis
    if (lockCount > 0) lenis.stop()

    let rafId = 0
    const raf = (time) => {
      lenis.raf(time)
      rafId = window.requestAnimationFrame(raf)
    }
    rafId = window.requestAnimationFrame(raf)

    // Gulir mulus untuk tautan anchor di halaman yang sama.
    const handleAnchorClick = (event) => {
      const anchor = event.target.closest?.('a[href^="#"]')
      if (!anchor) return
      const hash = anchor.getAttribute('href')
      if (!hash || hash === '#') return
      const target = document.querySelector(hash)
      if (!target) return
      event.preventDefault()
      lenis.scrollTo(target, { offset: -76, duration: 1.15 })
      window.history.replaceState(window.history.state, '', hash)
    }

    document.addEventListener('click', handleAnchorClick)

    return () => {
      document.removeEventListener('click', handleAnchorClick)
      window.cancelAnimationFrame(rafId)
      if (activeLenis === lenis) activeLenis = null
      lenis.destroy()
    }
  }, [])

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    scrollToTop(true)
  }, [pathname])
}
