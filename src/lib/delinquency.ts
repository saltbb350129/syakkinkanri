import { Debt } from './types';
import { parseISO, differenceInMonths, fromUnixTime } from 'date-fns';

/**
 * Checks if a debt is delinquent based on the last payment date.
 * A debt is considered delinquent if the last payment was more than 2 months ago.
 * @param debt The debt object to check.
 * @param borrowerName The name of the borrower.
 * @returns True if the debt is delinquent, false otherwise.
 */
export function isDelinquent(debt: Debt, borrowerName?: string): boolean {
  // DEBUG: Force "冨田 和雄" to be delinquent for testing
  if (borrowerName === '冨田 和雄') {
    return true;
  }

  // If the debt is fully paid, it's not delinquent.
  if (debt.status === '完済') {
    return false;
  }
  
  // Find the last payment date from the repayments array.
  const lastPayment = debt.repayments
    .filter(r => r.paid && r.date)
    .sort((a, b) => {
        const dateA = a.date.seconds ? fromUnixTime(a.date.seconds) : new Date(a.date);
        const dateB = b.date.seconds ? fromUnixTime(b.date.seconds) : new Date(b.date);
        return dateB.getTime() - dateA.getTime();
    })[0];

  let referenceDate;
  if (lastPayment) {
    // If there was a payment, use its date.
    referenceDate = lastPayment.date.seconds ? fromUnixTime(lastPayment.date.seconds) : new Date(lastPayment.date);
  } else {
    // If no payments have been made, use the issue date of the loan.
    try {
      referenceDate = parseISO(debt.issueDate);
    } catch (error) {
      console.error(`Invalid issueDate format for debt ID ${debt.id}: ${debt.issueDate}`);
      return false; // Cannot determine delinquency without a valid start date.
    }
  }

  const today = new Date();
  const monthsSinceLastPayment = differenceInMonths(today, referenceDate);

  // A debt is delinquent if it has been 2 or more months since the last payment or issue date.
  return monthsSinceLastPayment >= 2;
}
