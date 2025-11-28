'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { PlusCircle, MoreHorizontal } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCollection, useFirestore } from '@/firebase';
import type { Debt, Borrower } from '@/lib/types';
import { collection, deleteDoc, doc, collectionGroup, Query } from 'firebase/firestore';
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
import Link from 'next/link';

type AggregatedDebt = Debt & {
    borrowerName: string;
    borrowerId: string;
};

export default function DebtsPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();

  const [borrowersQuery, setBorrowersQuery] = useState<Query | null>(null);
  const [allDebtsQuery, setAllDebtsQuery] = useState<Query | null>(null);

  useEffect(() => {
    if (db) {
      setBorrowersQuery(collection(db, 'borrowers'));
      setAllDebtsQuery(collectionGroup(db, 'debts'));
    }
  }, [db]);
  
  const { data: borrowers } = useCollection<Borrower>(borrowersQuery);
  const { data: allDebts, isLoading: debtsLoading } = useCollection<Debt>(allDebtsQuery);

  const aggregatedDebts: AggregatedDebt[] = useMemo(() => {
    if (!allDebts || !borrowers) return [];

    const borrowerMap = new Map(borrowers.map(b => [b.id, b.name]));

    return allDebts.map(debt => {
        // The parent of a doc in a subcollection has its ID in the path
        const borrowerId = (debt as any).ref?.parent.parent?.id; 
        return {
            ...debt,
            borrowerId: borrowerId,
            borrowerName: borrowerMap.get(borrowerId) || '不明な借り手'
        }
    });
  }, [allDebts, borrowers]);


  const [dialogState, setDialogState] = useState<{ open: boolean; debt?: AggregatedDebt | null }>({ open: false, debt: null });
  const [deleteDialogState, setDeleteDialogState] = useState<{ open: boolean; debt?: AggregatedDebt }>({ open: false });
  
  const handleDelete = useCallback(async (debt?: AggregatedDebt) => {
    if (!debt || !db) return;

    const debtDoc = doc(db, 'borrowers', debt.borrowerId, 'debts', debt.id);
    await deleteDoc(debtDoc);
    setDeleteDialogState({ open: false });
  }, [db]);
  
  const openEditDialog = (e: React.MouseEvent, debt: AggregatedDebt) => {
    e.stopPropagation(); // Prevent row click from firing
    setDialogState({ open: true, debt });
  }

  const openDeleteDialog = (e: React.MouseEvent, debt: AggregatedDebt) => {
    e.stopPropagation(); // Prevent row click from firing
    setDeleteDialogState({ open: true, debt });
  }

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
              {debtsLoading ? (
                <TableRow>
                    <TableCell colSpan={6} className="text-center">読み込み中...</TableCell>
                </TableRow>
              ) : (
                aggregatedDebts.map((debt) => (
                    <TableRow key={debt.id} className="cursor-pointer hover:bg-muted/50">
                    <TableCell className="font-medium">
                        <Link href={`/borrowers/${debt.borrowerId}`} className="block w-full h-full">
                            {debt.borrowerName}
                        </Link>
                    </TableCell>
                    <TableCell>
                        <Link href={`/borrowers/${debt.borrowerId}`} className="block w-full h-full">
                            <Badge 
                            variant={debt.status === '延滞' ? 'destructive' : debt.status === '完済' ? 'default' : 'secondary'}
                            >
                            {debt.status}
                            </Badge>
                        </Link>
                    </TableCell>
                    <TableCell>
                        <Link href={`/borrowers/${debt.borrowerId}`} className="block w-full h-full">
                            {currencyFormatter.format(debt.amount)}
                        </Link>
                    </TableCell>
                    <TableCell>
                        <Link href={`/borrowers/${debt.borrowerId}`} className="block w-full h-full">
                            {currencyFormatter.format(debt.outstandingBalance)}
                        </Link>
                    </TableCell>
                    <TableCell>
                        <Link href={`/borrowers/${debt.borrowerId}`} className="block w-full h-full">
                            {debt.dueDate}
                        </Link>
                    </TableCell>
                    <TableCell className="text-right">
                        <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0" onClick={(e) => e.stopPropagation()}>
                            <span className="sr-only">メニューを開く</span>
                            <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => openEditDialog(e, debt)}>編集</DropdownMenuItem>
                            <DropdownMenuItem 
                            className="text-destructive"
                            onClick={(e) => openDeleteDialog(e, debt)}
                            >
                            削除
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                        </DropdownMenu>
                    </TableCell>
                    </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <DebtForm
        isOpen={dialogState.open}
        setIsOpen={(open) => setDialogState({ ...dialogState, open })}
        debt={dialogState.debt}
        borrowers={borrowers}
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
            <AlertDialogAction onClick={() => handleDelete(deleteDialogState.debt)} className={buttonVariants({ variant: "destructive" })}>
              削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
