import { Debt } from './types';
import { parseISO, isBefore, startOfToday } from 'date-fns';

/**
 * Checks if a debt is delinquent based on its due date and status.
 * @param debt The debt object to check.
 * @returns True if the debt is delinquent, false otherwise.
 */
export function isDelinquent(debt: Debt): boolean {
  if (debt.status === '完済') {
    return false;
  }

  try {
    const dueDate = parseISO(debt.dueDate);
    const today = startOfToday();
    // A debt is delinquent if its due date is before today.
    return isBefore(dueDate, today);
  } catch (error) {
    // If the date is invalid, we can't determine delinquency, so we'll assume it's not.
    console.error(`Invalid date format for debt ID ${debt.id}: ${debt.dueDate}`);
    return false;
  }
}
