import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react'

const NOTICE_VARIANTS = {
  info: {
    box: 'border-brand/20 bg-brand-container text-brand-on-container',
    icon: Info,
  },
  success: {
    box: 'border-success/20 bg-success-container text-success-on-container',
    icon: CheckCircle2,
  },
  warning: {
    box: 'border-warning/20 bg-warning-container text-warning-on-container',
    icon: TriangleAlert,
  },
  danger: {
    box: 'border-danger/20 bg-danger-container text-danger-on-container',
    icon: AlertCircle,
  },
}

export function AuthNotice({ variant = 'info', title, children, className }) {
  const config = NOTICE_VARIANTS[variant] ?? NOTICE_VARIANTS.info
  const Icon = config.icon
  const role = variant === 'danger' ? 'alert' : variant === 'success' ? 'status' : undefined

  return (
    <div
      role={role}
      className={`flex items-start gap-3 rounded-[10px] border p-3.5 text-sm leading-6 ${config.box}${className ? ` ${className}` : ''}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={title ? 'mt-0.5' : undefined}>{children}</div>
      </div>
    </div>
  )
}
