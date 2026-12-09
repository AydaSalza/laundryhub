import 'dotenv/config'
import postgres from 'postgres'

const db = postgres(process.env.DATABASE_URL || process.env.MIGRATION_DATABASE_URL, {
  ssl: 'require', max: 1, prepare: false,
})
try {
  const rows = await db.unsafe(`
    WITH paid AS (
      SELECT o.id, o.total_amount, COALESCE(SUM(p.amount), 0)::numeric(12,2) AS paid
      FROM public.orders o
      LEFT JOIN public.payments p ON p.order_id = o.id
      GROUP BY o.id, o.total_amount
    )
    SELECT
      COUNT(*) FILTER (WHERE total_amount - paid > 0 AND total_amount - paid < 1) AS positive_sub_rupiah,
      MIN(total_amount - paid) FILTER (WHERE total_amount - paid > 0) AS smallest_positive_remaining,
      COUNT(*) FILTER (WHERE round(total_amount - paid, 0) = 1 AND total_amount - paid < 1) AS shown_as_one_but_less_than_one,
      COUNT(*) FILTER (WHERE total_amount - paid > 0 AND total_amount - paid < 0.01) AS below_one_cent
    FROM paid
  `)
  console.log(JSON.stringify(rows, null, 2))
} finally {
  await db.end()
}
