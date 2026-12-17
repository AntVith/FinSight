import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { makeAccount, makeTransaction } from '../../test/fixtures'
import { TransactionTable } from './TransactionTable'

const ledger = [
  makeTransaction({ ID: 1, Name: 'Lunch', MerchantName: 'Cafe', CategoryPrimary: 'FOOD_AND_DRINK', Amount: 12, Date: '2025-03-01', AccountID: 1 }),
  makeTransaction({ ID: 2, Name: 'Flight', MerchantName: 'Airline', CategoryPrimary: 'TRAVEL', Amount: 300, Date: '2025-03-10', Pending: true, AccountID: 2 }),
  makeTransaction({ ID: 3, Name: 'Paycheck', MerchantName: '', CategoryPrimary: 'INCOME', Amount: -900, Date: '2025-03-15', AccountID: null }),
]

const accounts = [
  makeAccount({ id: 1, name: 'Checking', institution_name: 'Test Bank', mask: '1111' }),
  makeAccount({ id: 2, name: 'Card', institution_name: 'Test Bank', mask: '' }),
]

const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row')

describe('TransactionTable', () => {
  it('renders every row with formatted values', () => {
    render(<TransactionTable transactions={ledger} />)
    expect(bodyRows()).toHaveLength(3)
    expect(screen.getByText('03/01/2025')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Food And Drink')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Pending')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getAllByText('Posted')).toHaveLength(2)
    expect(screen.getByText('Showing 3 of 3 transactions')).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Account' })).not.toBeInTheDocument()
    expect(screen.queryByText('Clear filters')).not.toBeInTheDocument()
  })

  it('shows account names, a placeholder for unlinked rows, and an account filter', async () => {
    const user = userEvent.setup()
    render(<TransactionTable transactions={ledger} accounts={accounts} />)
    expect(screen.getByText('Test Bank Checking')).toBeInTheDocument()
    expect(screen.getByText('--')).toBeInTheDocument()

    await user.selectOptions(screen.getByDisplayValue('All accounts'), '1')
    expect(bodyRows()).toHaveLength(1)
    expect(screen.getByText('Lunch')).toBeInTheDocument()
  })

  it('filters by category, merchant and status, and clears filters', async () => {
    const user = userEvent.setup()
    render(<TransactionTable transactions={ledger} />)

    await user.selectOptions(screen.getByDisplayValue('All categories'), 'TRAVEL')
    expect(bodyRows()).toHaveLength(1)
    expect(screen.getByText('Flight')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(bodyRows()).toHaveLength(3)

    await user.selectOptions(screen.getByDisplayValue('All merchants'), 'Cafe')
    expect(bodyRows()).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))

    await user.selectOptions(screen.getByDisplayValue('All statuses'), 'true')
    expect(bodyRows()).toHaveLength(1)
    await user.selectOptions(screen.getByDisplayValue('Pending'), 'false')
    expect(bodyRows()).toHaveLength(2)
    await user.selectOptions(screen.getByDisplayValue('Posted'), '')
    expect(bodyRows()).toHaveLength(3)
  })

  it('filters by date range', () => {
    const { container } = render(<TransactionTable transactions={ledger} />)
    const [fromInput, toInput] = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="date"]'))
    fireEvent.change(fromInput, { target: { value: '2025-03-05' } })
    expect(bodyRows()).toHaveLength(2)
    fireEvent.change(toInput, { target: { value: '2025-03-12' } })
    expect(bodyRows()).toHaveLength(1)
    expect(screen.getByText('Flight')).toBeInTheDocument()
  })

  it('filters by amount range using the slider', () => {
    render(<TransactionTable transactions={ledger} />)
    const [lowHandle] = screen.getAllByRole('slider')
    fireEvent.keyDown(lowHandle, { key: 'End', keyCode: 35, which: 35 })
    expect(bodyRows()).toHaveLength(1)
    expect(screen.getByText('Paycheck')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument()
  })

  it('shows an empty state when filters exclude everything', async () => {
    const user = userEvent.setup()
    render(<TransactionTable transactions={ledger} />)
    await user.selectOptions(screen.getByDisplayValue('All categories'), 'TRAVEL')
    await user.selectOptions(screen.getByDisplayValue('All statuses'), 'false')
    expect(screen.getByText('No transactions match your filters.')).toBeInTheDocument()
  })

  it('pages through long ledgers', async () => {
    const user = userEvent.setup()
    const many = Array.from({ length: 45 }, (_, index) =>
      makeTransaction({ ID: index + 1, Name: `Row ${index + 1}`, MerchantName: `M${index}` })
    )
    // The mount effects normalise the slider range on a zero-delay timer; flush it deterministically.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    render(<TransactionTable transactions={many} />)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    vi.useRealTimers()
    expect(bodyRows()).toHaveLength(20)
    expect(screen.getByText('Showing 20 of 45 transactions')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Show more/ }))
    expect(bodyRows()).toHaveLength(40)
    await user.click(screen.getByRole('button', { name: /Show more/ }))
    expect(bodyRows()).toHaveLength(45)
    expect(screen.queryByRole('button', { name: /Show more/ })).not.toBeInTheDocument()
  })

  it('handles an empty ledger', () => {
    render(<TransactionTable transactions={[]} accounts={accounts} />)
    expect(screen.getByText('No transactions match your filters.')).toBeInTheDocument()
    expect(screen.getByText('Showing 0 of 0 transactions')).toBeInTheDocument()
  })
})
