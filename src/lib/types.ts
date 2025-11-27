export type Borrower = {
  id: string;
  name: string;
  loanReason: string;
  totalLoanAmount?: number;
  outstandingBalance?: number;
  createdAt?: any; // Keep this flexible for serverTimestamp
};

export type Debt = {
  id: string;
  borrowerId: string;
  borrowerName: string; // This is denormalized, which is fine
  amount: number;
  interestRate: number;
  issueDate: string; // Should probably be a Date or Timestamp
  status: 'アクティブ' | '完済' | '延滞';
  outstandingBalance: number;
  dueDate: string; // Should probably be a Date or Timestamp
  loanReason?: string;
};

export type Repayment = {
  id: string;
  loanId: string;
  amount: number;
  date: string;
  method: '銀行振込' | '現金' | 'その他';
};

export type DelinquencyAlert = {
  borrowerName: string;
  loanId: string;
  amountOverdue: number;
  dueDate: string;
  contactInfo: string;
};
