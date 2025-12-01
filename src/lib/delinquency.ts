'use client';

import { Debt } from './types';

/**
 * Checks if a debt is delinquent.
 * A debt is delinquent if any installment is unpaid and its due date was more than 2 months ago.
 * @param debt The debt object to check.
 * @returns True if the debt is delinquent, false otherwise.
 */
export function isDelinquent(debt: Debt): boolean {
  // If the debt is fully paid, it's not delinquent.
  if (debt.status === '完済') {
    return false;
  }

  // Find the index of the first unpaid installment.
  const firstUnpaidIndex = debt.repayments.findIndex(repayment => !repayment.paid);

  // If all installments are paid, it's not delinquent.
  if (firstUnpaidIndex === -1) {
    return false;
  }
  
  // Calculate the due date for the first unpaid installment.
  // The first installment (index 0) is due 1 month after the issue date.
  const issueDate = new Date(debt.issueDate);
  // We need to add (firstUnpaidIndex + 1) months to the issue date.
  // new Date() handles month overflow correctly (e.g., month 12 becomes Jan of next year).
  const dueDate = new Date(issueDate.getFullYear(), issueDate.getMonth() + firstUnpaidIndex + 1, issueDate.getDate());

  // Calculate the date that is exactly 2 months after the due date.
  // This is the date when the debt becomes officially "delinquent" by our definition.
  const delinquencyThresholdDate = new Date(dueDate.getFullYear(), dueDate.getMonth() + 2, dueDate.getDate());

  const today = new Date();
  today.setHours(0, 0, 0, 0); // Normalize today's date to the beginning of the day

  // If today's date is on or after the delinquency threshold date, the debt is delinquent.
  return today >= delinquencyThresholdDate;
}