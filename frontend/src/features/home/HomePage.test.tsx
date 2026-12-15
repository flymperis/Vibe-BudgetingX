import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, renderManage } from '@/test/helpers'
import type { Home, HomeInvestments } from './api'
import HomePage from './HomePage'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})
afterEach(() => vi.unstubAllGlobals())

function homePayload(scope: 'today' | 'month_end'): Home {
  return {
    month: scope === 'today' ? '2026-12' : '2026-11',
    total_income: 2000,
    total_expenses: 800,
    net: 1200,
    balance_scope: scope,
    balance_cutoff: scope === 'today' ? '2026-12-16' : '2026-12-01',
    balance_as_of: scope === 'today' ? '2026-12-15' : '2026-11-30',
    accounts: [
      {
        id: 3,
        name: 'AlphaBank',
        account_type: 'bank',
        is_credit_card: false,
        current_balance: 1500,
        bank: null,
        card: null,
      },
      {
        id: 10,
        name: 'AlphaBank Bonus Visa',
        account_type: 'credit',
        is_credit_card: true,
        current_balance: -300,
        bank: null,
        card: null,
      },
    ],
    cash_total: 1500,
    cards_total: -300,
    net_total: 1200,
    has_cards: true,
    budget_enabled: false,
    budget_card: null,
  }
}

const investmentsPayload: HomeInvestments = {
  finnhub_configured: true,
  price_cache_ttl_seconds: 300,
  stocks: {
    total_value: 600,
    total_invested: 550,
    total_pnl: 50,
    total_pnl_pct: 9.09,
    prices_loaded: true,
    prices_age_seconds: 5,
    holdings: [
      {
        symbol: 'VUAA.DE',
        ticker: 'VUAA',
        instrument_name: 'Vanguard S&P 500',
        quantity: 4,
        total_cost: 550,
        avg_buy_price: 137.5,
        current_price: 150,
        change_24h: 1.2,
        current_value: 600,
        pnl: 50,
        pnl_pct: 9.09,
      },
    ],
    transactions: [],
  },
  crypto: {
    total_value: 300,
    total_invested: 320,
    total_pnl: -20,
    total_pnl_pct: -6.25,
    prices_loaded: true,
    prices_age_seconds: 5,
    holdings: [
      {
        coin_id: 'ethereum',
        coin_symbol: 'ETH',
        coin_name: 'Ethereum',
        quantity: 0.1,
        total_cost: 320,
        avg_buy_price: 3200,
        current_price: 3000,
        change_24h: -0.5,
        current_value: 300,
        pnl: -20,
        pnl_pct: -6.25,
      },
    ],
    transactions: [],
  },
}

function stubApi(scope: 'today' | 'month_end') {
  const urls: string[] = []
  fetchMock.mockImplementation(async (input) => {
    const url = new URL(String(input), 'http://x')
    urls.push(url.pathname + url.search)
    if (url.pathname === '/api/auth/session')
      return json(200, { user: { id: 1, username: 'tester' }, csrf_token: 't', allow_registration: false })
    if (url.pathname === '/api/home') return json(200, homePayload(scope))
    if (url.pathname === '/api/expenses')
      return json(200, {
        items: [],
        total: 0,
        page: 1,
        pages: 1,
        page_size: 20,
        month: '2026-12',
        category_id: null,
      })
    if (url.pathname === '/api/investments') return json(200, investmentsPayload)
    return json(404, { detail: 'nope' })
  })
  return urls
}

describe('HomePage investments balances', () => {
  it('shows stocks, crypto, investments total and net worth in the balances card on the current month', async () => {
    const urls = stubApi('today')
    renderManage(<HomePage />, '/')

    const list = await screen.findByRole('list', { name: 'Υπόλοιπα λογαριασμών' })
    const stocksLink = await within(list).findByRole('link', { name: /Μετοχές/ })
    const cryptoLink = within(list).getByRole('link', { name: /Crypto/ })
    expect(stocksLink).toHaveAttribute('href', '/investments/stocks')
    expect(cryptoLink).toHaveAttribute('href', '/investments/crypto')
    expect(within(list).getByText('600,00 €')).toBeInTheDocument()
    expect(within(list).getByText('300,00 €')).toBeInTheDocument()
    expect(within(list).getByText('Επενδύσεις')).toBeInTheDocument()
    expect(within(list).getByText('900,00 €')).toBeInTheDocument()
    expect(within(list).getByText('Συνολική αξία')).toBeInTheDocument()
    expect(within(list).getByText('2.100,00 €')).toBeInTheDocument()
    expect(urls).toContain('/api/investments?live=true')
  })

  it('hides investments and skips fetching them on past months', async () => {
    const urls = stubApi('month_end')
    renderManage(<HomePage />, '/?month=2026-11')

    const list = await screen.findByRole('list', { name: 'Υπόλοιπα λογαριασμών' })
    expect(await within(list).findByText('AlphaBank')).toBeInTheDocument()
    expect(within(list).queryByText('Επενδύσεις')).not.toBeInTheDocument()
    expect(within(list).queryByText('Συνολική αξία')).not.toBeInTheDocument()
    expect(urls.some((u) => u.startsWith('/api/investments'))).toBe(false)
  })
})
