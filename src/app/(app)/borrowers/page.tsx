'use client';

import { PageHeader } from '@/components/shared/page-header';
import { Button, buttonVariants } from '@/components/ui/button';
import { PlusCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal } from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import type { Borrower } from '@/lib/types';
import { collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import Link from 'next/link';
import { BorrowerForm } from '@/components/borrowers/borrower-form';
import { useState } from 'react';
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

export default function BorrowersPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();
  const borrowersCollection = useMemoFirebase(() => collection(db, 'borrowers'), [db]);
  const { data: borrowers } = useCollection<Borrower>(borrowersCollection);
  const [dialogState, setDialogState] = useState<{ open: boolean; borrower?: Borrower | null }>({ open: false, borrower: null });
  const [deleteDialogState, setDeleteDialogState] = useState<{ open: boolean; borrowerId?: string }>({ open: false });

  const handleDelete = async (borrowerId?: string) => {
    if (!borrowerId) return;

    // First, delete all debts associated with the borrower
    const debtsQuery = query(collection(db, 'debts'), where('borrowerId', '==', borrowerId));
    const debtSnapshots = await getDocs(debtsQuery);
    const deletePromises = debtSnapshots.docs.map((debtDoc) => deleteDoc(debtDoc.ref));
    await Promise.all(deletePromises);

    // Then, delete the borrower
    const borrowerDoc = doc(db, 'borrowers', borrowerId);
    await deleteDoc(borrowerDoc);

    setDeleteDialogState({ open: false });
  };


  return (
    <>
      <PageHeader
        title="借り手一覧"
        description="借り手とその情報を管理します。"
      >
        <Button className="btn-gradient" onClick={() => setDialogState({ open: true, borrower: null })}>
          <PlusCircle className="mr-2 h-4 w-4" />
          借り手を追加
        </Button>
      </PageHeader>
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名前</TableHead>
                <TableHead>貸付総額</TableHead>
                <TableHead className="text-right">未回収残高</TableHead>
                <TableHead><span className="sr-only">アクション</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {borrowers?.map((borrower) => (
                <TableRow key={borrower.id}>
                  <TableCell className="font-medium">{borrower.name}</TableCell>
                  <TableCell>
                    {currencyFormatter.format(borrower.totalLoanAmount || 0)}
                  </TableCell>
                  <TableCell className="text-right">
                    {currencyFormatter.format(borrower.outstandingBalance || 0)}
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
                        <DropdownMenuItem onClick={() => setDialogState({ open: true, borrower: borrower })}>
                          借り手を編集
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href={`/borrowers/${borrower.id}`}>借金を見る</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="text-destructive"
                          onClick={() => setDeleteDialogState({ open: true, borrowerId: borrower.id })}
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
      
      <BorrowerForm
        isOpen={dialogState.open}
        setIsOpen={(open) => setDialogState({ ...dialogState, open })}
        borrower={dialogState.borrower}
      />
      
      <AlertDialog open={deleteDialogState.open} onOpenChange={(open) => setDeleteDialogState({ ...deleteDialogState, open })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>本当に削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作は元に戻せません。この借り手を削除すると、関連するすべての借金データも永久に削除されます。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleDelete(deleteDialogState.borrowerId)} className={buttonVariants({ variant: "destructive" })}>
              削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
