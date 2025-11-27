export type Borrower = {
  id: string;
  name: string;
  loanReason: string;
  totalLoanAmount: number;
  outstandingBalance: number;
  createdAt?: any; 
};

export type Repayment = {
    paid: boolean;
    date?: any; // Optional: To store payment date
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
  loanReason?: string;
  installments: number; // Number of payments
  repayments: Repayment[]; // Array to track each payment
};

export type DelinquencyAlert = {
  borrowerName: string;
  loanId: string;
  amountOverdue: number;
  dueDate: string;
  contactInfo: string;
};
