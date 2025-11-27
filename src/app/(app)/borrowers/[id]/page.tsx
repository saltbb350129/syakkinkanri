'use client';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { notFound, useParams } from 'next/navigation';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useMemo, useState } from 'react';
import { doc, collection, query, where, updateDoc } from 'firebase/firestore';
import { useFirestore, useDoc, useCollection, useMemoFirebase } from '@/firebase';
import { Borrower, Debt, Repayment } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Pencil } from 'lucide-react';
import { BorrowerForm } from '@/components/borrowers/borrower-form';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';

export default function BorrowerDetailPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const params = useParams();
  const id = params.id as string;
  const db = useFirestore();
  const { toast } = useToast();

  const borrowerRef = useMemoFirebase(() => doc(db, 'borrowers', id), [db, id]);
  const { data: borrower, isLoading: borrowerLoading } = useDoc<Borrower>(borrowerRef);

  const debtsQuery = useMemoFirebase(() => query(collection(db, 'debts'), where('borrowerId', '==', id)), [db, id]);
  const { data: borrowerDebts, isLoading: debtsLoading } = useCollection<Debt>(debtsQuery);
  
  const [isFormOpen, setIsFormOpen] = useState(false);

  const handleRepaymentCheck = async (debt: Debt, installmentIndex: number, isChecked: boolean) => {
    const debtRef = doc(db, 'debts', debt.id);
    const newRepayments = [...(debt.repayments || Array(debt.installments).fill({ paid: false }))];
    
    newRepayments[installmentIndex] = { ...newRepayments[installmentIndex], paid: isChecked };

    const paidCount = newRepayments.filter(r => r.paid).length;
    const installmentAmount = debt.amount / debt.installments;
    const newOutstandingBalance = debt.amount - (paidCount * installmentAmount);
    
    const newStatus = newOutstandingBalance <= 0 ? '完済' : debt.status === '完済' ? 'アクティブ' : debt.status;

    try {
      await updateDoc(debtRef, { 
        repayments: newRepayments,
        outstandingBalance: newOutstandingBalance,
        status: newStatus,
      });
      toast({
        title: '成功',
        description: `返済状況を更新しました。`,
      });
    } catch (error) {
      console.error("Failed to update repayment status:", error);
      toast({
        variant: "destructive",
        title: 'エラー',
        description: '返済状況の更新に失敗しました。',
      });
    }
  };


  if (!borrower && !borrowerLoading) {
    notFound();
  }
  
  if (borrowerLoading || debtsLoading) {
    return (
        <>
            <PageHeader
                title={<Skeleton className="h-8 w-48" />}
                description={<div className="h-4 w-24 mt-1"><Skeleton className="h-full w-full" /></div>}
            />
            <div className="grid gap-6">
                <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>借り手情報</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-4 w-1/2" />
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>借金概要</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                           <Skeleton className="h-4 w-3/4" />
                           <Skeleton className="h-4 w-1/2" />
                           <Skeleton className="h-4 w-1/3" />
                        </CardContent>
                    </Card>
                </div>
                <Card>
                  <CardHeader>
                    <CardTitle>借金一覧</CardTitle>
                    <CardDescription>この借り手に関連するすべての借金</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>借金ID</TableHead>
                          <TableHead>金額</TableHead>
                          <TableHead>未回収残高</TableHead>
                          <TableHead>ステータス</TableHead>
                          <TableHead>期日</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {[...Array(2)].map((_, i) => (
                            <TableRow key={i}>
                                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                                <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                                <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                                <TableCell><Skeleton className="h-6 w-16 rounded-full" /></TableCell>
                                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                            </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
            </div>
        </>
    )
  }

  return (
    <>
      <PageHeader
        title={borrower?.name || ''}
        description={`ID: ${borrower?.id}`}
      >
        <Button variant="outline" onClick={() => setIsFormOpen(true)}>
          <Pencil className="mr-2 h-4 w-4" />
          編集
        </Button>
      </PageHeader>
      <div className="grid gap-6">
        <div className="grid gap-4 md:grid-cols-2">
            <Card>
                <CardHeader>
                    <CardTitle>借り手情報</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                    <p><strong>借入理由:</strong> {borrower?.loanReason}</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>借金概要</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                    <p><strong>貸付総額:</strong> {currencyFormatter.format(borrower?.totalLoanAmount || 0)}</p>
                    <p><strong>未回収残高:</strong> {currencyFormatter.format(borrower?.outstandingBalance || 0)}</p>
                    <p><strong>借金件数:</strong> {borrowerDebts?.length ?? 0}</p>
                </CardContent>
            </Card>
        </div>
        
        {borrowerDebts?.map((debt) => {
            const repayments = debt.repayments || Array(debt.installments).fill({ paid: false });
            return (
            <Card key={debt.id}>
              <CardHeader>
                <CardTitle>借金: {debt.id}</CardTitle>
                <CardDescription>
                  {currencyFormatter.format(debt.amount)} @ {debt.interestRate}% for {debt.loanReason}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className='flex justify-between items-center mb-4'>
                    <div>
                        <p><strong>未回収残高:</strong> {currencyFormatter.format(debt.outstandingBalance)}</p>
                        <p><strong>ステータス:</strong> <Badge variant={debt.status === '延滞' ? 'destructive' : debt.status === '完済' ? 'default' : 'secondary'}>
                        {debt.status}
                      </Badge></p>
                    </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>回数</TableHead>
                      <TableHead>返済状況</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {repayments.map((repayment, index) => (
                      <TableRow key={index}>
                        <TableCell>第 {index + 1} / {debt.installments} 回</TableCell>
                        <TableCell>
                          <Checkbox
                            checked={repayment.paid}
                            onCheckedChange={(checked) => handleRepaymentCheck(debt, index, !!checked)}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
            )
        })}
      </div>

      {borrower && (
        <BorrowerForm
          isOpen={isFormOpen}
          setIsOpen={setIsFormOpen}
          borrower={borrower}
        />
      )}
    </>
  );
}
