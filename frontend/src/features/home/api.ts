import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { createKeys, qk } from '@/api/keys'
import type { Schema } from '@/api/types'

export type Home = Schema<'HomeOut'>
export type BalanceAccount = Schema<'BalanceAccount'>
export type CardStatus = Schema<'CardStatus'>
export type CardStatement = Schema<'CardStatement'>
export type HomeInvestments = Schema<'InvestmentsOut'>

const investmentScreenKey = createKeys('investments').custom('screen')

/** GET /api/home?month= : month totals, balances as of the month, budget card. */
export function useHome(month: string) {
  return useQuery({
    queryKey: [...qk.home, { month }],
    queryFn: () => api.get<Home>('/home', { params: { month } }),
    placeholderData: (prev) => prev,
  })
}

/**
 * Current-month investment values for the Home balances card. Shares the
 * Investments screen cache key so switching screens never refetches twice,
 * and stays quiet on error so Home always remains usable.
 */
export function useHomeInvestments(enabled: boolean) {
  return useQuery({
    queryKey: investmentScreenKey,
    queryFn: () => api.get<HomeInvestments>('/investments', { params: { live: true } }),
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
    meta: { toastErrors: false },
  })
}
