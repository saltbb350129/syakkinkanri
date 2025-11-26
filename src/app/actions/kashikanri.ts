'use server';

import { generateDelinquencySummary, DelinquencySummaryInput } from '@/ai/flows/delinquency-alert-summaries';

export async function analyzeDelinquencies(alerts: DelinquencySummaryInput) {
  try {
    const result = await generateDelinquencySummary(alerts);
    return { success: true, summary: result.summary };
  } catch (error) {
    console.error('Error analyzing delinquencies:', error);
    return { success: false, error: 'Failed to generate summary.' };
  }
}
