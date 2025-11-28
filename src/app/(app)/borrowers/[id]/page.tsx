
'use client';

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { useParams, notFound, useRouter } from 'next/navigation';
import { Borrower, Payment } from '@/lib/types';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { buttonVariants } from '@/components/ui/button';

export default function BorrowerDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const db = useFirestore();
  const { toast } = useToast();
  const router = useRouter();

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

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

  const togglePayment = async (index: number) => {
    if (!docRef) return;
    const updated = [...paymentHistory];
    updated[index].done = !updated[index].done;

    setPaymentHistory(updated);

    const outstanding = updated.filter(p => !p.done).reduce((acc, p) => acc + p.amount, 0);

    try {
      await updateDoc(docRef, {
        paymentHistory: updated,
        outstandingBalance: outstanding,
      });

      toast({ title: '更新しました' });
    } catch {
       toast({ variant: 'destructive', title: 'エラー', description: '更新に失敗しました。' });
       const reverted = [...paymentHistory];
       reverted[index].done = !reverted[index].done;
       setPaymentHistory(reverted);
    }
  };
  
  const handleDelete = async () => {
    if (!docRef) return;
    try {
        await deleteDoc(docRef);
        toast({ title: '削除しました' });
        router.push('/borrowers');
    } catch(e) {
        toast({ variant: 'destructive', title: 'エラー', description: '削除に失敗しました。'});
        setIsDeleteDialogOpen(false);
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
        </>
    )
  }

  if (error || !borrower) {
    notFound();
    return null;
  }

  return (
    <>
      <PageHeader title={borrower.name} description={`借入総額: ${currencyFormatter.format(borrower.totalLoanAmount)}`} >
         <Button
            variant="destructive"
            onClick={() => setIsDeleteDialogOpen(true)}
          >
            削除する
          </Button>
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
                <TableHead>金額</TableHead>
                <TableHead>完了</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paymentHistory.map((p, i) => (
                <TableRow key={i}>
                  <TableCell>{i + 1} / {borrower.installments} 回目</TableCell>
                  <TableCell>{currencyFormatter.format(p.amount)}</TableCell>
                  <TableCell>
                    <Checkbox
                      checked={p.done}
                      onCheckedChange={() => togglePayment(i)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>本当に削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作は元に戻せません。{borrower.name}さんのデータを完全に削除します。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className={buttonVariants({ variant: "destructive" })}>
              削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
