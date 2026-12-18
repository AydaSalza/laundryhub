import { useState } from 'react'

import { Eye, EyeOff } from 'lucide-react'

import { Field, Input } from '@/components/ui'

export function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  autoComplete,
  hint,
  placeholder,
  labelAction,
}) {
  const [show, setShow] = useState(false)
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ') || undefined

  return (
    <Field
      label={label}
      htmlFor={id}
      required
      error={error}
      hint={hint}
      labelAction={labelAction}
    >
      <div className="relative">
        <Input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="pr-12"
          error={error}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink active:bg-line"
          aria-label={show ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`}
          aria-pressed={show}
          onClick={() => setShow((visible) => !visible)}
        >
          {show ? (
            <EyeOff aria-hidden="true" className="size-5" />
          ) : (
            <Eye aria-hidden="true" className="size-5" />
          )}
        </button>
      </div>
    </Field>
  )
}
