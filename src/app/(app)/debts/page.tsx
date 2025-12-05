
'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { PlusCircle, MoreHorizontal, Download } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCollection, useFirestore, useMemoFirebase, useUser, deleteDocumentNonBlocking } from '@/firebase';
import type { Debt, Borrower, PaymentRecord } from '@/lib/types';
import { collection, doc, query, getDocs } from 'firebase/firestore';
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
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';


type AggregatedDebt = Partial<Debt> & {
    id?: string; // debt id
    borrowerName: string;
    borrowerId: string;
};

const StatusBadge = ({ status }: { status: Debt['status'] | undefined }) => {
  if (!status) return <span>-</span>;
  
  if (status === '延滞') {
    return (
      <Badge
        style={{
          backgroundColor: '#FF1493',
          color: 'white',
          boxShadow: '0 0 5px #FF1493, 0 0 8px #FF1493',
          border: '1px solid #FF1493'
        }}
      >
        {status}
      </Badge>
    );
  }
  if (status === '完済') {
    return (
      <Badge
       style={{
          background: 'linear-gradient(to bottom right, #FFD700, #F0E68C)',
          color: '#3A3A3A',
          border: '1px solid #DAA520'
        }}
      >
        {status}
      </Badge>
    );
  }
  return <Badge variant="secondary">{status}</Badge>;
};


export default function DebtsPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();
  const { role, isLoading: isRoleLoading } = useAuthRole();
  const canEdit = role === 'admin' || role === 'editor';
  const router = useRouter();

  const borrowersQuery = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);
  const debtsQuery = useMemoFirebase(() => db ? collection(db, 'debts') : null, [db]);

  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);
  const { data: debtsSnapshot, isLoading: debtsLoading } = useCollection<Debt>(debtsQuery);
  
  const [isDownloadingCsv, setIsDownloadingCsv] = useState(false);
  const [dialogState, setDialogState] = useState<{ open: boolean; debt?: AggregatedDebt | null }>({ open: false, debt: null });
  const [deleteDialogState, setDeleteDialogState] = useState<{ open: boolean; debt?: AggregatedDebt }>({ open: false });

  const isLoading = borrowersLoading || debtsLoading || isRoleLoading;

  const aggregatedDebts = useMemo(() => {
    if (isLoading || !borrowersSnapshot) {
      return [];
    }
  
    const borrowerMap = new Map(borrowersSnapshot.map(b => [b.id, b.name]));
  
    const debtsData = debtsSnapshot?.map(debtDoc => {
      return {
        ...debtDoc,
        id: debtDoc.id,
        borrowerName: borrowerMap.get(debtDoc.borrowerId) || '不明な借り手',
      };
    }) || [];
  
    const borrowersWithDebts = new Set(debtsData.map(d => d.borrowerId));
    const borrowersWithoutDebts = borrowersSnapshot
      .filter(b => !borrowersWithDebts.has(b.id))
      .map(b => ({
        borrowerId: b.id,
        borrowerName: b.name,
      }));
  
    const allItems = [...debtsData, ...borrowersWithoutDebts];
    allItems.sort((a, b) => a.borrowerName.localeCompare(b.borrowerName));
    
    return allItems;
  }, [borrowersSnapshot, debtsSnapshot, isLoading]);

  const borrowers = useMemo(() => {
     if (!borrowersSnapshot) return [];
     return borrowersSnapshot.map(doc => ({ id: doc.id, ...doc }));
  }, [borrowersSnapshot]);


  const handleDelete = useCallback((debt?: AggregatedDebt) => {
    if (!debt || !debt.id || !debt.borrowerId || !db || !canEdit) return;
    
    const debtDoc = doc(db, 'debts', debt.id);
    deleteDocumentNonBlocking(debtDoc);
    
    setDeleteDialogState({ open: false });
  }, [db, canEdit]);
  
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

  const handleDownloadCsv = async () => {
    if (!db || !debtsSnapshot || !borrowersSnapshot) return;

    setIsDownloadingCsv(true);

    try {
      const borrowerMap = new Map(borrowersSnapshot.map(b => [b.id, b.name]));
      // Add BOM for Excel to recognize UTF-8
      let csvContent = "\uFEFF";
      const headers = ["借り手名", "借入額(元金)", "借入理由", "分割回数", "返済日", "返済額"];
      csvContent += headers.join(",") + "\r\n";

      for (const debt of debtsSnapshot) {
        const paymentRecordsRef = collection(db, 'debts', debt.id, 'paymentRecords');
        const paymentRecordsSnapshot = await getDocs(paymentRecordsRef);

        if (paymentRecordsSnapshot.empty) continue;

        paymentRecordsSnapshot.forEach(recordDoc => {
          const record = recordDoc.data() as PaymentRecord;
          const borrowerName = borrowerMap.get(debt.borrowerId) || '不明';
          
          let paymentDate = '';
          if (record.paymentDate) {
              const date = record.paymentDate.toDate ? record.paymentDate.toDate() : new Date(record.paymentDate);
              paymentDate = format(date, 'yyyy-MM-dd');
          }

          // Wrap fields containing commas or quotes in double quotes
          const escapeCsvField = (field: any) => `"${String(field || '').replace(/"/g, '""')}"`;

          const row = [
            escapeCsvField(borrowerName),
            debt.amount,
            escapeCsvField(debt.loanReason),
            debt.installments,
            paymentDate,
            record.amount,
          ];
          csvContent += row.join(",") + "\r\n";
        });
      }
      
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      const formattedDate = format(new Date(), 'yyyyMMdd');
      link.setAttribute("download", `payment_records_${formattedDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

    } catch (e) {
      console.error("CSV download failed:", e);
      // You might want to show a toast message to the user here
    } finally {
      setIsDownloadingCsv(false);
    }
  };
  

  return (
    <>
      <PageHeader
        title="借金一覧"
        description="各借り手の個々の借金を追跡します。"
      >
        <div className="flex items-center gap-2">
            <Button onClick={handleDownloadCsv} variant="outline" disabled={isDownloadingCsv}>
                <Download className="mr-2 h-4 w-4" />
                {isDownloadingCsv ? '生成中...' : 'CSVダウンロード'}
            </Button>
            {canEdit && (
                <Button className="btn-gradient" onClick={() => setDialogState({ open: true, debt: null })}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    借金を追加
                </Button>
            )}
        </div>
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
                    <TableRow 
                      key={`${item.borrowerId}-${item.id || index}`}
                    >
                      <TableCell className="font-medium">
                        <Link href={`/borrowers/${item.borrowerId}`} className="block hover:underline">
                          {item.borrowerName}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link href={`/borrowers/${item.borrowerId}`} className="block">
                           <StatusBadge status={item.status as Debt['status'] | undefined} />
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link href={`/borrowers/${item.borrowerId}`} className="block">
                          {item.amount != null ? currencyFormatter.format(item.amount) : '-'}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link href={`/borrowers/${item.borrowerId}`} className="block">
                          {item.outstandingBalance != null ? currencyFormatter.format(item.outstandingBalance) : '-'}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link href={`/borrowers/${item.borrowerId}`} className="block">
                          {item.dueDate || '-'}
                        </Link>
                      </TableCell>
                      {canEdit && (
                        <TableCell className="text-right">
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

    