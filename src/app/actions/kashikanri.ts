'use server';

import { generateDelinquencySummary, DelinquencySummaryInput } from '@/ai/flows/delinquency-alert-summaries';

export async function analyzeDelinquencies(alerts: DelinquencySummaryInput) {
  try {
    const result = await generateDelinquencySummary(alerts);
    return { success: true, summary: result.summary };
  } catch (error) {
    console.error('延滞の分析中にエラーが発生しました:', error);
    return { success: false, error: '概要を生成できませんでした。' };
  }
}
