'use client';

import { useParams } from 'next/navigation';
import { useDoc, useCollection, useFirestore } from '@/firebase';
import { doc, collection, Query } from 'firebase/firestore';
import type { Borrower, Debt } from '@/lib/types';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { DollarSign, Landmark, PiggyBank, ReceiptText } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useMemo, useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

export default function BorrowerDetailPage() {
  const { borrowerId } = useParams();
  const db = useFirestore();
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

  const [borrowerDocRef, setBorrowerDocRef] = useState<any>(null);
  const [debtsQuery, setDebtsQuery] = useState<Query | null>(null);

  useEffect(() => {
    if (db && borrowerId) {
      setBorrowerDocRef(doc(db, 'borrowers', borrowerId as string));
      setDebtsQuery(collection(db, 'borrowers', borrowerId as string, 'debts'));
    }
  }, [db, borrowerId]);

  const { data: borrower, isLoading: borrowerLoading } = useDoc<Borrower>(borrowerDocRef);
  const { data: debts, isLoading: debtsLoading } = useCollection<Debt>(debtsQuery);
  
  const stats = useMemo(() => {
    if (!debts) return { totalLoan: 0, outstandingBalance: 0, totalRepaid: 0, activeDebts: 0 };
    
    const totalLoan = debts.reduce((sum, d) => sum + d.amount, 0);
    const outstandingBalance = debts.reduce((sum, d) => sum + d.outstandingBalance, 0);
    const totalRepaid = totalLoan - outstandingBalance;
    const activeDebts = debts.filter(d => d.status === 'アクティブ' || d.status === '延滞').length;

    return { totalLoan, outstandingBalance, totalRepaid, activeDebts };
  }, [debts]);

  const isLoading = borrowerLoading || debtsLoading;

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
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">
                    この借り手にはまだ借金がありません。
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
