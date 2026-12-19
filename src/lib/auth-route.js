import { isRedirect, redirect } from '@tanstack/react-router'

import { getSession } from '@/lib/api'

export async function requireSession(queryClient) {
  try {
    const session = queryClient
      ? await queryClient.ensureQueryData({
          queryKey: ['session'],
          queryFn: () => getSession(),
          staleTime: 60_000,
        })
      : await getSession()

    if (!session.user || !session.profile) {
      throw redirect({ to: '/login', replace: true })
    }

    return { user: session.user, profile: session.profile }
  } catch (error) {
    if (isRedirect(error)) throw error
    throw redirect({ to: '/login', replace: true })
  }
}

export function requireRoles(...roles) {
  return ({ context }) => {
    const profile = context.session?.profile

    if (!profile) {
      throw redirect({ to: '/login', replace: true })
    }

    if (!roles.includes(profile.role)) {
      throw redirect({ to: '/app', replace: true })
    }
  }
}
