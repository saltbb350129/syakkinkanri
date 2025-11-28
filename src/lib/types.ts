

export type Payment = {
  amount: number;
  done: boolean;
};

export type Borrower = {
  id?: string;
  name: string;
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
  loanAgreementUrl?: string; // 借用書のURL
  installments: number; // Number of payments
  repayments: { paid: boolean; date?: any }[]; // Array to track each payment
};

export type DelinquencyAlert = {
  borrowerName: string;
  loanId: string;
  amountOverdue: number;
  dueDate: string;
  contactInfo: string;
};

    
