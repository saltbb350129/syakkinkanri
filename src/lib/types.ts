

export type Payment = {
  amount: number;
  done: boolean;
};

export type Borrower = {
  id: string; // id is now mandatory
  name: string;
  createdAt?: any;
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
  loanAgreementName?: string; // ファイル名を保存するフィールド
  installments: number; // Number of payments
  repayments: { paid: boolean; date?: any }[]; // Array to track each payment
  createdAt?: any;
  updatedAt?: any;
};

export type DelinquencyAlert = {
  borrowerName: string;
  loanId: string;
  amountOverdue: number;
  dueDate: string;
  contactInfo: string;
};
