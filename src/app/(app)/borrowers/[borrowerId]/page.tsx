'use client';

import { useParams, useRouter } from 'next/navigation';
import { useDoc, useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { doc, collection, deleteDoc, writeBatch, getDocs, serverTimestamp, updateDoc, Firestore } from 'firebase/firestore';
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
import { format, differenceInDays } from 'date-fns';
import { useAuthRole } from '@/hooks/use-auth-role';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

const DesktopDebtTable = ({ debts, onEdit, onDelete, onOpenRepayments, onImageClick, canEdit }: { debts: Debt[], onEdit: (debt: Debt) => void, onDelete: (debt: Debt) => void, onOpenRepayments: (debt: Debt) => void, onImageClick: (url: string) => void, canEdit: boolean }) => (
    <Card className="mt-8">
    <CardContent className="pt-6">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ステータス</TableHead>
            <TableHead>借入額</TableHead>
            <TableHead>未返済残高</TableHead>
            <TableHead>月々の返済額</TableHead>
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
                <TableCell>{currencyFormatter.format((debt.amount + (debt.fee || 0)) / debt.installments)}</TableCell>
                <TableCell>{debt.loanReason || '-'}</TableCell>
                <TableCell>{debt.dueDate}</TableCell>
                <TableCell>
                  {debt.loanAgreementUrl ? (
                    <button onClick={() => onImageClick(debt.loanAgreementUrl!)} className="cursor-pointer">
                      <Image src={debt.loanAgreementUrl} alt="借用書" width={64} height={64} className="rounded-md object-cover" />
                    </button>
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
              <TableCell colSpan={canEdit ? 9 : 8} className="text-center">
                この借り手にはまだ借金がありません。
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
);

const MobileDebtCards = ({ debts, onEdit, onDelete, onOpenRepayments, onImageClick, canEdit }: { debts: Debt[], onEdit: (debt: Debt) => void, onDelete: (debt: Debt) => void, onOpenRepayments: (debt: Debt) => void, onImageClick: (url: string) => void, canEdit: boolean }) => (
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
                                <span>月々の返済額:</span>
                                <span>{currencyFormatter.format((debt.amount + (debt.fee || 0)) / debt.installments)}</span>
                            </div>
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
                                <button onClick={() => onImageClick(debt.loanAgreementUrl!)} className="block mt-1 cursor-pointer">
                                    <Image src={debt.loanAgreementUrl} alt="借用書" width={80} height={80} className="rounded-md object-cover" />
                                </button>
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

type LocalPaymentRecord = Omit<PaymentRecord, 'id'> & { isPaid: boolean };

// 延滞チェックロジックをここに移動
function isDelinquent(debt: Debt): boolean {
  if (debt.status === '完済') {
    return false;
  }
  
  const now = new Date();
  
  // Determine the reference date: last payment date or issue date.
  let referenceDate: Date | null = null;

  if (debt.lastPaymentDate) {
    if (typeof debt.lastPaymentDate.toDate === 'function') {
        referenceDate = debt.lastPaymentDate.toDate();
    } else {
        referenceDate = new Date(debt.lastPaymentDate);
    }
  } else {
    // If no payments have been made, use the issue date.
    referenceDate = new Date(debt.issueDate);
  }

  if (!referenceDate || isNaN(referenceDate.getTime())) {
    return false;
  }
  
  const days = differenceInDays(now, referenceDate);
  return days >= 60;
}


function RepaymentDialog({
  isOpen,
  onOpenChange,
  debt,
  userId,
  borrowerId,
  onSuccessfulSave,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  debt?: Debt;
  userId: string;
  borrowerId: string;
  onSuccessfulSave: () => void;
}) {
  const db = useFirestore();
  const [localRecords, setLocalRecords] = useState<LocalPaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { role } = useAuthRole();
  const canEdit = role === 'admin' || role === 'editor';
  
  useEffect(() => {
    if (!isOpen || !debt || !db || !userId) return;
    
    const fetchAndSetRecords = async () => {
        setIsLoading(true);
        const recordsRef = collection(db, 'users', userId, 'borrowers', borrowerId, 'debts', debt.id, 'paymentRecords');
        try {
            const snapshot = await getDocs(recordsRef);
            const existingRecords = snapshot.docs.map(doc => {
                const data = doc.data() as Omit<PaymentRecord, 'id'>;
                return {
                    installmentNumber: data.installmentNumber,
                    paymentDate: data.paymentDate?.toDate ? data.paymentDate.toDate() : new Date(data.paymentDate),
                    isPaid: true
                };
            });

            const allPossibleRecords: LocalPaymentRecord[] = Array.from({ length: debt.installments }, (_, i) => {
                const installmentNumber = i + 1;
                const existing = existingRecords.find(r => r.installmentNumber === installmentNumber);
                return existing || {
                    installmentNumber,
                    paymentDate: null,
                    isPaid: false
                };
            });
            
            setLocalRecords(allPossibleRecords);
        } catch (error) {
            const permissionError = new FirestorePermissionError({
                path: recordsRef.path,
                operation: 'list',
            });
            errorEmitter.emit('permission-error', permissionError);
        } finally {
            setIsLoading(false);
        }
    };

    fetchAndSetRecords();
  }, [isOpen, debt, userId, borrowerId, db]);


  const handlePaidChange = (installmentNumber: number, isPaid: boolean) => {
    if (!canEdit) return;
    setLocalRecords(prevRecords =>
      prevRecords.map(r =>
        r.installmentNumber === installmentNumber
          ? { ...r, isPaid, paymentDate: isPaid && !r.paymentDate ? new Date() : (isPaid ? r.paymentDate : null) }
          : r
      )
    );
  };
  
  const handleDateChange = (installmentNumber: number, date: Date | undefined) => {
    if(!canEdit || !date) return;
    setLocalRecords(prevRecords =>
        prevRecords.map(r =>
            r.installmentNumber === installmentNumber ? { ...r, paymentDate: date } : r
        )
    );
  };

  const handleSave = async () => {
    if (!debt || !db || !userId || !canEdit) return;
    setIsSaving(true);
    
    const batch = writeBatch(db);
    const recordsRef = collection(db, 'users', userId, 'borrowers', borrowerId, 'debts', debt.id, 'paymentRecords');
    const debtRef = doc(db, 'users', userId, 'borrowers', borrowerId, 'debts', debt.id);

    try {
        const snapshot = await getDocs(recordsRef);
        snapshot.docs.forEach(docSnap => batch.delete(doc(recordsRef, docSnap.id)));

        const paidRecords = localRecords.filter(record => record.isPaid);
        paidRecords.forEach(record => {
            const newDocRef = doc(recordsRef);
            batch.set(newDocRef, {
              installmentNumber: record.installmentNumber,
              paymentDate: record.paymentDate ? new Date(record.paymentDate) : serverTimestamp(),
            });
        });
        
        batch.commit().catch(error => {
            const permissionError = new FirestorePermissionError({
                path: `users/${userId}/borrowers/${borrowerId}/debts/${debt.id}/paymentRecords`,
                operation: 'write',
            });
            errorEmitter.emit('permission-error', permissionError);
        });

        const totalLoanAmount = debt.amount + (debt.fee || 0);
        const singleInstallmentAmount = totalLoanAmount / debt.installments;
        const totalPaidAmount = paidRecords.length * singleInstallmentAmount;
        const newOutstandingBalance = Math.max(0, totalLoanAmount - totalPaidAmount);
        
        const paidDates = paidRecords
          .map(r => r.paymentDate)
          .filter(d => d)
          .map(d => new Date(d!).getTime());

        const lastPaymentDate = paidDates.length > 0 ? new Date(Math.max(...paidDates)) : null;

        const debtForStatusCheck: Debt = {
            ...debt,
            outstandingBalance: newOutstandingBalance,
            lastPaymentDate: lastPaymentDate
        };
        
        let newStatus: Debt['status'] = 'アクティブ';
        if (newOutstandingBalance <= 0) {
            newStatus = '完済';
        } else if (isDelinquent(debtForStatusCheck)) {
            newStatus = '延滞';
        }
        
        const updateData = {
            outstandingBalance: newOutstandingBalance,
            status: newStatus
        };
        updateDoc(debtRef, updateData).catch(error => {
            const permissionError = new FirestorePermissionError({
                path: debtRef.path,
                operation: 'update',
                requestResourceData: updateData,
            });
            errorEmitter.emit('permission-error', permissionError);
        });

        onSuccessfulSave();
        onOpenChange(false);
    } catch (error) {
         const permissionError = new FirestorePermissionError({
            path: `users/${userId}/borrowers/${borrowerId}/debts/${debt.id}/paymentRecords`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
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
            {localRecords.map(record => {
                const { installmentNumber, isPaid, paymentDate } = record;

                return (
                    <div key={installmentNumber} className="flex items-center justify-between space-x-2">
                    <div className="flex items-center space-x-3">
                        <Checkbox
                        id={`repayment-${installmentNumber}`}
                        checked={isPaid}
                        onCheckedChange={(checked) => handlePaidChange(installmentNumber, !!checked)}
                        disabled={!canEdit}
                        />
                        <Label htmlFor={`repayment-${installmentNumber}`} className="min-w-[80px] text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                        {installmentNumber}回目の返済
                        </Label>
                    </div>
                    <Popover>
                        <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className={cn(
                            "w-[200px] justify-start text-left font-normal",
                            !paymentDate && "text-muted-foreground"
                            )}
                            disabled={!isPaid || !canEdit}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {paymentDate ? format(new Date(paymentDate), "PPP") : <span>日付を選択</span>}
                        </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                        <Calendar
                            mode="single"
                            selected={paymentDate ? new Date(paymentDate) : undefined}
                            onSelect={(date) => handleDateChange(installmentNumber, date)}
                            initialFocus
                        />
                        </PopoverContent>
                    </Popover>
                    </div>
                )
            })}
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
  const { user } = useUser();
  const router = useRouter();
  const isMobile = useIsMobile();
  const { role } = useAuthRole();
  const canEdit = role === 'admin' || role === 'editor';
  
  const [recordsVersion, setRecordsVersion] = useState(0);

  // Dialog states
  const [dialogState, setDialogState] = useState<{ open: boolean; debt?: (Partial<Debt> & { borrowerId: string }) | null }>({ open: false, debt: null });
  const [deleteDebtDialogState, setDeleteDebtDialogState] = useState<{ open: boolean; debt?: Debt }>({ open: false });
  const [deleteBorrowerDialogState, setDeleteBorrowerDialogState] = useState(false);
  const [repaymentDialogState, setRepaymentDialogState] = useState<{ open: boolean; debt?: Debt }>({ open: false });
  const [imageViewerState, setImageViewerState] = useState<{ open: boolean; url?: string }>({ open: false });


  // Memoized Firestore references
  const borrowerDocRef = useMemoFirebase(() => db && user && borrowerId ? doc(db, 'users', user.uid, 'borrowers', borrowerId as string) : null, [db, user, borrowerId]);
  const debtsQuery = useMemoFirebase(() => db && user && borrowerId ? collection(db, 'users', user.uid, 'borrowers', borrowerId as string, 'debts') : null, [db, user, borrowerId, recordsVersion]);
  const allBorrowersQuery = useMemoFirebase(() => db && user ? collection(db, 'users', user.uid, 'borrowers') : null, [db, user]);


  // Firestore data hooks
  const { data: borrower, isLoading: borrowerLoading } = useDoc<Borrower>(borrowerDocRef);
  const { data: debtsSnapshot, isLoading: debtsLoading } = useCollection<Debt>(debtsQuery);
  const { data: allBorrowersSnapshot, isLoading: allBorrowersLoading } = useCollection<Borrower>(allBorrowersQuery);

  const debts = useMemo(() => {
    if (!debtsSnapshot) return [];
    return debtsSnapshot.map(doc => ({
      id: doc.id,
      ...doc,
    })) as Debt[];
  }, [debtsSnapshot]);

  const allBorrowers = useMemo(() => {
    if (!allBorrowersSnapshot) return [];
    return allBorrowersSnapshot.map(doc => ({
      id: doc.id,
      ...doc,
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
    if (!debt?.id || !borrowerId || !db || !user || !canEdit) return;
    
    const debtDoc = doc(db, 'users', user.uid, 'borrowers', borrowerId as string, 'debts', debt.id);
    deleteDoc(debtDoc).catch(error => {
        const permissionError = new FirestorePermissionError({
            path: debtDoc.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
    });
    
    setDeleteDebtDialogState({ open: false });
  }, [db, user, borrowerId, canEdit]);
  
  const handleDeleteBorrower = useCallback(async () => {
    if (!borrowerId || !db || !user || !canEdit) return;
  
    const batch = writeBatch(db);
  
    try {
        if (debtsSnapshot) {
            for (const debtDoc of debtsSnapshot) {
                const paymentRecordsRef = collection(db, 'users', user.uid, 'borrowers', borrowerId as string, 'debts', debtDoc.id, 'paymentRecords');
                const paymentRecordsSnapshot = await getDocs(paymentRecordsRef);
                paymentRecordsSnapshot.docs.forEach(prDoc => batch.delete(prDoc.ref));
                batch.delete(doc(db, 'users', user.uid, 'borrowers', borrowerId as string, 'debts', debtDoc.id));
            }
        }
    
        if (borrowerDocRef) {
            batch.delete(borrowerDocRef);
        }
    
        batch.commit().catch(error => {
            const permissionError = new FirestorePermissionError({
                path: `users/${user.uid}/borrowers/${borrowerId} and its subcollections`,
                operation: 'delete',
            });
            errorEmitter.emit('permission-error', permissionError);
        });

        setDeleteBorrowerDialogState(false);
        router.push('/debts');

    } catch (error) {
        const permissionError = new FirestorePermissionError({
            path: `subcollections under users/${user.uid}/borrowers/${borrowerId}`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
    }
  }, [db, user, borrowerId, borrowerDocRef, debtsSnapshot, router, canEdit]);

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
  
  const handleImageClick = (url: string) => {
    setImageViewerState({ open: true, url });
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
         <Button 
            style={{
                backgroundColor: '#FF1493',
                boxShadow: '0 0 8px #FF1493, 0 0 12px #FF1493',
                color: 'white',
            }}
            onClick={() => setDeleteBorrowerDialogState(true)}>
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
            <MobileDebtCards debts={debts} onEdit={openEditDialog} onDelete={openDeleteDebtDialog} onOpenRepayments={openRepaymentsDialog} onImageClick={handleImageClick} canEdit={canEdit} />
       ) : (
            <DesktopDebtTable debts={debts} onEdit={openEditDialog} onDelete={openDeleteDebtDialog} onOpenRepayments={openRepaymentsDialog} onImageClick={handleImageClick} canEdit={canEdit} />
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
            <AlertDialogAction onClick={handleDeleteBorrower}
             style={{
                backgroundColor: '#FF1493',
                boxShadow: '0 0 8px #FF1493, 0 0 12px #FF1493',
                color: 'white',
            }}
            >
              削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <RepaymentDialog
        isOpen={repaymentDialogState.open}
        onOpenChange={(open) => setRepaymentDialogState({ ...repaymentDialogState, open })}
        debt={repaymentDialogState.debt}
        userId={user!.uid}
        borrowerId={borrowerId as string}
        onSuccessfulSave={handleRepaymentsSave}
      />
      
      <Dialog open={imageViewerState.open} onOpenChange={(open) => setImageViewerState({ ...imageViewerState, open })}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="sr-only">借用書 拡大表示</DialogTitle>
          </DialogHeader>
          {imageViewerState.url && (
            <div className="relative w-full h-[80vh]">
              <Image src={imageViewerState.url} alt="借用書 拡大表示" fill style={{ objectFit: 'contain' }} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
