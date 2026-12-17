import test from 'node:test'
import assert from 'node:assert/strict'

import { buildForecastSparklineData } from '../../src/lib/forecast-chart.js'
import { formatForecastMediumDate } from '../../src/lib/forecast-format.js'

const forecast = {
  forecast_date: '2026-12-17',
  data_through_date: '2026-12-16',
  prediction: { ridge: 20, weighted_ridge: 23 },
  history_series: [
    { date: '2026-12-10', count: 14 },
    { date: '2026-12-11', count: 18 },
    { date: '2026-12-12', count: 21 },
    { date: '2026-12-13', count: 17 },
    { date: '2026-12-14', count: 22 },
    { date: '2026-12-15', count: 24 },
    { date: '2026-12-16', count: 19 },
  ],
}

test('buildForecastSparklineData memakai lima hari historis terakhir dan titik target', () => {
  const rows = buildForecastSparklineData({ forecast })

  assert.deepEqual(
    rows.map((row) => row.date),
    [
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
    ],
  )
  assert.deepEqual(rows.at(-1), {
    date: '2026-12-17',
    count: 20,
    isForecast: true,
  })
  assert.equal(rows[0].isForecast, false)
})

test('buildForecastSparklineData memakai prop history bila history_series tidak ada', () => {
  const rows = buildForecastSparklineData({
    forecast: {
      forecast_date: '2026-12-17',
      data_through_date: '2026-12-16',
      prediction: { ridge: 20 },
    },
    history: [
      { date: '2026-12-15', count: 24 },
      { date: '2026-12-16', count: 19 },
      { date: '2026-12-17', count: 7 },
    ],
  })

  assert.deepEqual(
    rows.map((row) => row.date),
    ['2026-12-15', '2026-12-16', '2026-12-17'],
  )
  assert.equal(rows.at(-1).isForecast, true)
})

test('buildForecastSparklineData memakai comparison_series sebagai fallback', () => {
  const rows = buildForecastSparklineData({
    forecast: {
      forecast_date: '2026-12-17',
      data_through_date: '2026-12-16',
      prediction: { ridge: 20 },
      comparison_series: [
        { date: '2026-12-15', actual: 24 },
        { date: '2026-12-16', actual: 19 },
        { date: '2026-12-17', actual: null },
      ],
    },
  })

  assert.deepEqual(
    rows.map((row) => [row.date, row.count, row.isForecast]),
    [
      ['2026-12-15', 24, false],
      ['2026-12-16', 19, false],
      ['2026-12-17', 20, true],
    ],
  )
})

test('buildForecastSparklineData hanya berisi titik target saat histori kosong', () => {
  const rows = buildForecastSparklineData({
    forecast: { ...forecast, history_series: [] },
  })

  assert.deepEqual(rows, [
    { date: '2026-12-17', count: 20, isForecast: true },
  ])
})

test('buildForecastSparklineData mengabaikan tanggal setelah data_through_date', () => {
  const rows = buildForecastSparklineData({
    forecast: {
      ...forecast,
      history_series: [
        { date: '2026-12-16', count: 19 },
        { date: '2026-12-17', count: 99 },
        { date: '2026-12-18', count: 50 },
      ],
    },
  })

  assert.deepEqual(
    rows.map((row) => [row.date, row.count]),
    [
      ['2026-12-16', 19],
      ['2026-12-17', 20],
    ],
  )
})

test('buildForecastSparklineData mengembalikan array kosong tanpa forecast_date', () => {
  assert.deepEqual(buildForecastSparklineData({ forecast: {} }), [])
  assert.deepEqual(buildForecastSparklineData({ forecast: null }), [])
})

test('formatForecastMediumDate menghasilkan format ringkas Indonesia', () => {
  assert.equal(formatForecastMediumDate('2026-12-17'), '17 Des 2026')
  assert.equal(formatForecastMediumDate(''), '-')
})
