'use client';

import { useMemo } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { useParams } from 'next/navigation';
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

  const handlePaymentToggle = async (index: number) => {
    if (!borrowerRef || !borrower) return;

    const newPaymentHistory = [...borrower.paymentHistory];
    newPaymentHistory[index].done = !newPaymentHistory[index].done;
    
    const paidAmount = newPaymentHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);
    const newOutstandingBalance = borrower.totalLoanAmount - paidAmount;

    await updateDoc(borrowerRef, { 
      paymentHistory: newPaymentHistory,
      outstandingBalance: newOutstandingBalance 
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p>Loading...</p>
      </div>
    );
  }

  // After loading, if there's an error or no borrower, show a custom 404 message
  if (error || !borrower) {
    return (
        <div className="flex flex-col items-center justify-center h-[50vh]">
          <h2 className="text-2xl font-bold mb-2">404 - Not Found</h2>
          <p className="text-muted-foreground">指定された借り手情報が見つかりませんでした。</p>
        </div>
      );
  }

  const paymentHistory: Payment[] = borrower.paymentHistory || [];
  
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

  return (
    <>
      <PageHeader
        title={borrower.name}
        description={`借入総額: ${currencyFormatter.format(borrower.totalLoanAmount)}`}
      >
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>返済履歴</CardTitle>
          <CardDescription>
            残高: <span className="font-bold text-foreground">{currencyFormatter.format(borrower.outstandingBalance)}</span>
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
                    <Checkbox
                      checked={p.done}
                      onCheckedChange={() => handlePaymentToggle(i)}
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
