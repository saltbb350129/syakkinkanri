'use client';

import { useParams } from 'next/navigation';
import { useDoc, useCollection, useFirestore } from '@/firebase';
import { doc, collection, deleteDoc, Query } from 'firebase/firestore';
import type { Borrower, Debt } from '@/lib/types';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { DollarSign, Landmark, PiggyBank, ReceiptText, MoreHorizontal, File as FileIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useMemo, useEffect, useState, useCallback } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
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
import { DebtForm } from '@/components/debts/debt-form';

export default function BorrowerDetailPage() {
  const { borrowerId } = useParams();
  const db = useFirestore();
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

  // State for Firestore queries
  const [borrowerDocRef, setBorrowerDocRef] = useState<any>(null);
  const [debtsQuery, setDebtsQuery] = useState<Query | null>(null);
  const [allBorrowersQuery, setAllBorrowersQuery] = useState<Query | null>(null);

  // Dialog states
  const [dialogState, setDialogState] = useState<{ open: boolean; debt?: (Partial<Debt> & { borrowerId: string }) | null }>({ open: false, debt: null });
  const [deleteDialogState, setDeleteDialogState] = useState<{ open: boolean; debt?: Debt }>({ open: false });

  useEffect(() => {
    if (db && borrowerId) {
      setBorrowerDocRef(doc(db, 'borrowers', borrowerId as string));
      setDebtsQuery(collection(db, 'borrowers', borrowerId as string, 'debts'));
      setAllBorrowersQuery(collection(db, 'borrowers')); // For the DebtForm
    }
  }, [db, borrowerId]);

  // Firestore data hooks
  const { data: borrower, isLoading: borrowerLoading } = useDoc<Borrower>(borrowerDocRef);
  const { data: debts, isLoading: debtsLoading } = useCollection<Debt>(debtsQuery);
  const { data: allBorrowers, isLoading: allBorrowersLoading } = useCollection<Borrower>(allBorrowersQuery);

  const stats = useMemo(() => {
    if (!debts) return { totalLoan: 0, outstandingBalance: 0, totalRepaid: 0, activeDebts: 0 };
    
    const totalLoan = debts.reduce((sum, d) => sum + d.amount, 0);
    const outstandingBalance = debts.reduce((sum, d) => sum + d.outstandingBalance, 0);
    const totalRepaid = totalLoan - outstandingBalance;
    const activeDebts = debts.filter(d => d.status === 'アクティブ' || d.status === '延滞').length;

    return { totalLoan, outstandingBalance, totalRepaid, activeDebts };
  }, [debts]);

  const handleDelete = useCallback(async (debt?: Debt) => {
    if (!debt?.id || !borrowerId || !db) return;
    
    const debtDoc = doc(db, 'borrowers', borrowerId as string, 'debts', debt.id);
    await deleteDoc(debtDoc);
    
    setDeleteDialogState({ open: false });
  }, [db, borrowerId]);
  
  const openEditDialog = (debt: Debt) => {
    setDialogState({ open: true, debt: { ...debt, borrowerId: borrowerId as string } });
  }

  const openDeleteDialog = (debt: Debt) => {
    setDeleteDialogState({ open: true, debt });
  }

  const isLoading = borrowerLoading || debtsLoading || allBorrowersLoading;

  if (isLoading) {
    return (
      <>
        <PageHeader
          title={<Skeleton className="h-9 w-48" />}
          description={<Skeleton className="h-5 w-64 mt-2" />}
        />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard title="総借入額" value={<Skeleton className="h-7 w-32" />} icon={DollarSign} description="この借り手の借入元本総額" />
          <StatCard title="未返済残高" value={<Skeleton className="h-7 w-32" />} icon={Landmark} description="返済が必要な残高の合計" />
          <StatCard title="返済済み総額" value={<Skeleton className="h-7 w-32" />} icon={PiggyBank} description="これまでに返済された総額" />
          <StatCard title="アクティブな借金" value={<Skeleton className="h-7 w-12" />} icon={ReceiptText} description="現在返済中の借金の数" />
        </div>
         <Card className="mt-8">
          <CardContent className="pt-6">
             <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </CardContent>
        </Card>
      </>
    );
  }
  
  return (
    <>
      <PageHeader
        title={borrower?.name || '借り手が見つかりません'}
        description={`${borrower?.name || 'この借り手'}の借金と返済状況の概要です。`}
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="総借入額"
          value={currencyFormatter.format(stats.totalLoan)}
          icon={DollarSign}
          description="この借り手の借入元本総額"
        />
        <StatCard
          title="未返済残高"
          value={currencyFormatter.format(stats.outstandingBalance)}
          icon={Landmark}
          description="返済が必要な残高の合計"
        />
        <StatCard
          title="返済済み総額"
          value={currencyFormatter.format(stats.totalRepaid)}
          icon={PiggyBank}
          description="これまでに返済された総額"
        />
        <StatCard
          title="アクティブな借金"
          value={`${stats.activeDebts}件`}
          icon={ReceiptText}
          description="現在返済中の借金の数"
        />
      </div>

       <Card className="mt-8">
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ステータス</TableHead>
                <TableHead>借入額</TableHead>
                <TableHead>未返済残高</TableHead>
                <TableHead>借入理由</TableHead>
                <TableHead>最終期日</TableHead>
                <TableHead>借用書</TableHead>
                <TableHead><span className="sr-only">アクション</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {debts && debts.length > 0 ? (
                debts.map((debt) => (
                  <TableRow key={debt.id}>
                    <TableCell>
                      <Badge variant={debt.status === '延滞' ? 'destructive' : debt.status === '完済' ? 'default' : 'secondary'}>
                        {debt.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{currencyFormatter.format(debt.amount)}</TableCell>
                    <TableCell>{currencyFormatter.format(debt.outstandingBalance)}</TableCell>
                    <TableCell>{debt.loanReason || '-'}</TableCell>
                    <TableCell>{debt.dueDate}</TableCell>
                    <TableCell>
                      {debt.loanAgreementUrl ? (
                        <a href={debt.loanAgreementUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">
                           <FileIcon className="h-5 w-5" />
                        </a>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                        <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">メニューを開く</span>
                            <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEditDialog(debt)}>編集</DropdownMenuItem>
                            <DropdownMenuItem 
                            className="text-destructive"
                            onClick={() => openDeleteDialog(debt)}
                            >
                            削除
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                        </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="text-center">
                    この借り手にはまだ借金がありません。
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <DebtForm
        isOpen={dialogState.open}
        setIsOpen={(open) => setDialogState({ ...dialogState, open })}
        debt={dialogState.debt}
        borrowers={allBorrowers}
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
