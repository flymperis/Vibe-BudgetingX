import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Account } from '@/api/accounts'
import { json, mockDesktop, renderManage, sentBody } from '@/test/helpers'
import { TransferSheet } from './TransferSheet'

function makeAccount(id: number, name: string, balance: number, isCard = false): Account {
  return {
    id,
    name,
    account_type: isCard ? 'credit' : 'bank',
    is_credit_card: isCard,
    opening_balance: 0,
    opening_balance_input: 0,
    credit_limit: null,
    statement_day: null,
    due_day: null,
    current_balance: balance,
    bank: null,
    card: null,
    can_pay: false,
  }
}

const ACCOUNTS: Account[] = [
  makeAccount(3, 'AlphaBank', 1200),
  makeAccount(10, 'AlphaBank Bonus Visa', -300, true),
  makeAccount(8, 'Cash', 50),
  makeAccount(4, 'Piraeus', 240),
  makeAccount(6, 'Revolut', 110),
  makeAccount(9, 'Shared balances', 0),
  makeAccount(5, 'Ticket Restaurant', 85),
]

describe('TransferSheet', () => {
  let restoreDesktop: (() => void) | null = null

  afterEach(() => {
    restoreDesktop?.()
    restoreDesktop = null
    vi.restoreAllMocks()
  })

  it('wraps every account picker and lets users transfer from AlphaBank to Ticket Restaurant', async () => {
    restoreDesktop = mockDesktop()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json(200, {
        transfer: {
          id: 99,
          from_account_id: 3,
          to_account_id: 5,
          amount: 45,
          transferred_at: '2026-12-15',
          notes: '',
          from_account_name: 'AlphaBank',
          to_account_name: 'Ticket Restaurant',
        },
        message: 'Transfer recorded.',
      }),
    )
    const onOpenChange = vi.fn()
    const user = userEvent.setup()

    renderManage(
      <TransferSheet
        open
        onOpenChange={onOpenChange}
        accounts={ACCOUNTS}
        defaults={{
          from_account_id: 3,
          to_account_id: 10,
          amount: null,
          transferred_at: '2026-12-15',
        }}
      />,
    )

    const fromGroup = screen.getByRole('radiogroup', { name: 'Από' })
    const toGroup = screen.getByRole('radiogroup', { name: 'Προς' })
    expect(fromGroup.className).toContain('flex-wrap')
    expect(toGroup.className).toContain('flex-wrap')
    expect(within(toGroup).getAllByRole('radio')).toHaveLength(ACCOUNTS.length)

    await user.type(screen.getByRole('textbox', { name: 'Ποσό' }), '45')
    await user.click(within(toGroup).getByRole('radio', { name: /Ticket Restaurant/ }))
    await user.click(screen.getByRole('button', { name: 'Καταχώριση μεταφοράς' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(sentBody(fetchMock, 'POST', '/api/transfers')).toEqual({
      from_account_id: 3,
      to_account_id: 5,
      amount: 45,
      transferred_at: '2026-12-15',
      notes: '',
    })
  })
})
