

export type Payment = {
  amount: number;
  done: boolean;
};

export type Borrower = {
  id: string; // id is now mandatory
  name: string;
};

export type Debt = {
  id: string;
  // borrowerId and borrowerName are removed, as they are implicit in the subcollection structure
  amount: number;
  fee: number;
  issueDate: string; 
  status: 'アクティブ' | '完済' | '延滞';
  outstandingBalance: number;
  dueDate: string; 
  loanReason?: string;
  loanAgreementUrl?: string; // 借用書のURL (Data URL)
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
