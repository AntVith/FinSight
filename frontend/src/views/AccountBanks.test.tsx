import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { server } from '../test/server'
import { makeAccount } from '../test/fixtures'
import { AccountBanks } from './AccountBanks'

const API = 'http://api.test'

const renderBanks = () =>
  render(
    <MemoryRouter>
      <AccountBanks />
    </MemoryRouter>
  )

const useAccountsResponse = (accounts: unknown[]) =>
  server.use(http.get(`${API}/api/accounts`, () => HttpResponse.json(accounts)))

describe('AccountBanks', () => {
  it('shows a loading state first', () => {
    useAccountsResponse([])
    renderBanks()
    expect(screen.getByRole('heading', { name: 'Linked banks' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Loading your banks')
  })

  it('shows an error and recovers on retry', async () => {
    const user = userEvent.setup()
    server.use(http.get(`${API}/api/accounts`, () => HttpResponse.json({}, { status: 500 })))
    renderBanks()
    expect(await screen.findByRole('alert')).toHaveTextContent('could not load')
    useAccountsResponse([makeAccount({ name: 'Everyday' })])
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Everyday')).toBeInTheDocument()
  })

  it('shows an empty state with a link to connect', async () => {
    useAccountsResponse([])
    renderBanks()
    expect(await screen.findByText('Link a bank to see your accounts')).toBeInTheDocument()
    expect(screen.getByText('No banks linked yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Connect bank' })).toHaveAttribute('href', '/connect')
  })

  it('groups accounts by institution without a filter for a single type', async () => {
    useAccountsResponse([
      makeAccount({ id: 1, name: 'Everyday', institution_name: 'Bank One' }),
      makeAccount({ id: 2, name: 'Rainy day', institution_name: 'Bank One' }),
      makeAccount({ id: 3, name: 'Other', institution_name: 'Bank Two' }),
    ])
    renderBanks()
    expect(await screen.findByText('Bank One')).toBeInTheDocument()
    expect(screen.getByText('2 accounts')).toBeInTheDocument()
    expect(screen.getByText('1 account')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Filter by account type' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Link institution/ })).toHaveAttribute('href', '/connect')
  })

  it('filters by account type and clears the filter', async () => {
    const user = userEvent.setup()
    useAccountsResponse([
      makeAccount({ id: 1, name: 'Everyday', type: 'depository' }),
      makeAccount({ id: 2, name: 'Travel card', type: 'credit', subtype: 'credit card' }),
      makeAccount({ id: 3, name: 'Mystery', type: 'brokerage', subtype: '' }),
    ])
    renderBanks()
    expect(await screen.findByText('brokerage')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Credit' }))
    expect(screen.getByText('Travel card')).toBeInTheDocument()
    expect(screen.queryByText('Everyday')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByText('Everyday')).toBeInTheDocument()
  })

  it('removes a type filter when its pill is clicked again', async () => {
    const user = userEvent.setup()
    useAccountsResponse([
      makeAccount({ id: 1, name: 'Everyday', type: 'depository' }),
      makeAccount({ id: 2, name: 'Travel card', type: 'credit', subtype: 'credit card' }),
    ])
    renderBanks()
    await screen.findByText('Everyday')
    await user.click(screen.getByRole('button', { name: 'Credit' }))
    expect(screen.queryByText('Everyday')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Credit' }))
    expect(screen.getByText('Everyday')).toBeInTheDocument()
  })
})
