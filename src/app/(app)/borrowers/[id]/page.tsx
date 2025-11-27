'use client';

import { useEffect, useState, useMemo } from 'react';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { useParams, notFound } from 'next/navigation';
import type { Borrower, Payment } from '@/lib/types';

import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';

export default function BorrowerDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const db = useFirestore();
  const { toast } = useToast();
  
  const docRef = useMemoFirebase(() => db && id ? doc(db, 'borrowers', id) : null, [db, id]);
  const { data: borrower, isLoading, error } = useDoc<Borrower>(docRef);

  const [paymentHistory, setPaymentHistory] = useState<Payment[]>([]);
  
  useEffect(() => {
    if (borrower) {
      setPaymentHistory(borrower.paymentHistory);
    }
  }, [borrower]);
  
  const outstandingBalance = useMemo(() => {
    if (!borrower) return 0;
    const paidAmount = paymentHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);
    return borrower.totalLoanAmount - paidAmount;
  }, [borrower, paymentHistory]);


  const togglePaymentDone = async (index: number) => {
    if (!borrower || !db || !docRef) return;
    
    const newHistory = [...paymentHistory];
    newHistory[index].done = !newHistory[index].done;
    
    setPaymentHistory(newHistory);
    
    const paidAmount = newHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);
    const newOutstandingBalance = borrower.totalLoanAmount - paidAmount;
    
    try {
        await updateDoc(docRef, {
          paymentHistory: newHistory,
          outstandingBalance: newOutstandingBalance
        });
      toast({ title: '更新完了', description: `${borrower.name}さんの返済状況を更新しました。` });
    } catch {
      toast({ variant: 'destructive', title: 'エラー', description: '更新に失敗しました。' });
      // Revert local state on failure
      const revertedHistory = [...paymentHistory];
      revertedHistory[index].done = !revertedHistory[index].done;
      setPaymentHistory(revertedHistory);
    }
  };
  
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  
  if (isLoading) {
    return (
        <>
            <PageHeader
                title={<Skeleton className="h-8 w-48" />}
                description={<div className="h-4 w-24 mt-1"><Skeleton className="h-full w-full" /></div>}
            />
            <Card>
              <CardHeader>
                <CardTitle><Skeleton className="h-6 w-32" /></CardTitle>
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
                    {[...Array(3)].map((_, i) => (
                        <TableRow key={i}>
                            <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                            <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5" /></TableCell>
                        </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
        </>
    )
  }

  if (!borrower) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title={borrower.name}
        description={`借入総額: ${currencyFormatter.format(borrower.totalLoanAmount)}`}
      />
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
                    <Checkbox
                      checked={p.done}
                      onCheckedChange={() => togglePaymentDone(i)}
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
