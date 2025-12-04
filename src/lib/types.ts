

export type Borrower = {
  id: string; // id is now mandatory
  name: string;
  createdAt?: any;
};

export type Debt = {
  id: string;
  borrowerId: string;
  amount: number;
  fee: number;
  issueDate: string; 
  status: 'アクティブ' | '完済' | '延滞';
  outstandingBalance: number;
  dueDate: string; 
  loanReason?: string;
  loanAgreementUrl?: string; // Will store the Data URL of the image
  installments: number; // Number of payments
  monthlyPaymentAmount?: number; // Optional fixed monthly payment amount
  createdAt?: any;
  updatedAt?: any;
  lastPaymentDate?: any; // Optional field for delinquency calculation. Can be Date or Firestore Timestamp.
};

export type PaymentRecord = {
    id: string;
    installmentNumber: number;
    paymentDate: any; // Firestore Timestamp
    amount: number;
}

export type DelinquencyAlert = {
  borrowerName: string;
  loanId: string;
  amountOverdue: number;
  dueDate: string;
  contactInfo: string; // This can be a placeholder for now
};

export type Repayment = {
  paid: boolean;
  date: any; // Can be a server timestamp
};
