export type Borrower = {
  id: string;
  name: string;
  email: string;
  phone: string;
  loanReason: string;
  totalLoanAmount: number;
  outstandingBalance: number;
};

export type Loan = {
  id: string;
  borrowerId: string;
  borrowerName: string;
  amount: number;
  interestRate: number;
  issueDate: string;
  status: 'Active' | 'Paid Off' | 'Delinquent';
  outstandingBalance: number;
  dueDate: string;
};

export type Repayment = {
  id: string;
  loanId: string;
  amount: number;
  date: string;
  method: 'Bank Transfer' | 'Cash' | 'Other';
};

export type DelinquencyAlert = {
  borrowerName: string;
  loanId: string;
  amountOverdue: number;
  dueDate: string;
  contactInfo: string;
};
