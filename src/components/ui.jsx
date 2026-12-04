import { useEffect, useId, useRef } from 'react'

import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  CreditCard,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'

import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from '@/lib/constants'
import { formatDateTime } from '@/lib/format'

const cx = (...values) => values.filter(Boolean).join(' ')

/* -------------------------------------------------------------------------- */
/* Button                                                                     */
/* -------------------------------------------------------------------------- */

const BUTTON_BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:translate-y-px disabled:cursor-not-allowed'

const BUTTON_VARIANTS = {
  primary:
    'bg-brand text-white shadow-card hover:bg-brand-dark active:bg-brand-dark active:shadow-none disabled:bg-brand/40 disabled:text-white/80',
  secondary:
    'border border-control bg-surface text-ink hover:border-brand hover:bg-canvas active:bg-line disabled:border-line disabled:text-muted',
  ghost: 'text-brand hover:bg-brand/10 active:bg-brand/20 disabled:text-muted',
  danger: 'bg-danger text-white hover:brightness-95 active:brightness-90 disabled:bg-danger/40',
}

export function Button({
  variant = 'primary',
  icon: Icon,
  loading = false,
  fullWidth = false,
  className,
  children,
  disabled,
  ...props
}) {
  return (
    <button
      type={props.type ?? 'button'}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        BUTTON_BASE,
        BUTTON_VARIANTS[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading ? (
        <Loader2 aria-hidden="true" className="size-5 animate-spin" />
      ) : Icon ? (
        <Icon aria-hidden="true" className="size-5 shrink-0" />
      ) : null}
      {children}
    </button>
  )
}

