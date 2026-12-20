import { useOutletContext } from 'react-router-dom'

import { TransactionTable } from '../components/TransactionTable/TransactionTable'
import type { DashboardOutletContext } from './Dashboard'

export const DashboardTransactions = () => {
  const { transactionsLedger, accountsLedger } = useOutletContext<DashboardOutletContext>()

  return (
    <TransactionTable transactions={transactionsLedger} accounts={accountsLedger} />
  )
}
