import type { Borrower, Debt, DelinquencyAlert } from './types';

// This file now contains only mock data for Delinquency Alerts as borrowers and debts are managed in Firestore.

export const delinquencyAlerts: DelinquencyAlert[] = [
  {
    loanId: 'DEBT-002',
    borrowerName: '鈴木 浩',
    amountOverdue: 25075,
    dueDate: '2024-06-20',
    contactInfo: '080-2345-6789',
  },
  {
    loanId: 'DEBT-005',
    borrowerName: '佐藤 恵',
    amountOverdue: 45000,
    dueDate: '2024-06-01',
    contactInfo: '090-1234-5678',
  },
];
