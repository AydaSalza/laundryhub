const numberFormatter = new Intl.NumberFormat('id-ID')

const longDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
})

const mediumDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function formatForecastNumber(value) {
  return numberFormatter.format(Number(value) || 0)
}

export function parseForecastCalendarDate(value) {
  if (!value) return null
  const date = new Date(`${value}T00:00:00+07:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatForecastDate(value) {
  if (!value) return '-'
  const date = parseForecastCalendarDate(value)
  return date ? longDateFormatter.format(date) : value
}

export function formatForecastShortDate(value) {
  if (!value) return '-'
  const date = parseForecastCalendarDate(value)
  return date ? shortDateFormatter.format(date) : value
}

export function formatForecastMediumDate(value) {
  if (!value) return '-'
  const date = parseForecastCalendarDate(value)
  return date ? mediumDateFormatter.format(date) : value
}
