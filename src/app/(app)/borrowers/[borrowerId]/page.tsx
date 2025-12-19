
'use client';

import { useParams, useRouter } from 'next/navigation';
import { useDoc, useCollection, useFirestore, useMemoFirebase, useUser, deleteDocumentNonBlocking, updateDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase';
import { doc, collection, writeBatch, getDocs, serverTimestamp, query, where, getDocsFromCache } from 'firebase/firestore';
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
import { Input } from '@/components/ui/input';
import { DebtForm } from '@/components/debts/debt-form';
import { useIsMobile } from '@/hooks/use-mobile';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { format, differenceInDays } from 'date-fns';
import { useAuthRole } from '@/hooks/use-auth-role';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';


const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

const getMonthlyPayment = (debt: Debt) => {
  if (debt.monthlyPaymentAmount && debt.monthlyPaymentAmount > 0) {
    return debt.monthlyPaymentAmount;
  }
  if (debt.installments > 0) {
    return (debt.amount + (debt.fee || 0)) / debt.installments;
  }
  return 0;
};


const StatusBadge = ({ status }: { status: Debt['status'] }) => {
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
                  <StatusBadge status={debt.status} />
                </TableCell>
                <TableCell>{currencyFormatter.format(debt.amount)}</TableCell>
                <TableCell>{currencyFormatter.format(debt.outstandingBalance)}</TableCell>
                <TableCell>{currencyFormatter.format(getMonthlyPayment(debt))}</TableCell>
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
                  <Button 
                    size="sm" 
                    onClick={() => onOpenRepayments(debt)}
                    className="bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 text-black border-slate-400 border shadow-md hover:from-slate-300 hover:via-slate-400 hover:to-slate-500"
                  >
                    <CalendarCheck className="mr-2 h-4 w-4" />
                    返済を記録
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
                                <StatusBadge status={debt.status} />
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
                                <span>{currencyFormatter.format(getMonthlyPayment(debt))}</span>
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
                        <Button 
                            size="sm" 
                            className="w-full bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 text-black border-slate-400 border shadow-md hover:from-slate-300 hover:via-slate-400 hover:to-slate-500" 
                            onClick={() => onOpenRepayments(debt)}
                         >
                            <CalendarCheck className="mr-2 h-4 w-4" />
                            返済を記録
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

type LocalPaymentRecord = Omit<PaymentRecord, 'id'> & { isPaid: boolean; paymentDate: Date | null; };

function RepaymentDialog({
  isOpen,
  onOpenChange,
  debt,
  onSuccessfulSave,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  debt?: Debt;
  onSuccessfulSave: () => void;
}) {
  const db = useFirestore();
  const [localRecords, setLocalRecords] = useState<LocalPaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { role, isLoading: isRoleLoading } = useAuthRole();
  const canEdit = role === 'admin' || role === 'editor';
  
  const singleInstallmentAmount = useMemo(() => {
    if (!debt) return 0;
    return getMonthlyPayment(debt);
  }, [debt]);

  useEffect(() => {
    if (!isOpen || !debt || !db) return;
    
    const fetchAndSetRecords = async () => {
        setIsLoading(true);
        const recordsRef = collection(db, 'debts', debt.id, 'paymentRecords');
        
        getDocs(recordsRef).then(snapshot => {
            const existingRecordsData = snapshot.docs.map(doc => doc.data() as PaymentRecord);
            
            const allPossibleRecords: LocalPaymentRecord[] = Array.from({ length: debt.installments }, (_, i) => {
                const installmentNumber = i + 1;
                const existing = existingRecordsData.find(r => r.installmentNumber === installmentNumber);
                return {
                    installmentNumber,
                    paymentDate: existing?.paymentDate?.toDate ? existing.paymentDate.toDate() : (existing ? new Date(existing.paymentDate) : null),
                    amount: existing ? existing.amount : singleInstallmentAmount,
                    isPaid: !!existing,
                };
            });
            
            setLocalRecords(allPossibleRecords);
            setIsLoading(false);

        }).catch(error => {
            const permissionError = new FirestorePermissionError({
                path: recordsRef.path,
                operation: 'list',
            });
            errorEmitter.emit('permission-error', permissionError);
            setIsLoading(false);
        });
    };

    fetchAndSetRecords();
  }, [isOpen, debt, db, singleInstallmentAmount]);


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
  
   const handleAmountChange = (installmentNumber: number, amount: string) => {
    if (!canEdit) return;
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount)) return;
    setLocalRecords(prevRecords =>
      prevRecords.map(r =>
        r.installmentNumber === installmentNumber ? { ...r, amount: parsedAmount } : r
      )
    );
  };

  const handleSave = async () => {
    if (!debt || !db || !canEdit) return;
    setIsSaving(true);

    const batch = writeBatch(db);
    const recordsRef = collection(db, 'debts', debt.id, 'paymentRecords');
    const debtRef = doc(db, 'debts', debt.id);

    // Get existing records to delete them
    const snapshot = await getDocs(recordsRef).catch(serverError => {
        errorEmitter.emit('permission-error', new FirestorePermissionError({
            path: recordsRef.path,
            operation: 'list',
        } satisfies SecurityRuleContext));
        throw serverError; // Stop execution
    });

    snapshot.docs.forEach(docSnap => batch.delete(doc(recordsRef, docSnap.id)));

    // Prepare new records to be written
    const paidRecords = localRecords.filter(record => record.isPaid);
    let totalPaidAmount = 0;
    const newPaymentRecordsData: any[] = [];
    paidRecords.forEach(record => {
        totalPaidAmount += record.amount;
        const newRecord = {
          installmentNumber: record.installmentNumber,
          paymentDate: record.paymentDate ? new Date(record.paymentDate) : serverTimestamp(),
          amount: record.amount,
        };
        const newDocRef = doc(recordsRef);
        batch.set(newDocRef, newRecord);
        newPaymentRecordsData.push(newRecord);
    });

    // Commit batch and handle potential permission errors
    batch.commit().then(async () => {
        // This block runs ONLY if the batch commit succeeds
        const totalLoanAmount = debt.amount + (debt.fee || 0);
        const newOutstandingBalance = Math.max(0, totalLoanAmount - totalPaidAmount);
        
        const paidDates = paidRecords
          .map(r => r.paymentDate)
          .filter(d => d)
          .map(d => new Date(d!).getTime());

        const lastPaymentDate = paidDates.length > 0 ? new Date(Math.max(...paidDates)) : null;
        
        let newStatus: Debt['status'] = 'アクティブ';
        if (newOutstandingBalance <= 0) {
            newStatus = '完済';
        } else {
             const now = new Date();
             const referenceDate = lastPaymentDate ? new Date(lastPaymentDate) : new Date(debt.issueDate);
             if (differenceInDays(now, referenceDate) >= 60) {
                newStatus = '延滞';
             }
        }
        
        const updateData = {
            outstandingBalance: newOutstandingBalance,
            status: newStatus,
            lastPaymentDate: lastPaymentDate
        };

        updateDocumentNonBlocking(debtRef, updateData);

        onSuccessfulSave();
        onOpenChange(false);
    }).catch(serverError => {
        // This catches permission errors from the batch.commit()
        errorEmitter.emit('permission-error', new FirestorePermissionError({
            path: `batch write to debts/${debt.id}/paymentRecords`,
            operation: 'write', // 'write' is a general term for batch
            requestResourceData: newPaymentRecordsData
        } satisfies SecurityRuleContext));
    }).finally(() => {
        setIsSaving(false);
    });
};


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] flex flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>返済スケジュール</DialogTitle>
          <DialogDescription>各回の返済状況をチェックし、日付と金額を入力してください。</DialogDescription>
        </DialogHeader>
        {isLoading ? (
            <div className="flex-grow flex items-center justify-center">Loading...</div>
        ) : (
            <div className="flex-grow overflow-y-auto space-y-4 py-4 pr-6">
            {localRecords.map(record => {
                const { installmentNumber, isPaid, paymentDate, amount } = record;

                return (
                    <div key={installmentNumber} className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-3">
                        <Checkbox
                            id={`repayment-${installmentNumber}`}
                            checked={isPaid}
                            onCheckedChange={(checked) => handlePaidChange(installmentNumber, !!checked)}
                            disabled={!canEdit || isRoleLoading}
                        />
                        <Label htmlFor={`repayment-${installmentNumber}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                            {installmentNumber}回目の返済
                        </Label>
                        <Input
                            type="number"
                            value={amount}
                            onChange={(e) => handleAmountChange(installmentNumber, e.target.value)}
                            className="w-28"
                            disabled={!isPaid || !canEdit || isRoleLoading}
                            placeholder="金額"
                        />
                        <Popover>
                            <PopoverTrigger asChild>
                            <Button
                                variant={"outline"}
                                className={cn(
                                "w-[180px] justify-start text-left font-normal",
                                !paymentDate && "text-muted-foreground"
                                )}
                                disabled={!isPaid || !canEdit || isRoleLoading}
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
                <Button onClick={handleSave} disabled={isSaving || isLoading || isRoleLoading}>
                    {isSaving ? '保存中...' : '保存して閉じる'}
                </Button>
            )}
        </DialogFooter>
      </DialogContent>。
    </Dialog>
  );
}

export default function BorrowerDetailPage() {
  const { borrowerId } = useParams();
  const db = useFirestore();
  const { user } = useUser();
  const router = useRouter();
  const isMobile = useIsMobile();
  const { role, isLoading: isRoleLoading } = useAuthRole();
  const canEdit = role === 'admin' || role === 'editor';
  
  const [recordsVersion, setRecordsVersion] = useState(0);

  // Dialog states
  const [dialogState, setDialogState] = useState<{ open: boolean; debt?: (Partial<Debt> & { borrowerId: string }) | null }>({ open: false, debt: null });
  const [deleteDebtDialogState, setDeleteDebtDialogState] = useState<{ open: boolean; debt?: Debt }>({ open: false });
  const [deleteBorrowerDialogState, setDeleteBorrowerDialogState] = useState(false);
  const [repaymentDialogState, setRepaymentDialogState] = useState<{ open: boolean; debt?: Debt }>({ open: false });
  const [imageViewerState, setImageViewerState] = useState<{ open: boolean; url?: string }>({ open: false });


  // Memoized Firestore references
  const borrowerDocRef = useMemoFirebase(() => db && borrowerId ? doc(db, 'borrowers', borrowerId as string) : null, [db, borrowerId]);
  const debtsQuery = useMemoFirebase(() => db && borrowerId ? query(collection(db, 'debts'), where('borrowerId', '==', borrowerId)) : null, [db, borrowerId, recordsVersion]);
  const allBorrowersQuery = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);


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
    
    const totals = list.reduce((acc, d) => {
        acc.totalLoan += d.amount || 0;
        acc.outstandingBalance += d.outstandingBalance || 0;
        if (d.status === 'アクティブ' || d.status === '延滞') {
            acc.activeDebts += 1;
        }
        return acc;
    }, { 
        totalLoan: 0, 
        outstandingBalance: 0,
        activeDebts: 0
    });

    const totalRepaid = list.reduce((sum, d) => sum + (d.amount + (d.fee || 0) - d.outstandingBalance), 0);
    
    return { ...totals, totalRepaid };
  }, [debts]);


  const handleDeleteDebt = useCallback((debt?: Debt) => {
    if (!debt?.id || !db || !canEdit) return;
    
    const debtDoc = doc(db, 'debts', debt.id);
    deleteDocumentNonBlocking(debtDoc);
    
    setDeleteDebtDialogState({ open: false });
  }, [db, canEdit]);
  
  const handleDeleteBorrower = useCallback(async () => {
    if (!borrowerId || !db || !canEdit) return;
  
    const batch = writeBatch(db);
  
    try {
        const debtsCollectionRef = collection(db, 'debts');
        const q = query(debtsCollectionRef, where("borrowerId", "==", borrowerId));
        
        const debtsToDeleteSnapshot = await getDocs(q);
        
        debtsToDeleteSnapshot.forEach((doc) => {
            batch.delete(doc.ref);
        });

        if (borrowerDocRef) {
            batch.delete(borrowerDocRef);
        }
    
        await batch.commit();

        setDeleteBorrowerDialogState(false);
        router.push('/debts');

    } catch (error) {
        const permissionError = new FirestorePermissionError({
            path: `debts related to borrower/${borrowerId}`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
    }
  }, [db, borrowerId, borrowerDocRef, router, canEdit]);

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
    setRecordsVersion(v => v + 1);
  };
  
  const handleImageClick = (url: string) => {
    setImageViewerState({ open: true, url });
  };


  const isLoading = borrowerLoading || debtsLoading || allBorrowersLoading || isRoleLoading;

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
