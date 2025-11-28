'use client';

import { useMemo } from 'react';
import { doc } from 'firebase/firestore';
import { useParams, notFound } from 'next/navigation';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';

import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import type { Borrower, Payment } from '@/lib/types';

export default function BorrowerDetailPage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const db = useFirestore();

  const borrowerRef = useMemoFirebase(() => {
    if (!db || !id) return null;
    return doc(db, 'borrowers', id);
  }, [db, id]);

  const { data: borrower, isLoading, error } = useDoc<Borrower>(borrowerRef);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p>Loading...</p>
      </div>
    );
  }

  // After loading, if there's an error or no borrower, show 404
  if (error || !borrower) {
    notFound();
  }

  const paymentHistory: Payment[] = borrower.paymentHistory || [];
  
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

  // Calculate outstanding balance on the client
  const paidAmount = paymentHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);
  const outstandingBalance = borrower.totalLoanAmount - paidAmount;

  return (
    <>
      <PageHeader
        title={borrower.name}
        description={`借入総額: ${currencyFormatter.format(borrower.totalLoanAmount)}`}
      >
        {/* Editing and deletion will be implemented in a separate client component */}
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>返済履歴</CardTitle>
          <CardDescription>
            残高: <span className="font-bold text-foreground">{currencyFormatter.format(outstandingBalance)}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>回数</TableHead>
                <TableHead>支払額</TableHead>
                <TableHead>完了</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paymentHistory.map((p, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{i + 1} / {borrower.installments} 回目</TableCell>
                  <TableCell>{currencyFormatter.format(p.amount)}</TableCell>
                  <TableCell>
                    {/* Checkbox interaction needs to be handled on the client */}
                    <Checkbox
                      checked={p.done}
                      disabled // For now, checkbox is disabled. Will be enabled with editing functionality.
                      className="h-5 w-5"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
