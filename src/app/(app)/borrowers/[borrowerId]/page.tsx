'use client';

import { useParams, useRouter } from 'next/navigation';
import { useDoc, useCollection, useFirestore } from '@/firebase';
import { doc, collection, deleteDoc, writeBatch, getDocs, serverTimestamp } from 'firebase/firestore';
import type { Borrower, Debt, PaymentRecord } from '@/lib/types';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { DollarSign, Landmark, PiggyBank, ReceiptText, MoreHorizontal, CalendarCheck, CalendarIcon, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useMemo, useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { Button, buttonVariants } from '@/components/ui/button';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { DebtForm } from '@/components/debts/debt-form';
import { useIsMobile } from '@/hooks/use-mobile';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { format, addMonths } from 'date-fns';
import { useAuthRole } from '@/hooks/use-auth-role';


const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

const DesktopDebtTable = ({ debts, onEdit, onDelete, onOpenRepayments, canEdit }: { debts: Debt[], onEdit: (debt: Debt) => void, onDelete: (debt: Debt) => void, onOpenRepayments: (debt: Debt) => void, canEdit: boolean }) => (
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
            <TableHead>返済状況</TableHead>
             {canEdit && <TableHead><span className="sr-only">アクション</span></TableHead>}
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
                    <Link href={debt.loanAgreementUrl} target="_blank" rel="noopener noreferrer">
                      <Image src={debt.loanAgreementUrl} alt="借用書" width={64} height={64} className="rounded-md object-cover" />
                    </Link>
                  ) : (
                    '-'
                  )}
                </TableCell>
                 <TableCell>
                  <Button variant="outline" size="sm" onClick={() => onOpenRepayments(debt)}>
                    <CalendarCheck className="mr-2 h-4 w-4" />
                    確認
                  </Button>
                </TableCell>
                {canEdit && (
                    <TableCell className="text-right">
                        <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">メニューを開く</span>
                            <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => onEdit(debt)}>編集</DropdownMenuItem>
                            <DropdownMenuItem 
                            className="text-destructive"
                            onClick={() => onDelete(debt)}
                            >
                            削除
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                        </DropdownMenu>
                    </TableCell>
                )}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={canEdit ? 8 : 7} className="text-center">
                この借り手にはまだ借金がありません。
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
);

const MobileDebtCards = ({ debts, onEdit, onDelete, onOpenRepayments, canEdit }: { debts: Debt[], onEdit: (debt: Debt) => void, onDelete: (debt: Debt) => void, onOpenRepayments: (debt: Debt) => void, canEdit: boolean }) => (
    <div className="mt-6 space-y-4">
        {debts && debts.length > 0 ? (
            debts.map(debt => (
                <Card key={debt.id} className="w-full">
                    <CardHeader>
                        <div className="flex justify-between items-start">
                            <div>
                                <Badge variant={debt.status === '延滞' ? 'destructive' : debt.status === '完済' ? 'default' : 'secondary'}>
                                    {debt.status}
                                </Badge>
                                <CardTitle className="mt-2">{currencyFormatter.format(debt.amount)}</CardTitle>
                                <CardDescription>
                                    <span className="text-destructive font-medium">{currencyFormatter.format(debt.outstandingBalance)}</span>
                                    {' '}未返済
                                </CardDescription>
                            </div>
                           {canEdit && (
                             <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" className="h-8 w-8 p-0">
                                    <span className="sr-only">メニューを開く</span>
                                    <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => onEdit(debt)}>編集</DropdownMenuItem>
                                    <DropdownMenuItem 
                                        className="text-destructive"
                                        onClick={() => onDelete(debt)}
                                    >
                                        削除
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                           )}
                        </div>
                    </CardHeader>
                    <CardContent>
                         <div className="space-y-2 text-sm text-muted-foreground">
                            <div className="flex justify-between">
                                <span>借入理由:</span>
                                <span>{debt.loanReason || '-'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>最終期日:</span>
                                <span>{debt.dueDate}</span>
                            </div>
                         </div>
                         {debt.loanAgreementUrl && (
                            <div className="mt-4">
                                <span className="text-sm text-muted-foreground">借用書:</span>
                                <Link href={debt.loanAgreementUrl} target="_blank" rel="noopener noreferrer" className="block mt-1">
                                    <Image src={debt.loanAgreementUrl} alt="借用書" width={80} height={80} className="rounded-md object-cover" />
                                </Link>
                            </div>
                         )}
                    </CardContent>
                     <CardFooter>
                        <Button variant="outline" size="sm" className="w-full" onClick={() => onOpenRepayments(debt)}>
                            <CalendarCheck className="mr-2 h-4 w-4" />
                            返済状況を確認
                        </Button>
                    </CardFooter>
                </Card>
            ))
        ) : (
             <Card className="mt-6">
                <CardContent className="pt-6">
                    <p className="text-center text-muted-foreground">この借り手にはまだ借金がありません。</p>
                </CardContent>
            </Card>
        )}
    </div>
);

