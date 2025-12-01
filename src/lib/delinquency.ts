import { Debt } from './types';
import { parseISO, addMonths } from 'date-fns';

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

  // Find the first unpaid installment index.
  const firstUnpaidIndex = debt.repayments.findIndex(repayment => !repayment.paid);

  // If all repayments are paid, it's not delinquent.
  if (firstUnpaidIndex === -1) {
    return false;
  }

  // Calculate the due date for the first unpaid installment.
  // The first installment (index 0) is due 1 month after the issue date.
  const issueDate = parseISO(debt.issueDate);
  const firstUnpaidDueDate = addMonths(issueDate, firstUnpaidIndex + 1);

  // Calculate the date that is exactly 2 months after the due date.
  const delinquencyThresholdDate = addMonths(firstUnpaidDueDate, 2);
  const today = new Date();

  // If today's date is on or after the delinquency threshold date, the debt is delinquent.
  return today >= delinquencyThresholdDate;
}

    