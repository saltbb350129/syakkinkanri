'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { PlusCircle, MoreHorizontal } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import type { Debt } from '@/lib/types';
import { collection, deleteDoc, doc } from 'firebase/firestore';
import { DebtForm } from '@/components/debts/debt-form';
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

export default function DebtsPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();
  const debtsCollection = useMemoFirebase(() => db ? collection(db, 'debts'): null, [db]);
  const { data: debts } = useCollection<Debt>(debtsCollection);

  const [dialogState, setDialogState] = useState<{ open: boolean; debt?: Debt | null }>({ open: false, debt: null });
  const [deleteDialogState, setDeleteDialogState] = useState<{ open: boolean; debtId?: string }>({ open: false });

  const handleDelete = async (debtId?: string) => {
    if (!debtId || !db) return;

    const debtDoc = doc(db, 'debts', debtId);
    await deleteDoc(debtDoc);
    setDeleteDialogState({ open: false });
  };

  return (
    <>
      <PageHeader
        title="借金一覧"
        description="各借り手の個々の借金を追跡します。"
      >
        <Button className="btn-gradient" onClick={() => setDialogState({ open: true, debt: null })}>
          <PlusCircle className="mr-2 h-4 w-4" />
          借金を追加
        </Button>
      </PageHeader>
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>借り手</TableHead>
                <TableHead>ステータス</TableHead>
                <TableHead>金額</TableHead>
                <TableHead>未回収残高</TableHead>
                <TableHead>期日</TableHead>
                <TableHead><span className="sr-only">アクション</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {debts?.map((debt) => (
                <TableRow key={debt.id}>
                  <TableCell className="font-medium">{debt.borrowerName}</TableCell>
                  <TableCell>
                    <Badge 
                      variant={debt.status === '延滞' ? 'destructive' : debt.status === '完済' ? 'default' : 'secondary'}
                    >
                      {debt.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{currencyFormatter.format(debt.amount)}</TableCell>
                  <TableCell>{currencyFormatter.format(debt.outstandingBalance)}</TableCell>
                  <TableCell>{debt.dueDate}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">メニューを開く</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setDialogState({ open: true, debt })}>編集</DropdownMenuItem>
                        <DropdownMenuItem 
                          className="text-destructive"
                          onClick={() => setDeleteDialogState({ open: true, debtId: debt.id })}
                        >
                          削除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <DebtForm
        isOpen={dialogState.open}
        setIsOpen={(open) => setDialogState({ ...dialogState, open })}
        debt={dialogState.debt}
      />

       <AlertDialog open={deleteDialogState.open} onOpenChange={(open) => setDeleteDialogState({ ...deleteDialogState, open })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>本当に削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作は元に戻せません。この借金データを永久に削除します。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleDelete(deleteDialogState.debtId)} className={buttonVariants({ variant: "destructive" })}>
              削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