type LocalPaymentRecord = {
    id?: string; // Document ID from Firestore
    installmentNumber: number;
    paymentDate: Date | null;
    isPaid: boolean;
};

function RepaymentDialog({
  isOpen,
  onOpenChange,
  debt,
  borrowerId,
  onSuccessfulSave,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  debt?: Debt;
  borrowerId: string;
  onSuccessfulSave: () => void;
}) {
  const db = useFirestore();
  const [localRecords, setLocalRecords] = useState<LocalPaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { role } = useAuthRole();
  const canEdit = role === 'admin' || role === 'editor';

  const generateInstallmentDates = (issueDateStr: string, installments: number): Date[] => {
    const issueDate = new Date(issueDateStr);
    return Array.from({ length: installments }, (_, i) => addMonths(issueDate, i + 1));
  };
  
  useEffect(() => {
    if (!isOpen || !debt || !db) return;
    
    const fetchRecords = async () => {
        setIsLoading(true);
        const recordsRef = collection(db, 'borrowers', borrowerId, 'debts', debt.id, 'paymentRecords');
        const snapshot = await getDocs(recordsRef);
        const existingRecords = new Map(snapshot.docs.map(doc => {
            const data = doc.data() as PaymentRecord;
            // Ensure data.paymentDate is converted from Firestore Timestamp to JS Date
            const paymentDate = data.paymentDate?.toDate ? data.paymentDate.toDate() : new Date(data.paymentDate);
            return [data.installmentNumber, { ...data, id: doc.id, paymentDate }];
        }));
        
        const allRecords: LocalPaymentRecord[] = Array.from({ length: debt.installments }, (_, index) => {
            const installmentNumber = index + 1;
            const existing = existingRecords.get(installmentNumber);
            return {
                id: existing?.id,
                installmentNumber: installmentNumber,
                isPaid: !!existing,
                paymentDate: existing?.paymentDate || null,
            };
        });
        
        setLocalRecords(allRecords);
        setIsLoading(false);
    };

    fetchRecords();
  }, [isOpen, debt, borrowerId, db]);


  const handlePaidChange = (index: number, isPaid: boolean) => {
    if (!canEdit) return;
    const updatedRecords = [...localRecords];
    const currentRecord = updatedRecords[index];
    
    updatedRecords[index] = {
      ...currentRecord,
      isPaid: isPaid,
      paymentDate: isPaid ? (currentRecord.paymentDate || new Date()) : null,
    };
    setLocalRecords(updatedRecords);
  };
  
  const handleDateChange = (index: number, date: Date | undefined) => {
    if(!date || !canEdit) return;
    const updatedRecords = [...localRecords];
    updatedRecords[index] = { ...updatedRecords[index], paymentDate: date };
    setLocalRecords(updatedRecords);
  };

  const handleSave = async () => {
    if (!debt || !db || !canEdit) return;
    setIsSaving(true);
    
    const batch = writeBatch(db);
    const recordsRef = collection(db, 'borrowers', borrowerId, 'debts', debt.id, 'paymentRecords');

    // Create a map of existing records on Firestore for quick lookup
    const snapshot = await getDocs(recordsRef);
    const existingRecordsOnDb = new Map(snapshot.docs.map(doc => [doc.data().installmentNumber, doc.id]));

    for (const record of localRecords) {
        const existingDocId = existingRecordsOnDb.get(record.installmentNumber);

        if (record.isPaid && !existingDocId) { // New payment to be recorded
            const newDocRef = doc(recordsRef);
            batch.set(newDocRef, {
                installmentNumber: record.installmentNumber,
                paymentDate: record.paymentDate || serverTimestamp(),
            });
        } else if (!record.isPaid && existingDocId) { // Existing payment to be deleted
            const docRef = doc(recordsRef, existingDocId);
            batch.delete(docRef);
        } else if (record.isPaid && existingDocId) { // Existing payment date might have changed
            const docRef = doc(recordsRef, existingDocId);
            batch.update(docRef, { paymentDate: record.paymentDate });
        }
    }
    
    try {
        await batch.commit();
        onSuccessfulSave(); // Notify parent to refetch data
        onOpenChange(false);
    } catch (error) {
        console.error("Failed to save repayments:", error);
    } finally {
        setIsSaving(false);
    }
  };


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>返済スケジュール</DialogTitle>
          <DialogDescription>各回の返済状況をチェックし、日付を入力してください。</DialogDescription>
        </DialogHeader>
        {isLoading ? (
            <div className="flex-grow flex items-center justify-center">Loading...</div>
        ) : (
            <div className="flex-grow overflow-y-auto space-y-4 py-4 pr-6">
            {localRecords.map((record, index) => (
                <div key={index} className="flex items-center justify-between space-x-2">
                <div className="flex items-center space-x-3">
                    <Checkbox
                    id={`repayment-${index}`}
                    checked={record.isPaid}
                    onCheckedChange={(checked) => handlePaidChange(index, !!checked)}
                    disabled={!canEdit}
                    />
                    <Label htmlFor={`repayment-${index}`} className="min-w-[80px] text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    {index + 1}回目の返済
                    </Label>
                </div>
                <Popover>
                    <PopoverTrigger asChild>
                    <Button
                        variant={"outline"}
                        className={cn(
                        "w-[200px] justify-start text-left font-normal",
                        !record.paymentDate && "text-muted-foreground"
                        )}
                        disabled={!record.isPaid || !canEdit}
                    >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {record.paymentDate ? format(record.paymentDate, "PPP") : <span>日付を選択</span>}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                    <Calendar
                        mode="single"
                        selected={record.paymentDate || undefined}
                        onSelect={(date) => handleDateChange(index, date)}
                        initialFocus
                    />
                    </PopoverContent>
                </Popover>
                </div>
            ))}
            </div>
        )}
        <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>キャンセル</Button>
            {canEdit && (
                <Button onClick={handleSave} disabled={isSaving || isLoading}>
                    {isSaving ? '保存中...' : '保存して閉じる'}
                </Button>
            )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


export default function BorrowerDetailPage() {
  const { borrowerId } = useParams();
  const db = useFirestore();
  const router = useRouter();
  const isMobile = useIsIsMobile();
  const { role } = useAuthRole();
  const canEdit = role === 'admin' || role === 'editor';
  
  // State to force re-fetching of payment records
  const [recordsVersion, setRecordsVersion] = useState(0);

  // Dialog states
  const [dialogState, setDialogState] = useState<{ open: boolean; debt?: (Partial<Debt> & { borrowerId: string }) | null }>({ open: false, debt: null });
  const [deleteDebtDialogState, setDeleteDebtDialogState] = useState<{ open: boolean; debt?: Debt }>({ open: false });
  const [deleteBorrowerDialogState, setDeleteBorrowerDialogState] = useState(false);
  const [repaymentDialogState, setRepaymentDialogState] = useState<{ open: boolean; debt?: Debt }>({ open: false });

  // Memoized Firestore references
  const borrowerDocRef = useMemo(() => db && borrowerId ? doc(db, 'borrowers', borrowerId as string) : null, [db, borrowerId]);
  const debtsQuery = useMemo(() => db && borrowerId ? collection(db, 'borrowers', borrowerId as string, 'debts') : null, [db, borrowerId, recordsVersion]); // Add recordsVersion dependency
  const allBorrowersQuery = useMemo(() => db ? collection(db, 'borrowers') : null, [db]);


  // Firestore data hooks
  const { data: borrower, isLoading: borrowerLoading } = useDoc<Borrower>(borrowerDocRef);
  const { data: debtsSnapshot, isLoading: debtsLoading } = useCollection<Debt>(debtsQuery);
  const { data: allBorrowersSnapshot, isLoading: allBorrowersLoading } = useCollection<Borrower>(allBorrowersQuery);

  const debts = useMemo(() => {
    if (!debtsSnapshot) return [];
    return debtsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as Debt[];
  }, [debtsSnapshot]);

  const allBorrowers = useMemo(() => {
    if (!allBorrowersSnapshot) return [];
    return allBorrowersSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as (Borrower & { id: string })[];
  }, [allBorrowersSnapshot]);


  const stats = useMemo(() => {
    const list = Array.isArray(debts) ? debts : [];
    if (!list || list.length === 0) return { totalLoan: 0, outstandingBalance: 0, totalRepaid: 0, activeDebts: 0 };
    
    return list.reduce((acc, d) => {
        acc.totalLoan += d.amount || 0;
        acc.outstandingBalance += d.outstandingBalance || 0;
        if (d.status === 'アクティブ' || d.status === '延滞') {
            acc.activeDebts += 1;
        }
        return acc;
    }, { 
        totalLoan: 0, 
        outstandingBalance: 0,
        totalRepaid: 0, // This will be calculated after reduction
        activeDebts: 0
    });
  }, [debts]);

  const totalRepaid = useMemo(() => {
    const list = Array.isArray(debts) ? debts : [];
    const totalLoan = list.reduce((sum, d) => sum + (d.amount || 0), 0);
    const outstandingBalance = list.reduce((sum, d) => sum + (d.outstandingBalance || 0), 0);
    return totalLoan - outstandingBalance;
  }, [debts]);


  const handleDeleteDebt = useCallback(async (debt?: Debt) => {
    if (!debt?.id || !borrowerId || !db || !canEdit) return;
    
    const debtDoc = doc(db, 'borrowers', borrowerId as string, 'debts', debt.id);
    await deleteDoc(debtDoc);
    
    setDeleteDebtDialogState({ open: false });
  }, [db, borrowerId, canEdit]);
  
  const handleDeleteBorrower = useCallback(async () => {
    if (!borrowerId || !db || !canEdit) return;
  
    const batch = writeBatch(db);
  
    // 1. Delete all subcollections (debts and their subcollections)
    if (debtsSnapshot) {
      for (const debtDoc of debtsSnapshot.docs) {
         // Also delete paymentRecords sub-subcollection
        const paymentRecordsRef = collection(db, 'borrowers', borrowerId as string, 'debts', debtDoc.id, 'paymentRecords');
        const paymentRecordsSnapshot = await getDocs(paymentRecordsRef);
        paymentRecordsSnapshot.docs.forEach(prDoc => batch.delete(prDoc.ref));

        batch.delete(debtDoc.ref);
      }
    }
  
    // 2. Delete the main borrower document
    if (borrowerDocRef) {
      batch.delete(borrowerDocRef);
    }
  
    await batch.commit();
    setDeleteBorrowerDialogState(false);
    router.push('/debts');
  }, [db, borrowerId, borrowerDocRef, debtsSnapshot, router, canEdit]);

  const openEditDialog = (debt: Debt) => {
    if (!canEdit) return;
    setDialogState({ open: true, debt: { ...debt, borrowerId: borrowerId as string } });
  }

  const openDeleteDebtDialog = (debt: Debt) => {
    if (!canEdit) return;
    setDeleteDebtDialogState({ open: true, debt });
  }

  const openRepaymentsDialog = (debt: Debt) => {
    setRepaymentDialogState({ open: true, debt });
  }
  
  const handleRepaymentsSave = () => {
    // Increment version to trigger refetch in useCollection
    setRecordsVersion(v => v + 1);
  };


  const isLoading = borrowerLoading || debtsLoading || allBorrowersLoading;

  if (isLoading) {
    return (
      <>
        <PageHeader
          title={<Skeleton className="h-9 w-48" />}
          description={<Skeleton className="h-5 w-64 mt-2" />}
        >
        </PageHeader>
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
      >
       {canEdit && (
         <Button variant="destructive" onClick={() => setDeleteBorrowerDialogState(true)}>
            <Trash2 className="mr-2 h-4 w-4" />
            借り手を削除
          </Button>
       )}
      </PageHeader>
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
          value={currencyFormatter.format(totalRepaid)}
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

       { isMobile ? (
            <MobileDebtCards debts={debts} onEdit={openEditDialog} onDelete={openDeleteDebtDialog} onOpenRepayments={openRepaymentsDialog} canEdit={canEdit} />
       ) : (
            <DesktopDebtTable debts={debts} onEdit={openEditDialog} onDelete={openDeleteDebtDialog} onOpenRepayments={openRepaymentsDialog} canEdit={canEdit} />
       )}

      <DebtForm
        isOpen={dialogState.open}
        setIsOpen={(open) => setDialogState({ ...dialogState, open })}
        debt={dialogState.debt}
        borrowers={allBorrowers}
      />

       <AlertDialog open={deleteDebtDialogState.open} onOpenChange={(open) => setDeleteDebtDialogState({ ...deleteDebtDialogState, open })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>本当に削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作は元に戻せません。この借金データを永久に削除します。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleDeleteDebt(deleteDebtDialogState.debt)} className={buttonVariants({ variant: "destructive" })}>
              削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteBorrowerDialogState} onOpenChange={setDeleteBorrowerDialogState}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>本当にこの借り手を削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作は元に戻せません。{borrower?.name}さんに関連する全ての借金データが永久に削除されます。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteBorrower} className={buttonVariants({ variant: "destructive" })}>
              削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <RepaymentDialog
        isOpen={repaymentDialogState.open}
        onOpenChange={(open) => setRepaymentDialogState({ ...repaymentDialogState, open })}
        debt={repaymentDialogState.debt}
        borrowerId={borrowerId as string}
        onSuccessfulSave={handleRepaymentsSave}
      />
    </>
  );
}
