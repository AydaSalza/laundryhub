import { Suspense, lazy, useEffect, useRef, useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'

import { Card } from '@/components/ui'
import {
  buildForecastChartData,
  buildForecastSparklineData,
} from '@/lib/forecast-chart'
import {
  formatForecastDate,
  formatForecastMediumDate,
  formatForecastNumber,
  formatForecastShortDate,
} from '@/lib/forecast-format'

// Recharts cukup besar, jadi modul grafik baru diunduh saat kartu mendekati
// viewport. Placeholder memakai tinggi yang sama dengan grafik akhir.
const ForecastComparisonChart = lazy(() =>
  import('@/components/forecast-comparison-chart').then((mod) => ({
    default: mod.ForecastComparisonChart,
  })),
)

const ForecastSparkline = lazy(() =>
  import('@/components/forecast-sparkline').then((mod) => ({
    default: mod.ForecastSparkline,
  })),
)

async function fetchForecast() {
  const response = await fetch('/api/forecast', {
    cache: 'no-store',
  })

  const result = await response.json().catch(() => null)

  if (!response.ok || !result || result.status !== 'success') {
    throw new Error(
      result?.message || 'Gagal mengambil data prediksi pesanan.',
    )
  }

  return result
}

// Kerangka memakai teks asli untuk bagian yang tidak bergantung data (judul,
// label, catatan), jadi teks terbesar di kartu tetap muncul lebih dulu. Bagian
// yang menunggu data memakai blok abu-abu setinggi nilai akhirnya.
function ForecastCardLoading({ compact = false }) {
  if (compact) {
    return (
      <Card className="p-5 py-4" aria-busy="true">
        <p role="status" className="sr-only">
          Memuat prediksi pesanan...
        </p>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 shrink-0">
            <p className="text-xs font-semibold text-muted">
              Perkiraan pesanan besok
            </p>
            <span className="mt-2 block h-8 w-32 rounded bg-surface-subtle" />
            <span className="mt-2 block h-4 w-48 max-w-full rounded bg-surface-subtle" />
          </div>
          <span
            aria-hidden="true"
            className="block h-[76px] w-full min-w-0 flex-1 rounded-lg bg-surface-subtle/60 md:max-w-md"
          />
          <span
            aria-hidden="true"
            className="block size-10 shrink-0 rounded-lg bg-surface-subtle"
          />
        </div>
      </Card>
    )
  }

  return (
    <section
      aria-label="Prediksi pesanan laundry"
      aria-busy="true"
      className="min-w-0"
    >
      <p role="status" className="sr-only">
        Memuat prediksi pesanan...
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Prediksi Pesanan Laundry
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Perbandingan prediksi pesanan laundry berdasarkan data historis.
          </p>
        </div>
        <span className="block size-10 shrink-0 rounded-lg bg-surface-subtle" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="flex min-w-0 flex-col p-5 sm:p-6 lg:col-span-8">
          <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
            <div className="min-w-0">
              <span className="block h-6 w-48 rounded bg-surface-subtle" />
              <div className="mt-2.5 flex gap-5">
                <span className="h-3 w-24 rounded bg-surface-subtle" />
                <span className="h-3 w-28 rounded bg-surface-subtle" />
              </div>
            </div>
            <span className="block h-5 w-24 shrink-0 rounded bg-surface-subtle" />
          </div>
          <span className="mt-4 block h-72 rounded-lg bg-surface-subtle/60 sm:h-[320px]" />
        </Card>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
          {[
            ['Ridge Baseline', 'Model utama', 'bg-forecast-ridge'],
            ['Weighted Ridge', 'Model pembanding', 'bg-forecast-weighted'],
          ].map(([name, role, dotClass]) => (
            <Card
              key={name}
              className="flex flex-1 flex-col justify-between p-5"
            >
              <div className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className={`mt-1.5 size-2.5 shrink-0 rounded-full ${dotClass}`}
                />
                <div>
                  <p className="text-sm font-bold text-ink">{name}</p>
                  <p className="mt-0.5 text-xs text-muted">{role}</p>
                </div>
              </div>
              <div className="mt-5">
                <span className="block h-10 w-24 rounded bg-surface-subtle" />
                <span className="mt-2 block h-3 w-36 rounded bg-surface-subtle" />
              </div>
            </Card>
          ))}
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted">
        Catatan: Hasil prediksi ini masih berupa simulasi menggunakan data
        sintetis dan belum menggambarkan kondisi operasional UMKM sebenarnya.
      </p>
    </section>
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
      <Card className="p-5 py-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted">
              Perkiraan pesanan besok
            </p>
            <p className="mt-1 text-sm font-semibold text-warning-on-container">
              Prediksi belum bisa dimuat
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">
              Layanan prediksi mungkin sedang tidak aktif. Coba lagi beberapa
              saat lagi.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onRetry()}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-control px-3 text-xs font-semibold text-ink transition hover:bg-canvas hover:text-brand motion-reduce:transition-none"
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            Coba lagi
          </button>
        </div>
      </Card>
    )
  }

  return (
    <section aria-label="Prediksi pesanan laundry" className="min-w-0">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
          Prediksi Pesanan Laundry
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Perbandingan prediksi pesanan laundry berdasarkan data historis.
        </p>
      </div>

      <Card className="mt-5 border-warning/30 bg-warning-container p-4 sm:p-5">
        <p className="text-sm font-semibold text-warning-on-container">
          Prediksi belum bisa dimuat
        </p>
        <p className="mt-1 text-sm leading-6 text-warning-on-container">
          Layanan prediksi mungkin sedang tidak aktif. Kartu ini akan terisi
          kembali setelah layanan berjalan.
        </p>
        {retryButton}
      </Card>
    </section>
  )
}

