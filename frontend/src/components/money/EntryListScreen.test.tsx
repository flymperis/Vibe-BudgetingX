import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, renderManage } from '@/test/helpers'
import { EntryListScreen } from './EntryListScreen'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})
afterEach(() => vi.unstubAllGlobals())

describe('EntryListScreen search and account filter', () => {
  it('filters by account chip, debounces search query, and shows filtered total', async () => {
    const urls: string[] = []
    fetchMock.mockImplementation(async (input) => {
      const url = new URL(String(input), 'http://x')
      urls.push(url.pathname + url.search)
      return json(200, {
        items: [
          {
            id: 1,
            category_id: 10,
            account_id: 2,
            notes: 'Σούπερ μάρκετ',
            amount: -42.5,
            spent_at: '2026-11-10',
            created_at: null,
            category_name: 'Σούπερ μάρκετ',
            account_name: 'Μετρητά',
          },
        ],
        page: 1,
        pages: 1,
        total: 1,
        page_size: 20,
        month: '2026-11',
        category_id: null,
        account_id: url.searchParams.get('account_id') ? Number(url.searchParams.get('account_id')) : null,
        q: url.searchParams.get('q') ?? '',
        filtered_total: -42.5,
      })
    })

    const user = userEvent.setup()
    renderManage(<EntryListScreen kind="expense" />, '/expenses?month=2026-11')

    expect(await screen.findByText('1 καταχώριση')).toBeInTheDocument()
    expect(screen.getAllByText('-42,50 €').length).toBeGreaterThan(0)

    // Pick account filter chip
    const accGroup = screen.getByRole('radiogroup', { name: 'Φίλτρο λογαριασμού' })
    await user.click(within(accGroup).getByRole('radio', { name: 'Μετρητά' }))
    await waitFor(() => expect(urls.some((u) => u.includes('account_id=2'))).toBe(true))

    // Type search query
    await user.type(screen.getByRole('searchbox', { name: 'Αναζήτηση καταχωρίσεων' }), 'σουπερ')
    await waitFor(() =>
      expect(urls.some((u) => u.includes('q=%CF%83%CE%BF%CF%85%CF%80%CE%B5%CF%81'))).toBe(true),
    )
  })
})
