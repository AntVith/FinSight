import { useOutletContext } from 'react-router-dom'

import { TransactionTable } from '../components/TransactionTable/TransactionTable'
import type { DashboardOutletContext } from './Dashboard'

export const DashboardTransactions = () => {
  const { transactionsLedger, accountsLedger } = useOutletContext<DashboardOutletContext>()

  return (
    <div>
      <TransactionTable transactions={transactionsLedger} accounts={accountsLedger} />
    </div>
  )
}
