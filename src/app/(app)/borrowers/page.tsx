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
import { Trash2, CalendarIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';

export default function BorrowersPage() {
  const db = useFirestore();
  const { toast } = useToast();

  const borrowersCollection = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);
  const { data: borrowersData } = useCollection<Borrower>(borrowersCollection);
  
  const borrowers = borrowersData || [];

  const [name, setName] = useState('');
  const [totalLoanAmount, setTotalLoanAmount] = useState(0);
  const [installments, setInstallments] = useState(1);
  const [startDate, setStartDate] = useState<Date | undefined>(new Date());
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
    if (!db || !name || !startDate) return;

    const outstandingBalance = totalLoanAmount - paymentHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);

    try {
      await addDoc(collection(db, 'borrowers'), {
        name,
        totalLoanAmount,
        installments,
        outstandingBalance,
        paymentHistory,
        startDate: format(startDate, 'yyyy-MM-dd'),
        createdAt: serverTimestamp(),
      });

      toast({ title: '成功', description: '新しい借り手を追加しました。' });

      setName('');
      setTotalLoanAmount(0);
      setInstallments(1);
      setStartDate(new Date());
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
                <div className="space-y-2">
                  <Label htmlFor="borrower-name">借入者名</Label>
                  <Input id="borrower-name" type="text" placeholder="山田 太郎" value={name} onChange={e => setName(e.target.value)} required />
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="loan-amount">借入総額</Label>
                  <Input id="loan-amount" type="number" placeholder="50000" value={totalLoanAmount} onChange={e => setTotalLoanAmount(Number(e.target.value))} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="start-date">開始日</Label>
                   <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !startDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {startDate ? format(startDate, "PPP") : <span>日付を選択</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={startDate}
                        onSelect={setStartDate}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="installments">返済回数</Label>
                  <Input id="installments" type="number" placeholder="12" value={installments} onChange={e => setInstallments(Number(e.target.value))} min={1} required />
                </div>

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

    