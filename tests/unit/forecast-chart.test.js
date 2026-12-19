import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildForecastChartData,
  shouldShowModelsInTooltip,
} from '../../src/lib/forecast-chart.js'

const forecast = {
  forecast_date: '2026-12-17',
  data_through_date: '2026-12-16',
  prediction: { ridge: 20, weighted_ridge: 23 },
}

const history = [
  { date: '2026-12-10', count: 14 },
  { date: '2026-12-11', count: 18 },
  { date: '2026-12-12', count: 21 },
  { date: '2026-12-13', count: 17 },
  { date: '2026-12-14', count: 22 },
  { date: '2026-12-15', count: 24 },
  { date: '2026-12-16', count: 19 },
  { date: '2026-12-17', count: 7 },
]

test('buildForecastChartData memakai enam hari historis hingga data_through_date dan tanggal target', () => {
  const rows = buildForecastChartData({ forecast, history })

  assert.deepEqual(
    rows.map((row) => row.date),
    [
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
    ],
  )
  assert.equal(rows.at(-1).ridge, 20)
  assert.equal(rows.at(-1).weightedRidge, 23)
  assert.equal(rows.at(-1).isForecast, true)
})

test('baris terakhir historis menjadi anchor garis model tanpa menampilkan model di tooltip', () => {
  const rows = buildForecastChartData({ forecast, history })
  const anchor = rows[5]

  assert.equal(anchor.isAnchor, true)
  assert.equal(anchor.ridge, 19)
  assert.equal(anchor.weightedRidge, 19)
  assert.equal(shouldShowModelsInTooltip(anchor), false)
  assert.equal(shouldShowModelsInTooltip(rows[6]), true)
  assert.equal(shouldShowModelsInTooltip(rows[4]), false)
})

test('buildForecastChartData memakai comparison_series dari layanan bila tersedia', () => {
  const rows = buildForecastChartData({
    forecast: {
      ...forecast,
      comparison_series: [
        { date: '2026-12-17', ridge: 20, weighted_ridge: 23, is_forecast: true },
        { date: '2026-12-16', actual: 19, ridge: 18, weighted_ridge: 21 },
      ],
    },
    history,
  })

  assert.deepEqual(rows, [
    {
      date: '2026-12-16',
      actual: 19,
      ridge: 18,
      weightedRidge: 21,
      isForecast: false,
      isAnchor: false,
    },
    {
      date: '2026-12-17',
      actual: null,
      ridge: 20,
      weightedRidge: 23,
      isForecast: true,
      isAnchor: false,
    },
  ])
  assert.equal(shouldShowModelsInTooltip(rows[0]), true)
})

test('buildForecastChartData tetap menyediakan titik target saat histori kosong', () => {
  const rows = buildForecastChartData({ forecast, history: [] })

  assert.equal(rows.length, 2)
  assert.equal(rows[0].date, '2026-12-16')
  assert.equal(rows[0].actual, null)
  assert.equal(rows[1].date, '2026-12-17')
  assert.equal(rows[1].ridge, 20)
})

test('buildForecastChartData mengembalikan array kosong tanpa forecast_date', () => {
  assert.deepEqual(buildForecastChartData({ forecast: {}, history }), [])
  assert.deepEqual(buildForecastChartData({ forecast: null, history }), [])
})
