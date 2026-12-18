export function AuthDivider() {
  return (
    <div role="separator" aria-label="atau" className="flex items-center gap-3">
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
      <span className="text-xs font-medium text-muted">atau</span>
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
    </div>
  )
}
