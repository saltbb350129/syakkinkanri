'use client';

import { Debt } from './types';

/**
 * Checks if a debt is delinquent based on the last payment date.
 * A debt is considered delinquent if the last payment was over 60 days ago.
 * @param debt The debt object, which must include the lastPaymentDate.
 * @returns True if the debt is delinquent, false otherwise.
 */
export function isDelinquent(debt: Debt): boolean {
  // If there's no last payment date, we cannot determine delinquency.
  // A debt with no payments might be considered delinquent based on issue date,
  // but for this logic, we rely on an explicit last payment.
  // The logic that calls this function is responsible for setting lastPaymentDate,
  // potentially using the issueDate as a fallback.
  if (!debt.lastPaymentDate) {
    
    const issueDate = new Date(debt.issueDate);
    const now = new Date();
    const diff = now.getTime() - issueDate.getTime();
    const days = diff / (1000 * 60 * 60 * 24);
    return days >= 60;
  }
  
  // Firestore Timestamps need to be converted to JS Date objects.
  const lastPayment = debt.lastPaymentDate.toDate();
  const now = new Date();

  // Calculate the difference in days.
  const diff = now.getTime() - lastPayment.getTime();
  const days = diff / (1000 * 60 * 60 * 24);

  // Return true if 60 or more days have passed.
  return days >= 60;
}
