import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { Card } from '@/components/ui'
import { ChartEmpty, SectionHeading } from '@/components/dashboard-parts'

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
})

// Nilai dari server berupa tanggal kalender (YYYY-MM-DD) dalam zona Jakarta.
// Tanpa offset eksplisit, `new Date('...T00:00:00')` bisa bergeser satu hari
// pada perangkat yang zona waktunya berbeda.
const shortDate = (value) => {
  if (!value) return '-'
  const date = new Date(`${value}T00:00:00+07:00`)
  return Number.isNaN(date.getTime()) ? '-' : shortDateFormatter.format(date)
}

export function TrendChart({ title, detail, data, dataKey, color, formatter, emptyMessage, chartType = 'bar' }) {
  const hasValues = data.some((item) => Number(item[dataKey]) > 0)
  const Chart = chartType === 'line' ? LineChart : BarChart

  return (
    <Card className="p-5 sm:p-6">
      <SectionHeading title={title} detail={detail} />
      {!hasValues ? (
        <ChartEmpty message={emptyMessage} />
      ) : (
        <>
          <div className="h-64" role="img" aria-label={`${title}, ${detail}`}>
            <ResponsiveContainer width="100%" height="100%">
              <Chart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-line)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDate}
                  tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  tickFormatter={(value) => dataKey === 'amount'
                    ? `${Math.round(Number(value) / 1000)}rb`
                    : String(value)}
                  tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  allowDecimals={false}
                />
                <Tooltip
                  formatter={(value) => [formatter(value), title]}
                  labelFormatter={(value) => `Tanggal ${shortDate(value)}`}
                  contentStyle={{
                    border: '1px solid var(--color-line)',
                    borderRadius: '8px',
                    boxShadow: 'var(--shadow-overlay)',
                  }}
                />
                {chartType === 'line' ? (
                  <Line
                    dataKey={dataKey}
                    type="monotone"
                    stroke={color}
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: color, strokeWidth: 0 }}
                    activeDot={{ r: 5, stroke: 'var(--color-surface)', strokeWidth: 2 }}
                    animationDuration={700}
                    animationEasing="ease-out"
                  />
                ) : (
                  <Bar
                    dataKey={dataKey}
                    fill={color}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={36}
                    animationDuration={700}
                    animationEasing="ease-out"
                  />
                )}
              </Chart>
            </ResponsiveContainer>
          </div>
          <ul className="sr-only" aria-label={`Rincian ${title.toLowerCase()} per hari`}>
            {data.map((item) => (
              <li key={item.date}>{shortDate(item.date)}: {formatter(item[dataKey])}</li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}
