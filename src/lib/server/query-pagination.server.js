import { throwIfError } from '@/lib/server/authz.server'

const PAGE_SIZE = 1000

/** Ambil seluruh baris dari PostgREST secara bertahap mengikuti batas hasil API. */
export async function fetchAllRows(queryFactory, errorMessage) {
  const rows = []

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await queryFactory().range(offset, offset + PAGE_SIZE - 1)
    throwIfError(error, errorMessage)

    const page = data ?? []
    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows
  }
}
