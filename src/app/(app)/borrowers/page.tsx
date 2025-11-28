'use client';

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';
import Link from 'next/link';
import { Borrower, Payment } from '@/lib/types';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button, buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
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
import { Trash2 } from 'lucide-react';

export default function BorrowersPage() {
  const db = useFirestore();
  const { toast } = useToast();

  const borrowersCollection = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);
  const { data: borrowersData } = useCollection<Borrower>(borrowersCollection);
  
  const borrowers = borrowersData || [];

  const [name, setName] = useState('');
  const [totalLoanAmount, setTotalLoanAmount] = useState(0);
  const [installments, setInstallments] = useState(1);
  const [paymentHistory, setPaymentHistory] = useState<Payment[]>([]);

  const [deleteDialogState, setDeleteDialogState] = useState<{ open: boolean; borrower?: Borrower | null }>({ open: false, borrower: null });

  useEffect(() => {
    if (installments > 0) {
      const hist = Array.from({ length: installments }, (_, i) => paymentHistory[i] || { amount: 0, done: false });
      setPaymentHistory(hist);
    } else {
      setPaymentHistory([]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [installments]);

  const updatePayment = (index: number, amount: number) => {
    const newHistory = [...paymentHistory];
    newHistory[index].amount = amount;
    setPaymentHistory(newHistory);
  };

  const togglePaymentDone = (index: number) => {
    const newHistory = [...paymentHistory];
    newHistory[index].done = !newHistory[index].done;
    setPaymentHistory(newHistory);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !name) return;

    const outstandingBalance = totalLoanAmount - paymentHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);

    try {
      await addDoc(collection(db, 'borrowers'), {
        name,
        totalLoanAmount,
        installments,
        outstandingBalance,
        paymentHistory,
        createdAt: serverTimestamp(),
      });

      toast({ title: '成功', description: '新しい借り手を追加しました。' });

      setName('');
      setTotalLoanAmount(0);
      setInstallments(1);
      setPaymentHistory([]);

    } catch (err) {
      console.error(err);
      toast({ variant: 'destructive', title: 'エラー', description: '登録に失敗しました。' });
    }
  };
  
  const handleDelete = async (borrowerId?: string) => {
    if (!borrowerId || !db) return;
    try {
      await deleteDoc(doc(db, 'borrowers', borrowerId));
      toast({ title: '削除完了', description: '借り手情報を削除しました。' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'エラー', description: '削除に失敗しました。' });
    } finally {
        setDeleteDialogState({ open: false, borrower: null });
    }
  };

  const remainingBalance = useMemo(() => {
    const paidAmount = paymentHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);
    return totalLoanAmount - paidAmount;
  }, [paymentHistory, totalLoanAmount]);


  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

  return (
    <>
      <PageHeader title="借り手の登録と管理" description="新しい借り手を登録し、既存の借り手の返済状況を管理します。" />

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>借入登録</CardTitle>
              <CardDescription>新しい借り手の情報を入力してください。</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <Input type="text" placeholder="借入者名" value={name} onChange={e => setName(e.target.value)} required />
                <Input type="number" placeholder="借入総額" value={totalLoanAmount} onChange={e => setTotalLoanAmount(Number(e.target.value))} required />
                <Input type="number" placeholder="返済回数" value={installments} onChange={e => setInstallments(Number(e.target.value))} min={1} required />

                <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                  <h4 className="font-semibold text-sm mb-2">返済履歴（各回社長指定）</h4>
                  {paymentHistory.map((p, i) => (
                    <div key={i} className="flex items-center space-x-2">
                      <span className="text-sm w-12">{i + 1}回目:</span>
                      <Input type="number" placeholder="支払額" value={p.amount} onChange={e => updatePayment(i, Number(e.target.value))} className="h-8 w-28" />
                      <label className="flex items-center space-x-2 text-sm">
                        <Checkbox checked={p.done} onCheckedChange={() => togglePaymentDone(i)} />
                        <span>完了</span>
                      </label>
                    </div>
                  ))}
                </div>

                <div className="font-bold pt-2">
                  残高: {currencyFormatter.format(remainingBalance)}
                </div>

                <Button type="submit" className="w-full btn-gradient">登録</Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>借入管理</CardTitle>
              <CardDescription>既存の借り手の一覧と返済状況です。</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>名前</TableHead>
                    <TableHead>借入総額</TableHead>
                    <TableHead>残高</TableHead>
                    <TableHead className="text-right">アクション</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {borrowers?.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-medium">
                        <Link href={`/borrowers/${b.id}`} className="underline hover:text-primary">
                          {b.name}
                        </Link>
                      </TableCell>
                      <TableCell>{currencyFormatter.format(b.totalLoanAmount)}</TableCell>
                      <TableCell>{currencyFormatter.format(b.outstandingBalance)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => setDeleteDialogState({ open: true, borrower: b})}>
                            <Trash2 className="h-4 w-4 text-destructive"/>
                            <span className="sr-only">削除</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
      <AlertDialog open={deleteDialogState.open} onOpenChange={(open) => setDeleteDialogState({ open, borrower: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>本当に削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作は元に戻せません。{deleteDialogState.borrower?.name}さんのデータを完全に削除します。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleDelete(deleteDialogState.borrower?.id)} className={buttonVariants({ variant: "destructive" })}>
              削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
