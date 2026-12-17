import { useQuery } from '@tanstack/react-query'
import { RefreshCw, TrendingUp } from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { Badge, Card } from '@/components/ui'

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

function formatNumber(value) {
  return numberFormatter.format(Number(value) || 0)
}

function parseCalendarDate(value) {
  if (!value) return null
  const date = new Date(`${value}T00:00:00+07:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatDate(value) {
  if (!value) return '-'
  const date = parseCalendarDate(value)
  return date ? longDateFormatter.format(date) : value
}

function formatShortDate(value) {
  if (!value) return '-'
  const date = parseCalendarDate(value)
  return date ? shortDateFormatter.format(date) : value
}

async function fetchForecast() {
  const response = await fetch('/api/forecast', {
    cache: 'no-store',
  })

  const result = await response.json()

  if (!response.ok || result.status !== 'success') {
    throw new Error(
      result.message || 'Gagal mengambil data prediksi pesanan.',
    )
  }

  return result
}

function ModelDot({ cx, cy, r = 3, color, strokeWidth = 0 }) {
  if (cx == null || cy == null) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill={color}
      stroke={strokeWidth > 0 ? 'var(--color-surface)' : 'none'}
      strokeWidth={strokeWidth}
    />
  )
}

function createModelDot(dataKey, color, { active = false } = {}) {
  return function renderDot(props) {
    const { cx, cy, payload } = props
    if (
      !payload ||
      payload.isAnchor ||
      payload[dataKey] == null ||
      cx == null ||
      cy == null
    ) {
      return null
    }

    return (
      <ModelDot
        cx={cx}
        cy={cy}
        r={active ? 5 : 3}
        color={color}
        strokeWidth={active ? 2 : 0}
      />
    )
  }
}

function ForecastTooltip({ active, payload }) {
  if (!active || !payload?.length) return null

  const row = payload[0]?.payload
  if (!row) return null

  const items = []

  if (row.actual != null) {
    items.push({
      key: 'actual',
      label: 'Aktual',
      value: row.actual,
      dotClass: 'bg-forecast-actual',
    })
  }

  if (shouldShowModelsInTooltip(row)) {
    items.push(
      {
        key: 'ridge',
        label: 'Ridge Baseline',
        value: row.ridge,
        dotClass: 'bg-forecast-ridge',
      },
      {
        key: 'weighted',
        label: 'Weighted Ridge',
        value: row.weightedRidge,
        dotClass: 'bg-forecast-weighted',
      },
    )
  }

  if (items.length === 0) return null

  return (
    <div
      className="min-w-44 rounded-lg border border-line bg-surface p-3"
      style={{ boxShadow: 'var(--shadow-overlay)' }}
    >
      <p className="text-xs font-bold text-ink">{formatDate(row.date)}</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li
            key={item.key}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-2 font-semibold text-muted">
              <span
                aria-hidden="true"
                className={`size-2 shrink-0 rounded-full ${item.dotClass}`}
              />
              {item.label}
            </span>
            <span className="font-bold tabular-nums text-ink">
              {formatNumber(item.value)} pesanan
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

<<<<<<< HEAD
function ForecastComparisonChart({ data, rangeLabel }) {
  const hasActual = data.some((row) => row.actual != null)
  const hasValues = data.some(
    (row) =>
      row.actual != null || row.ridge != null || row.weightedRidge != null,
  )

          Memuat prediksi pesanan...
        </p>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp aria-hidden="true" className="size-5 text-brand" />
              <h2 className="font-bold text-ink">Prediksi Pesanan</h2>
            </div>
            <p className="mt-1 text-sm text-muted">Perkiraan pesanan berikutnya</p>
          </div>
          <Badge tone="warning" size="compact">
            Simulasi
          </Badge>
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <span className="block h-9 w-16 rounded bg-surface-subtle" />
            <p className="mt-1 text-sm text-muted">Pesanan diperkirakan</p>
          </div>
          <span className="block size-10 rounded-lg bg-surface-subtle" />
        </div>
        <p className="mt-3 text-xs text-muted">
          Data yang digunakan masih berupa data simulasi.
        </p>
      </Card>
>>>>>>> f0b5a9deb45c45e6dc06dfccb71b63ce8d1c4071
    )
  }

  return (
    <Card className="p-4 sm:p-6" aria-busy="true">
      <p role="status" className="sr-only">
        Memuat prediksi pesanan...
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp aria-hidden="true" className="size-5 text-brand" />
            <h2 className="text-lg font-bold text-ink">
              Prediksi Pesanan Laundry
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted">
            Perkiraan jumlah pesanan untuk hari berikutnya berdasarkan data
            historis.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="warning">Simulasi data sintetis</Badge>
          <span className="block size-10 shrink-0 rounded-lg bg-surface-subtle" />
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {[
          ['Prediksi utama (Ridge Baseline)', 'Model utama yang digunakan'],
          ['Prediksi alternatif (Weighted Ridge)', 'Model pembanding'],
        ].map(([label, description]) => (
          <div key={label} className="rounded-xl border border-line bg-canvas p-4">
            <p className="text-sm text-muted">{label}</p>
            <span className="mt-2 block h-9 w-24 rounded bg-surface-subtle" />
            <p className="mt-1 text-xs text-muted">{description}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
        {[
          ['Tanggal prediksi', 'Data historis terbaru'],
          ['Data yang dianalisis', 'Riwayat pesanan'],
        ].map(([label, description]) => (
          <div key={label} className="flex items-start gap-3">
            <span className="mt-0.5 size-5 shrink-0 rounded bg-surface-subtle" />
            <div>
              <p className="text-xs font-medium text-muted">{label}</p>
              <span className="mt-1 block h-5 w-36 rounded bg-surface-subtle" />
              <p className="mt-1 text-xs text-muted">{description}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-xl border border-line p-4">
        <h3 className="text-sm font-bold text-ink">Sumber data pesanan</h3>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {['Historis', 'Sintetis', 'Website'].map((label) => (
            <div key={label}>
              <p className="text-xs text-muted">{label}</p>
              <span className="mt-1 block h-5 w-10 rounded bg-surface-subtle" />
            </div>
          ))}
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted">
        Catatan: Hasil prediksi ini masih berupa simulasi menggunakan data
        sintetis dan belum menggambarkan kondisi operasional UMKM sebenarnya.
      </p>
    </Card>
  )
}

// Layanan prediksi berjalan terpisah. Saat layanan itu mati, kartu tetap tampil
// dengan penjelasan yang bisa ditindaklanjuti, bukan pesan galat halaman.
function ForecastCardUnavailable({ compact = false, onRetry }) {
  const retryButton = (
    <button
      type="button"
      onClick={() => onRetry()}
      className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-warning/40 px-3 text-xs font-semibold text-warning-on-container transition hover:bg-warning/10"
    >
      <RefreshCw aria-hidden="true" className="size-3.5" />
      Coba lagi
    </button>
  )

  if (compact) {
    return (
      <Card className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp aria-hidden="true" className="size-5 text-brand" />
              <h2 className="font-bold text-ink">Prediksi Pesanan</h2>
            </div>
            <p className="mt-1 text-sm text-muted">Perkiraan pesanan berikutnya</p>
          </div>
          <Badge tone="warning" size="compact">
            Simulasi
          </Badge>
        </div>

        <div className="mt-4 rounded-xl border border-warning/30 bg-warning-container p-3">
          <p className="text-sm font-semibold text-warning-on-container">
            Prediksi belum bisa dimuat
          </p>
          <p className="mt-1 text-xs leading-5 text-warning-on-container">
            Layanan prediksi mungkin sedang tidak aktif. Coba lagi beberapa saat
            lagi.
          </p>
          {retryButton}
        </div>
      </Card>
    )
  }

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp aria-hidden="true" className="size-5 text-brand" />
            <h2 className="text-lg font-bold text-ink">
              Prediksi Pesanan Laundry
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted">
            Perkiraan jumlah pesanan untuk hari berikutnya berdasarkan data
            historis.
          </p>
        </div>
        <Badge tone="warning">Simulasi data sintetis</Badge>
      </div>

      <div className="mt-5 rounded-xl border border-warning/30 bg-warning-container p-4">
        <p className="text-sm font-semibold text-warning-on-container">
          Prediksi belum bisa dimuat
        </p>
        <p className="mt-1 text-sm leading-6 text-warning-on-container">
          Layanan prediksi mungkin sedang tidak aktif. Kartu ini akan terisi
          kembali setelah layanan berjalan.
        </p>
        {retryButton}
      </div>
    </Card>
  )
}

export function ForecastCard({ compact = false }) {
  const {
    data,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['order-forecast'],
    queryFn: fetchForecast,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  })

  if (isLoading) {
    return <ForecastCardLoading compact={compact} />
  }

  if (isError) {
    return <ForecastCardUnavailable compact={compact} onRetry={refetch} />
  }

  const prediction = data.prediction ?? {}
  const ridgePrediction = prediction.ridge ?? 0
  const weightedPrediction = prediction.weighted_ridge ?? 0
  const delta = Number(weightedPrediction) - Number(ridgePrediction)

  if (compact) {
    return (
      <Card className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="size-5 text-brand" />
              <h2 className="font-bold text-ink">Prediksi Pesanan</h2>
            </div>
            {/* Tetap satu baris: blok teks terbesar di layar pertama sebaiknya teks
                judul halaman yang sudah ada di HTML, bukan nilai yang menunggu data. */}
            <p className="mt-1 truncate text-sm text-muted">
              Perkiraan untuk {formatDate(data.forecast_date)}
            </p>
          </div>

          <Badge tone="warning" size="compact">
            Simulasi
          </Badge>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-3xl font-bold text-ink tabular-nums">
              {formatNumber(ridgePrediction)}
            </p>
            <p className="text-sm text-muted">Pesanan diperkirakan</p>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Perbarui prediksi"
            className="grid size-10 place-items-center rounded-lg border border-control text-muted transition hover:bg-canvas hover:text-brand disabled:opacity-50"
          >
            <RefreshCw
              className={`size-4 ${isFetching ? 'animate-spin' : ''}`}
            />
          </button>
        </div>

        {/* Satu baris supaya kalimat ini tidak berubah tinggi saat data tiba dan
            tidak menjadi blok teks terbesar di layar pertama. */}
        <p className="mt-3 truncate text-xs text-muted">
          Model {data.model_utama}, data simulasi.
        </p>
      </Card>
    )
  }

  const chartData = buildForecastChartData({ forecast: data, history })
  const hasActual = chartData.some((row) => row.actual != null)
  const firstDate = chartData[0]?.date
  const lastDate = chartData[chartData.length - 1]?.date
  const targetYear = data.forecast_date
    ? String(data.forecast_date).slice(0, 4)
    : ''
  const rangeLabel =
    firstDate && lastDate
      ? `${formatShortDate(firstDate)} – ${formatShortDate(lastDate)}${targetYear ? ` ${targetYear}` : ''}`
      : 'Periode prediksi'

  return (
    <section aria-label="Prediksi pesanan laundry" className="min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Prediksi Pesanan Laundry
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Perbandingan prediksi pesanan untuk {formatDate(data.forecast_date)}{' '}
            berdasarkan data hingga {formatDate(data.data_through_date)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label="Perbarui prediksi"
          title="Perbarui prediksi"
          className="grid size-10 shrink-0 place-items-center self-start rounded-lg border border-control text-muted transition hover:bg-canvas hover:text-brand disabled:opacity-50"
        >
          <RefreshCw
            className={`size-4 ${isFetching ? 'animate-spin motion-reduce:animate-none' : ''}`}
          />
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="flex min-w-0 flex-col p-5 sm:p-6 lg:col-span-8">
          <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-ink sm:text-lg">
                Perbandingan Model Prediksi
              </h3>
              <div
                className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5"
                aria-label="Legenda grafik"
              >
                {hasActual ? (
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted">
                    <span
                      aria-hidden="true"
                      className="inline-block w-[22px] border-t-2 border-dashed border-forecast-actual"
                    />
                    Aktual
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted">
                  <span
                    aria-hidden="true"
                    className="inline-block h-[3px] w-[22px] rounded-full bg-forecast-ridge"
                  />
                  Ridge Baseline
                </span>
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted">
                  <span
                    aria-hidden="true"
                    className="inline-block h-[3px] w-[22px] rounded-full bg-forecast-weighted"
                  />
                  Weighted Ridge
                </span>
              </div>
            </div>
            <span className="shrink-0 pt-0.5 text-xs text-muted sm:text-sm">
              {rangeLabel}
            </span>
          </div>

          <div className="mt-2 min-w-0 flex-1">
            <ForecastComparisonChart data={chartData} rangeLabel={rangeLabel} />
          </div>
        </Card>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
          <Card className="flex flex-1 flex-col justify-between p-5">
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-1.5 size-2.5 shrink-0 rounded-full bg-forecast-ridge"
              />
              <div>
                <p className="text-sm font-bold text-ink">Ridge Baseline</p>
                <p className="mt-0.5 text-xs text-muted">Model utama</p>
              </div>
            </div>

            <div className="mt-5">
              <p className="flex items-baseline gap-1.5">
                <span className="text-4xl font-extrabold tracking-tight text-ink tabular-nums">
                  {formatNumber(ridgePrediction)}
                </span>
                <span className="text-sm font-semibold text-muted">pesanan</span>
              </p>
              <p className="mt-1.5 text-xs text-muted">
                Target prediksi{' '}
                <span className="font-bold text-ink">
                  {formatDate(data.forecast_date)}
                </span>
              </p>
            </div>
          </Card>

          <Card className="flex flex-1 flex-col justify-between p-5">
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-1.5 size-2.5 shrink-0 rounded-full bg-forecast-weighted"
              />
              <div>
                <p className="text-sm font-bold text-ink">Weighted Ridge</p>
                <p className="mt-0.5 text-xs text-muted">Model pembanding</p>
              </div>
            </div>

            <div className="mt-5">
              <p className="flex items-baseline gap-1.5">
                <span className="text-4xl font-extrabold tracking-tight text-ink tabular-nums">
                  {formatNumber(weightedPrediction)}
                </span>
                <span className="text-sm font-semibold text-muted">pesanan</span>
              </p>
              <p className="mt-1.5 text-xs text-muted">
                {delta === 0 ? (
                  'Sama dengan model utama'
                ) : (
                  <>
                    <strong
                      className={
                        delta > 0
                          ? 'font-extrabold text-forecast-weighted'
                          : 'font-extrabold text-ink'
                      }
                    >
                      {delta > 0 ? `+${formatNumber(delta)}` : formatNumber(delta)}
                    </strong>{' '}
                    dari model utama
                  </>
                )}
              </p>
            </div>
          </Card>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted">
        Catatan: Hasil prediksi ini masih berupa simulasi menggunakan data
        sintetis dan belum menggambarkan kondisi operasional UMKM sebenarnya.
      </p>
    </section>
  )
}
