import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { ChartEmpty } from '@/components/dashboard-parts'
import { shouldShowModelsInTooltip } from '@/lib/forecast-chart'
import {
  formatForecastDate,
  formatForecastNumber,
  formatForecastShortDate,
} from '@/lib/forecast-format'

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
      <p className="text-xs font-bold text-ink">
        {formatForecastDate(row.date)}
      </p>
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
              {formatForecastNumber(item.value)} pesanan
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ForecastComparisonChart({ data, rangeLabel }) {
  const hasActual = data.some((row) => row.actual != null)
  const hasValues = data.some(
    (row) =>
      row.actual != null || row.ridge != null || row.weightedRidge != null,
  )

  if (!hasValues) {
    return (
      <ChartEmpty message="Belum ada data untuk membandingkan model prediksi." />
    )
  }

  return (
    <>
      <div
        className="h-72 min-w-0 sm:h-[320px]"
        role="img"
        aria-label={`Perbandingan model prediksi Ridge Baseline dan Weighted Ridge, ${rangeLabel}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 12, right: 8, left: 0, bottom: 0 }}
          >
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatForecastShortDate}
              tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              minTickGap={14}
            />
            <YAxis
              tickFormatter={(value) => String(Math.round(Number(value)))}
              tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={36}
              allowDecimals={false}
            />
            <Tooltip
              content={<ForecastTooltip />}
              cursor={{ stroke: '#cbd5e1', strokeWidth: 1 }}
              wrapperStyle={{ outline: 'none' }}
            />
            {hasActual ? (
              <Line
                type="monotone"
                dataKey="actual"
                name="Aktual"
                stroke="var(--color-forecast-actual)"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{
                  r: 2.5,
                  fill: 'var(--color-forecast-actual)',
                  strokeWidth: 0,
                }}
                activeDot={{
                  r: 4,
                  fill: 'var(--color-forecast-actual)',
                  stroke: 'var(--color-surface)',
                  strokeWidth: 2,
                }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ) : null}
            <Line
              type="monotone"
              dataKey="ridge"
              name="Ridge Baseline"
              stroke="var(--color-forecast-ridge)"
              strokeWidth={2.5}
              dot={createModelDot('ridge', 'var(--color-forecast-ridge)')}
              activeDot={createModelDot('ridge', 'var(--color-forecast-ridge)', {
                active: true,
              })}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="weightedRidge"
              name="Weighted Ridge"
              stroke="var(--color-forecast-weighted)"
              strokeWidth={2.5}
              dot={createModelDot(
                'weightedRidge',
                'var(--color-forecast-weighted)',
              )}
              activeDot={createModelDot(
                'weightedRidge',
                'var(--color-forecast-weighted)',
                { active: true },
              )}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only" aria-label="Rincian prediksi per tanggal">
        {data.map((row) => {
          const entries = []
          if (row.actual != null) {
            entries.push(`aktual ${formatForecastNumber(row.actual)} pesanan`)
          }
          if (shouldShowModelsInTooltip(row)) {
            entries.push(
              `Ridge Baseline ${formatForecastNumber(row.ridge)} pesanan`,
              `Weighted Ridge ${formatForecastNumber(row.weightedRidge)} pesanan`,
            )
          }
          if (entries.length === 0) return null
          return (
            <li key={row.date}>
              {formatForecastDate(row.date)}: {entries.join(', ')}
            </li>
          )
        })}
      </ul>
    </>
  )
}
