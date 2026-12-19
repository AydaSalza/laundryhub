import {
  Line,
  LineChart,
  ResponsiveContainer,
  Text,
  Tooltip,
  XAxis,
} from 'recharts'

import {
  formatForecastMediumDate,
  formatForecastNumber,
  formatForecastShortDate,
} from '@/lib/forecast-format'

const ACTUAL_COLOR = 'var(--color-forecast-actual)'
const TARGET_COLOR = 'var(--color-forecast-ridge)'

function SparklineTick({ x, y, payload, forecastDate, verticalAnchor, textAnchor }) {
  if (x == null || y == null || !payload) return null

  const isTarget = payload.value === forecastDate

  return (
    <Text
      x={x}
      y={y}
      textAnchor={textAnchor}
      verticalAnchor={verticalAnchor}
      fontSize={11}
      fontWeight={isTarget ? 700 : 500}
      fill={isTarget ? TARGET_COLOR : ACTUAL_COLOR}
    >
      {formatForecastShortDate(payload.value)}
    </Text>
  )
}

function ActualDot({ cx, cy, payload }) {
  if (cx == null || cy == null || payload?.actualCount == null) return null
  return <circle cx={cx} cy={cy} r={2.5} fill={ACTUAL_COLOR} />
}

function ActualActiveDot({ cx, cy, payload }) {
  if (cx == null || cy == null || payload?.actualCount == null) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4}
      fill={ACTUAL_COLOR}
      stroke="var(--color-surface)"
      strokeWidth={2}
    />
  )
}

function ForecastDot({ cx, cy, payload }) {
  if (cx == null || cy == null || !payload?.isForecast) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4.5}
      fill={TARGET_COLOR}
      stroke="var(--color-surface)"
      strokeWidth={2}
    />
  )
}

function ForecastActiveDot({ cx, cy, payload }) {
  if (cx == null || cy == null || !payload?.isForecast) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={5.5}
      fill={TARGET_COLOR}
      stroke="var(--color-surface)"
      strokeWidth={2}
    />
  )
}

function SparklineTooltip({ active, payload }) {
  if (!active || !payload?.length) return null

  const row = payload[0]?.payload
  if (!row) return null

  return (
    <div
      className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs"
      style={{ boxShadow: 'var(--shadow-overlay)' }}
    >
      <p className="font-bold text-ink">{formatForecastMediumDate(row.date)}</p>
      <p className="mt-0.5 tabular-nums text-muted">
        <span className="font-bold text-ink">
          {formatForecastNumber(row.count)}
        </span>{' '}
        pesanan
      </p>
      {row.isForecast ? (
        <p className="mt-0.5 text-[11px] font-semibold text-brand">
          Prediksi · simulasi
        </p>
      ) : null}
    </div>
  )
}

/**
 * Sparkline ringkas untuk kartu prediksi dashboard karyawan. Hanya sumbu X
 * yang ditampilkan; titik target prediksi dibedakan dengan warna biru dan
 * ukuran lebih besar.
 */
export function ForecastSparkline({ data }) {
  if (!Array.isArray(data) || data.length === 0) return null

  const forecastDate = data.find((row) => row.isForecast)?.date
  let lastHistoryIndex = -1
  data.forEach((row, index) => {
    if (!row.isForecast) lastHistoryIndex = index
  })

  const chartData = data.map((row, index) => ({
    ...row,
    actualCount: row.isForecast ? null : row.count,
    forecastCount: row.isForecast || index === lastHistoryIndex ? row.count : null,
  }))

  const hasHistory = lastHistoryIndex >= 0
  const summary = hasHistory
    ? `Tren pesanan ${formatForecastShortDate(data[0].date)} sampai ${formatForecastShortDate(forecastDate)}, dengan prediksi ${formatForecastNumber(data[data.length - 1].count)} pesanan pada ${formatForecastMediumDate(forecastDate)}`
    : `Prediksi ${formatForecastNumber(data[data.length - 1].count)} pesanan pada ${formatForecastMediumDate(forecastDate)}`

  return (
    <div className="min-w-0">
      <div className="h-[76px] w-full min-w-0" role="img" aria-label={summary}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 10, right: 28, left: 28, bottom: 0 }}
          >
            <XAxis
              dataKey="date"
              tickFormatter={formatForecastShortDate}
              tick={<SparklineTick forecastDate={forecastDate} />}
              tickLine={false}
              axisLine={false}
              interval={0}
              height={24}
              tickMargin={6}
            />
            <Tooltip
              content={<SparklineTooltip />}
              cursor={{ stroke: '#cbd5e1', strokeWidth: 1 }}
              wrapperStyle={{ outline: 'none' }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="actualCount"
              stroke={ACTUAL_COLOR}
              strokeWidth={2}
              dot={<ActualDot />}
              activeDot={<ActualActiveDot />}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="forecastCount"
              stroke={TARGET_COLOR}
              strokeWidth={2}
              dot={<ForecastDot />}
              activeDot={<ForecastActiveDot />}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only" aria-label="Rincian tren prediksi pesanan">
        {data.map((row) => (
          <li key={row.date}>
            {formatForecastMediumDate(row.date)}:{' '}
            {formatForecastNumber(row.count)} pesanan
            {row.isForecast ? ' (prediksi simulasi)' : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}
