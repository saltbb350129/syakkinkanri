'use client';

import { Debt } from './types';

/**
 * Checks if a debt is delinquent based on the last payment date or issue date.
 * A debt is considered delinquent if the last payment (or issue date if no payments) was over 2 months ago.
 * @param debt The debt object, which must include the lastPaymentDate.
 * @returns True if the debt is delinquent, false otherwise.
 */
export function isDelinquent(debt: Debt): boolean {
  const now = new Date();
  
  // Determine the reference date: last payment date or issue date.
  let referenceDate: Date | null = null;

  if (debt.lastPaymentDate) {
    // Firestore Timestamps need to be converted to JS Date objects.
    referenceDate = debt.lastPaymentDate.toDate ? debt.lastPaymentDate.toDate() : new Date(debt.lastPaymentDate);
  } else {
    // If no payments have been made, use the issue date.
    referenceDate = new Date(debt.issueDate);
  }

  if (!referenceDate) {
    return false;
  }
  
  // Calculate the difference in months.
  const diffMonths = (now.getFullYear() - referenceDate.getFullYear()) * 12 + (now.getMonth() - referenceDate.getMonth());

  // Return true if 2 or more months have passed.
  return diffMonths >= 2;
}