export function ButtonLink({
  variant = 'primary',
  icon: Icon,
  fullWidth = false,
  className,
  children,
  to,
  ...props
}) {
  return (
    <Link
      to={to}
      className={cx(
        BUTTON_BASE,
        BUTTON_VARIANTS[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {Icon ? <Icon aria-hidden="true" className="size-5 shrink-0" /> : null}
      {children}
    </Link>
  )
}

export function IconButton({ label, icon: Icon, className, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'grid size-11 shrink-0 place-items-center rounded-lg border border-control bg-surface text-ink transition-colors hover:border-brand hover:bg-canvas hover:text-brand active:bg-line disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  )
}

/* -------------------------------------------------------------------------- */
/* Form fields                                                                */
/* -------------------------------------------------------------------------- */

export function Field({ label, htmlFor, hint, error, required, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
        {required ? <span className="ml-1 text-danger">*</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

const fieldClass =
  'min-h-12 w-full rounded-lg border border-control bg-surface px-3 text-base text-ink placeholder:text-muted focus:border-brand focus:ring-3 focus:ring-brand/20 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted'

export function Input({ error, className, ...props }) {
  return (
    <input
      className={cx(fieldClass, error && 'border-danger', className)}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    />
  )
}

export function Textarea({ error, className, rows = 4, ...props }) {
  return (
    <textarea
      rows={rows}
      className={cx(fieldClass, 'py-3', error && 'border-danger', className)}
      aria-invalid={error ? 'true' : undefined}
      {...props}
    />
  )
}

export function Select({ options, placeholder, className, ...props }) {
  return (
    <select
      className={cx(fieldClass, className)}
      {...props}
    >
      {placeholder ? <option value="">{placeholder}</option> : null}
      {(options ?? []).map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

/* -------------------------------------------------------------------------- */
/* Layout & display                                                           */
/* -------------------------------------------------------------------------- */

export function Card({ className, children, ...props }) {
  return (
    <section
      className={cx('rounded-xl border border-line bg-surface shadow-card', className)}
      {...props}
    >
      {children}
    </section>
  )
}

export function PageHeader({ title, subtitle, action, showBack = false, onBack }) {
  return (
    <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-3">
        {showBack ? (
          <IconButton label="Kembali" icon={ArrowLeft} onClick={onBack} />
        ) : null}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {title}
          </h1>
          {subtitle ? <p className="mt-1 text-sm text-muted sm:text-base">{subtitle}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  )
}

export function SectionTitle({ children, action }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-lg font-bold text-ink">{children}</h2>
      {action}
    </div>
  )
}

export function StatCard({ label, value, icon: Icon, tone = 'brand', hint }) {
  const tones = {
    brand: 'bg-brand/10 text-brand',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    info: 'bg-info/10 text-info',
  }
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{label}</p>
        {Icon ? (
          <span className={cx('grid size-10 place-items-center rounded-lg', tones[tone])}>
            <Icon aria-hidden="true" className="size-5" />
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{value}</p>
      {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
    </Card>
  )
}

export function Badge({ tone = 'neutral', icon: Icon, children, className }) {
  const tones = {
    neutral: 'bg-canvas text-muted border-line',
    brand: 'bg-brand/10 text-brand border-brand/20',
    success: 'bg-success/10 text-success border-success/20',
    warning: 'bg-warning/10 text-warning border-warning/20',
    danger: 'bg-danger/10 text-danger border-danger/20',
    info: 'bg-info/10 text-info border-info/20',
  }
  return (
    <span
      className={cx(
        'inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold sm:text-sm',
        tones[tone],
        className,
      )}
    >
      {Icon ? <Icon aria-hidden="true" className="size-4" /> : null}
      {children}
    </span>
  )
}

const STATUS_TONES = {
  received: 'info',
  washing: 'brand',
  drying: 'warning',
  ironing: 'warning',
  completed: 'success',
}

const STATUS_ICONS = {
  received: Inbox,
  washing: Clock3,
  drying: Clock3,
  ironing: Clock3,
  completed: CheckCircle2,
}

export function StatusBadge({ status }) {
  return (
    <Badge tone={STATUS_TONES[status] ?? 'neutral'} icon={STATUS_ICONS[status]}>
      {ORDER_STATUS_LABELS[status] ?? status}
    </Badge>
  )
}

const PAYMENT_TONES = { unpaid: 'danger', partial: 'warning', paid: 'success' }
const PAYMENT_LABELS = { unpaid: 'Belum bayar', partial: 'Bayar sebagian', paid: 'Lunas' }

export function PaymentBadge({ status }) {
  return (
    <Badge tone={PAYMENT_TONES[status] ?? 'neutral'} icon={CreditCard}>
      {PAYMENT_LABELS[status] ?? status}
    </Badge>
  )
}

export function PaymentMethodLabel({ method }) {
  return PAYMENT_METHOD_LABELS[method] ?? method
}

/* -------------------------------------------------------------------------- */
/* States                                                                     */
/* -------------------------------------------------------------------------- */

export function LoadingState({ label = 'Memuat data…', cards = 3 }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-3">
      <p className="text-sm font-semibold text-muted">{label}</p>
      {Array.from({ length: cards }, (_, index) => (
        <div
          key={index}
          className={cx(
            'animate-pulse rounded-xl border border-line bg-surface p-4',
            index % 2 === 0 ? 'h-24' : 'h-20',
          )}
        >
          <div className="h-4 w-1/3 rounded bg-canvas" />
          <div className="mt-3 h-4 w-2/3 rounded bg-canvas" />
          <div className="mt-3 h-4 w-1/4 rounded bg-canvas" />
        </div>
      ))}
    </div>
  )
}

export function ErrorState({ message = 'Gagal memuat data.', onRetry }) {
  return (
    <Card className="p-6 text-center">
      <AlertCircle aria-hidden="true" className="mx-auto size-10 text-danger" />
      <p role="alert" className="mt-3 font-semibold text-ink">{message}</p>
      {onRetry ? (
        <Button className="mt-4" variant="secondary" icon={RefreshCw} onClick={onRetry}>
          Ulangi
        </Button>
      ) : null}
    </Card>
  )
}

export function EmptyState({ title, description, icon: Icon = Inbox, action }) {
  return (
    <Card className="p-8 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-brand/10 text-brand">
        <Icon aria-hidden="true" className="size-7" />
      </span>
      <p className="mt-4 text-lg font-bold text-ink">{title}</p>
      {description ? <p className="mx-auto mt-1 max-w-md text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </Card>
  )
}

/* -------------------------------------------------------------------------- */
/* Interaction                                                                */
/* -------------------------------------------------------------------------- */

export function SearchBar({ value, onChange, placeholder = 'Cari…' }) {
  return (
    <div className="relative w-full sm:max-w-sm">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cx(fieldClass, 'pl-11')}
      />
    </div>
  )
}

export function SegmentedTabs({ tabs, value, onChange, label = 'Pilih bagian' }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-xl border border-control bg-canvas p-1">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-pressed={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={cx(
            'min-h-11 flex-1 rounded-lg px-3 text-sm font-semibold transition-colors active:bg-surface',
            value === tab.value
              ? 'bg-surface text-brand shadow-card'
              : 'text-muted hover:bg-surface/60 hover:text-ink',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer }) {
  const titleId = useId()
  const dialogRef = useRef(null)
  const restoreRef = useRef(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return undefined

    restoreRef.current = document.activeElement
    const dialog = dialogRef.current
    const getFocusable = () =>
      Array.from(
        dialog?.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      )
    ;(getFocusable()[0] ?? dialog)?.focus()

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return

      const focusable = getFocusable()
      if (focusable.length === 0) {
        event.preventDefault()
        dialog?.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      restoreRef.current?.focus?.()
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className="absolute inset-0 bg-ink/50"
        onClick={() => onCloseRef.current()}
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-line bg-surface p-5 shadow-xl sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold text-ink">{title}</h2>
          <IconButton label="Tutup" icon={X} onClick={() => onCloseRef.current()} />
        </div>
        {children}
        {footer ? <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Timeline                                                                   */
/* -------------------------------------------------------------------------- */

export function Timeline({ items }) {
  return (
    <ol className="space-y-0">
      {items.map((item, index) => {
        const isLast = index === items.length - 1
        const Icon = item.done ? Check : Circle
        return (
          <li key={`${item.status}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
            {!isLast ? (
              <span aria-hidden="true" className="absolute left-[15px] top-8 h-full w-0.5 bg-line" />
            ) : null}
            <span
              className={cx(
                'relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2',
                item.done
                  ? 'border-success bg-success text-white'
                  : item.active
                    ? 'border-brand bg-brand text-white'
                    : 'border-line bg-surface text-muted',
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className={cx('font-semibold', item.done || item.active ? 'text-ink' : 'text-muted')}>
                {item.label}
              </p>
              {item.time ? <p className="text-sm text-muted">{formatDateTime(item.time)}</p> : null}
              {item.note ? <p className="mt-0.5 text-sm text-muted">{item.note}</p> : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function KeyValue({ label, value, strong = false }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={cx('text-right text-sm', strong ? 'font-bold text-ink' : 'text-ink')}>
        {value}
      </dd>
    </div>
  )
}

export function StatusSteps({ current }) {
  const order = ['received', 'washing', 'drying', 'ironing', 'completed']
  const currentIndex = order.indexOf(current)
  return (
    <ol className="grid grid-cols-5 gap-1 sm:gap-2" aria-label="Progres pengerjaan">
      {order.map((status, index) => {
        const done = index < currentIndex
        const active = index === currentIndex
        return (
          <li key={status} className="flex min-w-0 flex-col items-center gap-1 text-center">
            <span
              aria-current={active ? 'step' : undefined}
              className={cx(
                'grid size-8 place-items-center rounded-full text-xs font-bold',
                done && 'bg-success text-white',
                active && 'bg-brand text-white ring-4 ring-brand/15',
                !done && !active && 'bg-canvas text-muted',
              )}
            >
              {done ? <Check aria-hidden="true" className="size-4" /> : index + 1}
            </span>
            <span
              className={cx(
                'text-[11px] font-semibold leading-tight sm:text-xs',
                active ? 'text-brand' : 'text-muted',
              )}
            >
              {ORDER_STATUS_LABELS[status]}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
