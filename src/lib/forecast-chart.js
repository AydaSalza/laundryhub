function toCount(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  return Math.max(0, Math.round(number))
}

/**
 * Menyusun data grafik perbandingan prediksi.
 *
 * Jika layanan forecasting sudah menyediakan `comparison_series`, data itu
 * dipakai apa adanya. Tanpa field tersebut, grafik memakai data historis
 * dashboard sebagai garis aktual dan menghubungkan nilai aktual terakhir ke
 * prediksi tanggal target untuk masing-masing model.
 */
export function buildForecastChartData({ forecast, history = [] }) {
  const forecastDate = forecast?.forecast_date
  if (!forecastDate) return []

  const series = Array.isArray(forecast?.comparison_series)
    ? forecast.comparison_series
    : []

  if (series.length > 0) {
    return series
      .filter((row) => row && typeof row.date === 'string' && row.date)
      .map((row) => ({
        date: row.date,
        actual: row.actual == null ? null : toCount(row.actual),
        ridge: toCount(row.ridge),
        weightedRidge: toCount(row.weighted_ridge ?? row.weightedRidge),
        isForecast: Boolean(row.is_forecast) || row.date === forecastDate,
        isAnchor: false,
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
  }

  const throughDate = forecast?.data_through_date
  const orderedHistory = (Array.isArray(history) ? history : [])
    .filter(
      (row) =>
        row &&
        typeof row.date === 'string' &&
        row.date &&
        (!throughDate || row.date <= throughDate),
    )
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-6)

  const prediction = forecast?.prediction ?? {}
  const rows = orderedHistory.map((item) => ({
    date: item.date,
    actual: toCount(item.count),
    ridge: null,
    weightedRidge: null,
    isForecast: false,
    isAnchor: false,
  }))

  if (rows.length > 0) {
    const lastRow = rows[rows.length - 1]
    lastRow.ridge = lastRow.actual
    lastRow.weightedRidge = lastRow.actual
    lastRow.isAnchor = true
  } else if (throughDate && throughDate < forecastDate) {
    rows.push({
      date: throughDate,
      actual: null,
      ridge: null,
      weightedRidge: null,
      isForecast: false,
      isAnchor: true,
    })
  }

  rows.push({
    date: forecastDate,
    actual: null,
    ridge: toCount(prediction.ridge) ?? 0,
    weightedRidge: toCount(prediction.weighted_ridge) ?? 0,
    isForecast: true,
    isAnchor: false,
  })

  return rows
}

export function shouldShowModelsInTooltip(row) {
  return Boolean(
    row &&
      row.ridge != null &&
      row.weightedRidge != null &&
      !row.isAnchor,
  )
}
