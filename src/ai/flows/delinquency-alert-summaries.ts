'use server';
/**
 * @fileOverview 借金の延滞アラートを要約し、重要な延滞借金の簡潔な概要を提供します。
 *
 * - generateDelinquencySummary - 借金の延滞アラートの要約を生成する関数。
 * - DelinquencySummaryInput - generateDelinquencySummary 関数の入力タイプ。
 * - DelinquencySummaryOutput - generateDelinquencySummary 関数の戻り値のタイプ。
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DelinquencySummaryInputSchema = z.object({
  alerts: z.array(
    z.object({
      borrowerName: z.string().describe('借り手の名前。'),
      loanId: z.string().describe('借金ID。'),
      amountOverdue: z
        .number()
        .describe('延滞金額。'),
      dueDate: z.string().describe('支払い期日。'),
      contactInfo: z.string().describe('借り手の連絡先情報。'),
    })
  ).describe('最後の返済から2ヶ月以上経過した、注意が必要な借金の延滞アラートの配列。'),
});
export type DelinquencySummaryInput = z.infer<typeof DelinquencySummaryInputSchema>;

const DelinquencySummaryOutputSchema = z.object({
  summary: z
    .string()
    .describe(
      '最もリスクの高い延滞案件を1つか2つ選び、具体的なアクションを提案する簡潔な要約。例えば、「〇〇さんの返済が2ヶ月以上確認できていません。貸倒リスクを避けるため、一度連絡することをお勧めします。」のように記述する。'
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
  prompt: `あなたは優秀な債権回収コンサルタントです。
以下の「注意が必要な延滞アラート」のリストの中から、最もリスクが高いと思われる案件を1つか2つ選び出し、具体的なアクションを提案する簡潔な要約を作成してください。

延滞アラートは、最終返済日から2ヶ月以上が経過したものをリストアップしています。

要約の例:
「〇〇さん（借金ID: xxx）の返済が2ヶ月以上確認できていません。貸倒リスクを避けるため、一度連絡を取ることをお勧めします。」

# 注意が必要な延滞アラート
{{#each alerts}}
- 借り手: {{borrowerName}}, 借金ID: {{loanId}}, 未返済残高: {{amountOverdue}}円, 最終期日: {{dueDate}}
{{/each}}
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
