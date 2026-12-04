import { useQuery } from '@tanstack/react-query'
import { UserCog } from 'lucide-react'

import { listStaff } from '@/lib/api'
import { formatDate } from '@/lib/format'
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '@/components/ui'

const ROLE_LABELS = { owner: 'Owner', employee: 'Karyawan' }

export function StaffList() {
  const staffQuery = useQuery({ queryKey: ['staff'], queryFn: () => listStaff() })

  return (
    <>
      <PageHeader
        title="Karyawan"
        subtitle="Daftar owner dan karyawan yang dapat mengelola pesanan."
      />

      {staffQuery.isLoading ? (
        <LoadingState />
      ) : staffQuery.isError ? (
        <ErrorState message="Gagal memuat karyawan." onRetry={() => staffQuery.refetch()} />
      ) : staffQuery.data.length === 0 ? (
        <EmptyState icon={UserCog} title="Belum ada karyawan" description="Akun staff belum tersedia." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {staffQuery.data.map((person) => (
            <Card key={person.id} className="p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 font-bold text-brand">
                  {person.full_name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">{person.full_name}</p>
                  <p className="text-sm text-muted">{person.phone || 'Tanpa telepon'}</p>
                  <p className="mt-1 text-xs text-muted">Bergabung {formatDate(person.created_at)}</p>
                </div>
                <Badge tone={person.role === 'owner' ? 'brand' : 'neutral'}>
                  {ROLE_LABELS[person.role] ?? person.role}
                </Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
