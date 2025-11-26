'use server';
/**
 * @fileOverview Summarizes loan delinquency alerts to provide a concise overview of critical overdue loans.
 *
 * - generateDelinquencySummary - A function that generates a summary of loan delinquency alerts.
 * - DelinquencySummaryInput - The input type for the generateDelinquencySummary function.
 * - DelinquencySummaryOutput - The return type for the generateDelinquencySummary function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DelinquencySummaryInputSchema = z.object({
  alerts: z.array(
    z.object({
      borrowerName: z.string().describe('The name of the borrower.'),
      loanId: z.string().describe('The ID of the loan.'),
      amountOverdue: z
        .number()
        .describe('The amount of money that is overdue.'),
      dueDate: z.string().describe('The due date of the missed payment.'),
      contactInfo: z.string().describe('Borrower contact information.'),
    })
  ).describe('An array of loan delinquency alerts.'),
});
export type DelinquencySummaryInput = z.infer<typeof DelinquencySummaryInputSchema>;

const DelinquencySummaryOutputSchema = z.object({
  summary: z
    .string()
    .describe(
      'A concise summary of the most critical overdue loans, including the borrower names, loan IDs, amounts overdue, and potential impact.'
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
  prompt: `You are a loan monitoring system that will take in loan delinquency alerts, and output a short summary.

  The summary should include the borrower name, loan IDs and amounts that are overdue.

  Delinquency Alerts: {{alerts}}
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
