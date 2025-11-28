'use client';

import { useState, useMemo } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';
import Link from 'next/link';
import { Borrower } from '@/lib/types';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button, buttonVariants } from '@/components/ui/button';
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
import { Label } from '@/components/ui/label';

export default function BorrowersPage() {
  const db = useFirestore();
  const { toast } = useToast();

  const borrowersCollection = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);
  const { data: borrowersData } = useCollection<Borrower>(borrowersCollection);
  
  const borrowers = borrowersData || [];

  const [name, setName] = useState('');
  const [deleteDialogState, setDeleteDialogState] = useState<{ open: boolean; borrower?: Borrower | null }>({ open: false, borrower: null });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !name) return;

    try {
      // Create a borrower with only a name. Other properties are removed.
      await addDoc(collection(db, 'borrowers'), {
        name,
        totalLoanAmount: 0,
        installments: 0,
        outstandingBalance: 0,
        paymentHistory: [],
        startDate: new Date().toISOString().split('T')[0],
        createdAt: serverTimestamp(),
      });

      toast({ title: '成功', description: '新しい借り手を追加しました。' });
      setName('');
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

  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

  return (
    <>
      <PageHeader title="借り手の登録と管理" description="新しい借り手を登録し、既存の借り手を管理します。" />

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>借り手登録</CardTitle>
              <CardDescription>新しい借り手の名前を入力してください。</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="borrower-name">借入者名</Label>
                  <Input id="borrower-name" type="text" placeholder="山田 太郎" value={name} onChange={e => setName(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full btn-gradient">登録</Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>借り手一覧</CardTitle>
              <CardDescription>登録済みの借り手の一覧です。</CardDescription>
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
                  {borrowers.map((b) => (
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
