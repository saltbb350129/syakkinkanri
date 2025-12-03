
'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { PlusCircle, MoreHorizontal } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import type { Debt, Borrower } from '@/lib/types';
import { collection, deleteDoc, doc, getDocs, collectionGroup, query, where } from 'firebase/firestore';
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
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthRole } from '@/hooks/use-auth-role';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


type AggregatedDebt = Partial<Debt> & {
    id?: string; // debt id
    borrowerName: string;
    borrowerId: string;
};

export default function DebtsPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();
  const { user } = useUser();
  const { role } = useAuthRole();
  const canEdit = role === 'admin' || role === 'editor';

  const borrowersQuery = useMemoFirebase(() => db && user ? collection(db, 'users', user.uid, 'borrowers') : null, [db, user]);
  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);

  const [aggregatedDebts, setAggregatedDebts] = useState<AggregatedDebt[]>([]);
  const [borrowers, setBorrowers] = useState<(Borrower & { id: string; })[]>([]);
  const [debtsLoading, setDebtsLoading] = useState(true);

  const isLoading = borrowersLoading || debtsLoading;
  
  const fetchAllData = useCallback(() => {
    if (borrowersLoading || !borrowersSnapshot || !db || !user) {
        if (!borrowersLoading) {
            setDebtsLoading(false);
        }
        return;
    }
    setDebtsLoading(true);

    const borrowersData = borrowersSnapshot.map(docSnap => ({
        id: docSnap.id,
        ...docSnap,
    }));
    setBorrowers(borrowersData);

    const borrowerMap = new Map(borrowersData.map(b => [b.id, b.name]));

    const debtsQuery = query(collectionGroup(db, 'debts'), where('userId', '==', user.uid));
    
    getDocs(debtsQuery).then(debtsSnapshot => {
      const debtsData = debtsSnapshot.docs.map(debtDoc => {
          const borrowerId = debtDoc.ref.parent.parent!.id;
          return {
              ...(debtDoc.data() as Debt),
              id: debtDoc.id,
              borrowerId: borrowerId,
              borrowerName: borrowerMap.get(borrowerId) || '不明な借り手',
          };
      });

      const borrowersWithDebts = new Set(debtsData.map(d => d.borrowerId));
      const borrowersWithoutDebts = borrowersData
          .filter(b => !borrowersWithDebts.has(b.id))
          .map(b => ({
              borrowerId: b.id,
              borrowerName: b.name,
          }));
      
      const allItems = [...debtsData, ...borrowersWithoutDebts];
      
      allItems.sort((a,b) => a.borrowerName.localeCompare(b.borrowerName));
      setAggregatedDebts(allItems);
      setDebtsLoading(false);
    }).catch(error => {
      const permissionError = new FirestorePermissionError({
          path: `debts`,
          operation: 'list',
      });
      errorEmitter.emit('permission-error', permissionError);
      setDebtsLoading(false);
    });

  }, [borrowersSnapshot, borrowersLoading, db, user]);


  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);


  const [dialogState, setDialogState] = useState<{ open: boolean; debt?: AggregatedDebt | null }>({ open: false, debt: null });
  const [deleteDialogState, setDeleteDialogState] = useState<{ open: boolean; debt?: AggregatedDebt }>({ open: false });
  
  const handleDelete = useCallback(async (debt?: AggregatedDebt) => {
    if (!debt || !debt.id || !debt.borrowerId || !db || !user || !canEdit) return;
    
    const debtDoc = doc(db, 'users', user.uid, 'borrowers', debt.borrowerId, 'debts', debt.id);
    deleteDoc(debtDoc).then(() => {
        setDeleteDialogState({ open: false });
        fetchAllData();
    }).catch(error => {
        const permissionError = new FirestorePermissionError({
            path: debtDoc.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
    });
    
  }, [db, user, canEdit, fetchAllData]);
  
  const openEditDialog = (e: React.MouseEvent, debt: AggregatedDebt) => {
    e.stopPropagation();
     if (!canEdit) return;
    setDialogState({ open: true, debt });
  }

  const openDeleteDialog = (e: React.MouseEvent, debt: AggregatedDebt) => {
    e.stopPropagation();
    if (!canEdit) return;
    setDeleteDialogState({ open: true, debt });
  }
  
  const handleDialogSave = () => {
    fetchAllData();
  }

  return (
    <>
      <PageHeader
        title="借金一覧"
        description="各借り手の個々の借金を追跡します。"
      >
        {canEdit && (
            <Button className="btn-gradient" onClick={() => setDialogState({ open: true, debt: null })}>
                <PlusCircle className="mr-2 h-4 w-4" />
                借金を追加
            </Button>
        )}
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
                {canEdit && <TableHead><span className="sr-only">アクション</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <>
                  <TableRow>
                    <TableCell colSpan={canEdit ? 6 : 5}><Skeleton className="h-8 w-full" /></TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={canEdit ? 6 : 5}><Skeleton className="h-8 w-full" /></TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={canEdit ? 6 : 5}><Skeleton className="h-8 w-full" /></TableCell>
                  </TableRow>
                </>
              ) : aggregatedDebts.length === 0 ? (
                 <TableRow>
                    <TableCell colSpan={canEdit ? 6 : 5} className="text-center text-muted-foreground">
                      まだ借金や借り手は登録されていません。
                    </TableCell>
                </TableRow>
              ) : (
                aggregatedDebts.map((item, index) => (
                    <TableRow key={`${item.borrowerId}-${item.id || index}`} className="cursor-pointer hover:bg-muted/50">
                    <TableCell className="font-medium">
                        <Link href={`/borrowers/${item.borrowerId}`} className="block w-full h-full">
                            {item.borrowerName}
                        </Link>
                    </TableCell>
                    <TableCell>
                        <Link href={`/borrowers/${item.borrowerId}`} className="block w-full h-full">
                            {item.status ? (
                                <Badge 
                                variant={item.status === '延滞' ? 'destructive' : item.status === '完済' ? 'default' : 'secondary'}
                                >
                                {item.status}
                                </Badge>
                            ) : '-'}
                        </Link>
                    </TableCell>
                    <TableCell>
                        <Link href={`/borrowers/${item.borrowerId}`} className="block w-full h-full">
                            {item.amount != null ? currencyFormatter.format(item.amount) : '-'}
                        </Link>
                    </TableCell>
                    <TableCell>
                        <Link href={`/borrowers/${item.borrowerId}`} className="block w-full h-full">
                             {item.outstandingBalance != null ? currencyFormatter.format(item.outstandingBalance) : '-'}
                        </Link>
                    </TableCell>
                    <TableCell>
                        <Link href={`/borrowers/${item.borrowerId}`} className="block w-full h-full">
                            {item.dueDate || '-'}
                        </Link>
                    </TableCell>
                    {canEdit && (
                        <TableCell className="text-right">
                        {/* 借金IDが存在する場合（つまり、実際の借金データである場合）のみメニューを表示 */}
                        {item.id && (
                            <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0" onClick={(e) => e.stopPropagation()}>
                                <span className="sr-only">メニューを開く</span>
                                <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={(e) => openEditDialog(e, item)}>編集</DropdownMenuItem>
                                <DropdownMenuItem 
                                className="text-destructive"
                                onClick={(e) => openDeleteDialog(e, item)}
                                >
                                削除
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                        </TableCell>
                    )}
                    </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <DebtForm
        isOpen={dialogState.open}
        setIsOpen={(open) => {
            if (!open) handleDialogSave(); // re-fetch on close
            setDialogState({ ...dialogState, open })
        }}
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
