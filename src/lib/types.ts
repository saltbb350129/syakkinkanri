export type Borrower = {
  id: string;
  name: string;
  email: string;
  phone: string;
  loanReason: string;
  totalLoanAmount: number;
  outstandingBalance: number;
};

export type Debt = {
  id: string;
  borrowerId: string;
  borrowerName: string;
  amount: number;
  interestRate: number;
  issueDate: string;
  status: 'アクティブ' | '完済' | '延滞';
  outstandingBalance: number;
  dueDate: string;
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
