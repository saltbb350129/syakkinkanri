'use server';
/**
 * @fileOverview ローンの延滞アラートを要約し、重要な延滞ローンの簡潔な概要を提供します。
 *
 * - generateDelinquencySummary - ローンの延滞アラートの要約を生成する関数。
 * - DelinquencySummaryInput - generateDelinquencySummary 関数の入力タイプ。
 * - DelinquencySummaryOutput - generateDelinquencySummary 関数の戻り値のタイプ。
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DelinquencySummaryInputSchema = z.object({
  alerts: z.array(
    z.object({
      borrowerName: z.string().describe('借り手の名前。'),
      loanId: z.string().describe('ローンID。'),
      amountOverdue: z
        .number()
        .describe('延滞金額。'),
      dueDate: z.string().describe('支払い期日。'),
      contactInfo: z.string().describe('借り手の連絡先情報。'),
    })
  ).describe('ローンの延滞アラートの配列。'),
});
export type DelinquencySummaryInput = z.infer<typeof DelinquencySummaryInputSchema>;

const DelinquencySummaryOutputSchema = z.object({
  summary: z
    .string()
    .describe(
      '最も重要な延滞ローンの簡潔な要約。借り手の名前、ローンID、延滞額、潜在的な影響を含む。'
    ),
});
export type DelinquencySummaryOutput = z.infer<typeof DelinquencySummaryOutputSchema>;

export async function generateDelinquencySummary(
  input: DelinquencySummaryInput
): Promise<DelinquencySummaryOutput> {
  return delinquencySummaryFlow(input);
}

const prompt = ai.definePrompt({
  name: 'delinquencySummaryPrompt',
  input: {schema: DelinquencySummaryInputSchema},
  output: {schema: DelinquencySummaryOutputSchema},
  prompt: `あなたはローン監視システムであり、ローンの延滞アラートを受け取り、短い要約を出力します。

  要約には、借り手の名前、ローンID、延滞額を含める必要があります。

  延滞アラート: {{alerts}}
  `,
});

const delinquencySummaryFlow = ai.defineFlow(
  {
    name: 'delinquencySummaryFlow',
    inputSchema: DelinquencySummaryInputSchema,
    outputSchema: DelinquencySummaryOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
