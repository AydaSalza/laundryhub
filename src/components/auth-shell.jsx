import { Link } from '@tanstack/react-router'
import { ArrowLeft, WashingMachine } from 'lucide-react'

import { LoginPreview } from '@/components/login-preview'

export function AuthTextLink({ className, children, ...props }) {
  return (
    <Link
      className={`rounded-sm font-semibold text-brand underline-offset-4 transition-colors hover:text-brand-dark hover:underline${className ? ` ${className}` : ''}`}
      {...props}
    >
      {children}
    </Link>
  )
}

export function AuthFooter({ children }) {
  return (
    <div className="mt-6 border-t border-line pt-5 text-sm leading-6 text-muted">{children}</div>
  )
}

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <main className="min-h-svh bg-canvas lg:grid lg:place-items-center lg:p-6 xl:p-8">
      <div className="mx-auto flex min-h-svh w-full max-w-[1180px] flex-col bg-canvas lg:grid lg:min-h-[700px] lg:grid-cols-[minmax(0,47fr)_minmax(0,53fr)] lg:overflow-hidden lg:rounded-[14px] lg:border lg:border-line lg:bg-surface">
        <section className="flex flex-1 flex-col px-5 pb-5 pt-6 sm:px-8 sm:pb-7 sm:pt-8 lg:px-10 lg:pb-8 lg:pt-8 xl:px-14">
          <header>
            <Link
              to="/"
              aria-label="Kembali ke beranda LaundryHub"
              className="inline-flex min-h-11 items-center gap-3 rounded-lg"
            >
              <span className="grid size-10 place-items-center rounded-[10px] bg-brand text-white">
                <WashingMachine aria-hidden="true" className="size-6" />
              </span>
              <span className="text-lg font-bold tracking-[-.02em] text-ink">LaundryHub</span>
            </Link>
          </header>

          <div className="flex flex-1 items-center py-9 sm:py-10 lg:py-8">
            <div className="mx-auto w-full max-w-[400px]">
              <h1 className="text-balance text-[28px] font-bold leading-9 tracking-[-.03em] text-ink">
                {title}
              </h1>
              <p className="mt-2 max-w-[38ch] text-[15px] leading-6 text-muted sm:text-base">
                {subtitle}
              </p>
              <div className="mt-7">{children}</div>
              {footer}
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line/80 pt-3 text-xs text-muted">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg font-semibold transition-colors hover:text-ink"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              Kembali ke beranda
            </Link>
            <span>© 2026 LaundryHub</span>
          </footer>
        </section>

        <LoginPreview />
      </div>
    </main>
  )
}
