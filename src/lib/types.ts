

export type Payment = {
  amount: number;
  done: boolean;
};

export type Borrower = {
  id: string; // id is now mandatory
  name: string;
  createdAt?: any;
};

export type Repayment = {
  paid: boolean;
  date: any; // Can be a server timestamp or a Date object
};

export type Debt = {
  id: string;
  amount: number;
  fee: number;
  issueDate: string; 
  status: 'アクティブ' | '完済' | '延滞';
  outstandingBalance: number;
  dueDate: string; 
  loanReason?: string;
  loanAgreementUrl?: string; // Will store the Data URL of the image
  installments: number; // Number of payments
  repayments: Repayment[]; // Array to track each payment
  createdAt?: any;
  updatedAt?: any;
  lastPaymentDate?: any; // Optional field for delinquency calculation
};

export type DelinquencyAlert = {
  borrowerName: string;
  loanId: string;
  amountOverdue: number;
  dueDate: string;
  contactInfo: string; // This can be a placeholder for now
};
