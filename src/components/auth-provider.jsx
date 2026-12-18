import { useQuery, useQueryClient } from '@tanstack/react-query'

import { getSession, signIn, signOut, startGoogleOAuth } from '@/lib/api'
import { AuthContext } from '@/lib/auth-context'

export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  const sessionQuery = useQuery({
    queryKey: ['session'],
    queryFn: () => getSession(),
    staleTime: 60_000,
  })

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['session'] })
  }

  const login = async (values) => {
    const result = await signIn({ data: values })
    queryClient.clear()
    queryClient.setQueryData(['session'], result)
    return result
  }

  const loginWithGoogle = async () => {
    const result = await startGoogleOAuth()
    if (!result?.url) throw new Error('URL Google tidak tersedia')
    window.location.assign(result.url)
  }

  const logout = async () => {
    await signOut()
    queryClient.clear()
    queryClient.setQueryData(['session'], { user: null, profile: null })
  }

  const value = {
    user: sessionQuery.data?.user ?? null,
    profile: sessionQuery.data?.profile ?? null,
    isLoading: sessionQuery.isLoading,
    error: sessionQuery.error,
    login,
    loginWithGoogle,
    logout,
    refresh,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
