'use client';
import { notFound, useParams } from 'next/navigation';
import { useMemo, useState, useEffect } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { Borrower, Payment } from '@/lib/types';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';

export default function BorrowerDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const db = useFirestore();
  const { toast } = useToast();
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

  const borrowerRef = useMemoFirebase(() => db ? doc(db, 'borrowers', id) : null, [db, id]);
  const { data: borrower, isLoading: borrowerLoading } = useDoc<Borrower>(borrowerRef);

  const [paymentHistory, setPaymentHistory] = useState<Payment[]>([]);

  useEffect(() => {
    if (borrower) {
      setPaymentHistory(borrower.paymentHistory || []);
    }
  }, [borrower]);

  const outstandingBalance = useMemo(() => {
    if (!borrower) return 0;
    return paymentHistory.reduce(
      (acc, p) => acc - (p.done ? p.amount : 0),
      borrower.totalLoanAmount
    );
  }, [borrower, paymentHistory]);

  const handlePaymentHistoryChange = async (index: number, field: keyof Payment, value: any) => {
    const newHistory = [...paymentHistory];
    (newHistory[index] as any)[field] = value;
    setPaymentHistory(newHistory);
  };
  
  const handleUpdateBorrower = async () => {
    if (!borrowerRef) return;
    try {
      await updateDoc(borrowerRef, { 
        paymentHistory: paymentHistory,
        outstandingBalance: outstandingBalance
      });
      toast({
        title: '成功',
        description: `返済履歴が更新されました。`,
      });
    } catch (error) {
      console.error("Failed to update borrower:", error);
      toast({
        variant: "destructive",
        title: 'エラー',
        description: '更新に失敗しました。',
      });
    }
  };


  if (borrowerLoading) {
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
                            <TableCell><Skeleton className="h-8 w-24" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5" /></TableCell>
                        </TableRow>
                    ))}
                  </TableBody>
                </Table>
                 <div className="mt-4">
                    <Skeleton className="h-8 w-48" />
                </div>
                <div className="mt-4">
                    <Skeleton className="h-10 w-24" />
                </div>
              </CardContent>
            </Card>
        </>
    )
  }
  
  if (!borrower) {
    return notFound();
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
            各回の返済額を入力し、完了したらチェックを入れてください。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>回数</TableHead>
                  <TableHead>支払額</TableHead>
                  <TableHead>完了</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paymentHistory.map((payment, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-medium">{index + 1} / {borrower.installments} 回目</TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        value={payment.amount}
                        onChange={(e) => handlePaymentHistoryChange(index, 'amount', Number(e.target.value))}
                        className="w-32"
                      />
                    </TableCell>
                    <TableCell>
                      <Checkbox
                        checked={payment.done}
                        onCheckedChange={(checked) => handlePaymentHistoryChange(index, 'done', !!checked)}
                        className="h-5 w-5"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="text-right">
              <div className="text-lg font-bold">
                未回収残高: {currencyFormatter.format(outstandingBalance)}
              </div>
            </div>
             <div className="flex justify-end mt-4">
                <Button onClick={handleUpdateBorrower} className="btn-gradient">
                  更新
                </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