function LazyForecastComparisonChart({ data, rangeLabel }) {
  const containerRef = useRef(null)
  const [shouldLoad, setShouldLoad] = useState(false)

  useEffect(() => {
    const node = containerRef.current
    if (!node || shouldLoad) return undefined

    if (typeof IntersectionObserver === 'undefined') {
      const frame = requestAnimationFrame(() => setShouldLoad(true))
      return () => cancelAnimationFrame(frame)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShouldLoad(true)
      },
      { rootMargin: '300px 0px' },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [shouldLoad])

  const fallback = (
    <span
      aria-hidden="true"
      className="block h-72 rounded-lg bg-surface-subtle/60 sm:h-[320px]"
    />
  )

  return (
    <div ref={containerRef} className="min-w-0">
      {shouldLoad ? (
        <Suspense fallback={fallback}>
          <ForecastComparisonChart data={data} rangeLabel={rangeLabel} />
        </Suspense>
      ) : (
        fallback
      )}
    </div>
  )
}

export function ForecastCard({ compact = false, history = [] }) {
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
  const sparklineData = buildForecastSparklineData({ forecast: data })

  if (compact) {
    return (
      <Card className="p-5 py-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 shrink-0">
            <p className="text-xs font-semibold text-muted">
              Perkiraan pesanan besok
            </p>
            <p className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold tracking-tight text-ink tabular-nums sm:text-3xl">
                {formatForecastNumber(ridgePrediction)}
              </span>
              <span className="text-sm font-semibold text-muted">pesanan</span>
            </p>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              {formatForecastMediumDate(data.forecast_date)}
            </p>
          </div>

          <div
            className="min-w-0 flex-1 md:max-w-md"
            title={data.model_utama ? `Model ${data.model_utama}` : undefined}
          >
            <Suspense
              fallback={
                <span
                  aria-hidden="true"
                  className="block h-[76px] rounded bg-surface-subtle/60"
                />
              }
            >
              <ForecastSparkline data={sparklineData} />
            </Suspense>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Perbarui prediksi"
            title="Perbarui prediksi"
            className="grid size-10 shrink-0 self-end place-items-center rounded-lg border border-control text-muted transition hover:bg-canvas hover:text-brand disabled:opacity-50 motion-reduce:transition-none md:self-auto"
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${isFetching ? 'animate-spin motion-reduce:animate-none' : ''}`}
            />
          </button>
        </div>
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
      ? `${formatForecastShortDate(firstDate)} – ${formatForecastShortDate(lastDate)}${targetYear ? ` ${targetYear}` : ''}`
      : 'Periode prediksi'

  return (
    <section aria-label="Prediksi pesanan laundry" className="min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Prediksi Pesanan Laundry
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Perbandingan prediksi pesanan untuk{' '}
            {formatForecastDate(data.forecast_date)} berdasarkan data hingga{' '}
            {formatForecastDate(data.data_through_date)}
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
            aria-hidden="true"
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
            <LazyForecastComparisonChart
              data={chartData}
              rangeLabel={rangeLabel}
            />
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
                  {formatForecastNumber(ridgePrediction)}
                </span>
                <span className="text-sm font-semibold text-muted">pesanan</span>
              </p>
              <p className="mt-1.5 text-xs text-muted">
                Target prediksi{' '}
                <span className="font-bold text-ink">
                  {formatForecastDate(data.forecast_date)}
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
                  {formatForecastNumber(weightedPrediction)}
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
                      {delta > 0
                        ? `+${formatForecastNumber(delta)}`
                        : formatForecastNumber(delta)}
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
