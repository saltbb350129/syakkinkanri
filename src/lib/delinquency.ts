import { Debt } from './types';
import { parseISO, differenceInMonths, fromUnixTime, addMonths } from 'date-fns';

/**
 * Checks if a debt is delinquent.
 * A debt is delinquent if any installment is unpaid for 2 or more months after its due date.
 * @param debt The debt object to check.
 * @returns True if the debt is delinquent, false otherwise.
 */
export function isDelinquent(debt: Debt): boolean {
  // If the debt is fully paid, it's not delinquent.
  if (debt.status === '完済') {
    return false;
  }

  const issueDate = parseISO(debt.issueDate);
  const today = new Date();

  // Find the first unpaid installment that is overdue by 2 months
  const isOverdue = debt.repayments.some((repayment, index) => {
    // If it's already paid, it can't be delinquent.
    if (repayment.paid) {
      return false;
    }
    
    // Calculate the due date for this specific installment.
    // The first payment is due 1 month after the issue date.
    const installmentDueDate = addMonths(issueDate, index + 1);

    // Check if 2 or more months have passed since the installment's due date.
    const monthsPastDue = differenceInMonths(today, installmentDueDate);
    
    // If the installment is unpaid and it's been 2 or more months past its due date, it's delinquent.
    return monthsPastDue >= 2;
  });

  return isOverdue;
}
