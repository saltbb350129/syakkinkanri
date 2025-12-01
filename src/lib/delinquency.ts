
'use client';

import { Debt } from './types';
import { fromUnixTime, differenceInDays } from 'date-fns';

/**
 * Checks if a debt is delinquent.
 * A debt is considered delinquent if the last payment was over 2 months (60 days) ago,
 * or if there are no payments and the issue date was over 60 days ago.
 * @param debt The debt object, which must include the lastPaymentDate.
 * @returns True if the debt is delinquent, false otherwise.
 */
export function isDelinquent(debt: Debt): boolean {
  const now = new Date();
  
  // Determine the reference date: last payment date or issue date.
  let referenceDate: Date | null = null;

  if (debt.lastPaymentDate) {
    // Firestore Timestamps need to be converted to JS Date objects.
    // It can be a Firestore Timestamp or a JS Date object from the form.
    if (debt.lastPaymentDate.seconds) {
        referenceDate = fromUnixTime(debt.lastPaymentDate.seconds);
    } else {
        referenceDate = new Date(debt.lastPaymentDate);
    }
  } else {
    // If no payments have been made, use the issue date.
    referenceDate = new Date(debt.issueDate);
  }

  if (!referenceDate || isNaN(referenceDate.getTime())) {
    return false;
  }
  
  // Calculate the difference in days.
  const days = differenceInDays(now, referenceDate);

  // Return true if 60 or more days have passed.
  return days >= 60;
}
