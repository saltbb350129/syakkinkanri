'use client';

import { useState, useEffect, useMemo } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import Link from 'next/link';
import type { Borrower, Payment } from '@/lib/types';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function BorrowersPage() {
  const db = useFirestore();
  const { toast } = useToast();

  const borrowersCollection = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);
  const { data: borrowers } = useCollection<Borrower>(borrowersCollection);

  const [name, setName] = useState('');
  const [totalLoanAmount, setTotalLoanAmount] = useState(0);
  const [installments, setInstallments] = useState(1);
  const [paymentHistory, setPaymentHistory] = useState<Payment[]>([]);

  useEffect(() => {
    if (installments > 0) {
        const newHistory = Array.from({ length: installments }, (_, i) => paymentHistory[i] || { amount: 0, done: false });
        setPaymentHistory(newHistory);
    } else {
        setPaymentHistory([]);
    }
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

  const remainingBalance = useMemo(() => {
    return paymentHistory.reduce((acc, p) => acc + (p.done ? p.amount : 0), totalLoanAmount);
  }, [paymentHistory, totalLoanAmount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;

    try {
      await addDoc(collection(db, 'borrowers'), {
        name,
        totalLoanAmount,
        installments,
        outstandingBalance: remainingBalance,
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
      toast({ variant: 'destructive', title: 'エラー', description: '借り手の登録に失敗しました。' });
    }
  };
  
  const togglePaymentDoneForBorrower = async (borrower: Borrower, index: number) => {
    if (!db) return;
    const newHistory = [...borrower.paymentHistory];
    newHistory[index].done = !newHistory[index].done;
    const remaining = newHistory.reduce((acc, p) => acc + (p.done ? p.amount : 0), borrower.totalLoanAmount);
    try {
      await updateDoc(doc(db, "borrowers", borrower.id), {
        paymentHistory: newHistory,
        outstandingBalance: remaining
      });
       toast({ title: '更新完了', description: `${borrower.name}さんの返済状況を更新しました。` });
    } catch { 
        toast({ variant: 'destructive', title: 'エラー', description: '更新に失敗しました。' });
    }
  };
  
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

                <div>
                  <h4 className="font-semibold text-sm mb-2">返済履歴（各回社長指定）</h4>
                  <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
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
                </div>

                <div className="font-bold pt-2">残高: {currencyFormatter.format(remainingBalance)}</div>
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
                            <TableHead className="text-right">残高</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {borrowers?.map(b => (
                            <TableRow key={b.id}>
                                <TableCell className="font-medium">
                                    <Link href={`/borrowers/${b.id}`} className="underline hover:text-primary">
                                        {b.name}
                                    </Link>
                                </TableCell>
                                <TableCell>{currencyFormatter.format(b.totalLoanAmount)}</TableCell>
                                <TableCell className="text-right">{currencyFormatter.format(b.outstandingBalance)}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
             </CardContent>
           </Card>
        </div>
      </div>
    </>
  );
}
