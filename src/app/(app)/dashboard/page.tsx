'use client';

import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { DollarSign, Landmark, Users, AlertCircle } from 'lucide-react';
import { delinquencyAlerts } from '@/lib/data';
import { DelinquencyAnalyzer } from '@/components/dashboard/delinquency-analyzer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit, collectionGroup } from 'firebase/firestore';
import type { Borrower, Debt } from '@/lib/types';
import { useMemo } from 'react';

export default function DashboardPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();

  const borrowersCollection = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);
  const { data: borrowers } = useCollection<Borrower>(borrowersCollection);
  
  // This query was causing the permission error. Commenting it out.
  // const allDebtsQuery = useMemoFirebase(() => db ? query(collectionGroup(db, 'debts')) : null, [db]);
  // const { data: debts } = useCollection<Debt>(allDebtsQuery);
  const debtsCollection = useMemoFirebase(() => db ? collection(db, 'debts') : null, [db]);
  const { data: debts } = useCollection<Debt>(debtsCollection);

  const recentDebtsQuery = useMemoFirebase(() => db ? query(collection(db, 'debts'), orderBy('issueDate', 'desc'), limit(5)) : null, [db]);
  const { data: recentDebts } = useCollection<Debt>(recentDebtsQuery);

  const { totalLent, outstandingBalance, activeDebts, delinquentDebtsCount } = useMemo(() => {
    if (!borrowers) return { totalLent: 0, outstandingBalance: 0, activeDebts: 0, delinquentDebtsCount: 0 };
    return {
      totalLent: borrowers.reduce((acc, b) => acc + b.totalLoanAmount, 0),
      outstandingBalance: borrowers.reduce((acc, b) => acc + b.outstandingBalance, 0),
      activeDebts: borrowers.length, // Simplified to active borrowers
      delinquentDebtsCount: debts?.filter(debt => debt.status === '延滞').length || 0,
    }
  }, [borrowers, debts]);

  return (
    <>
      <PageHeader
        title="ダッシュボード"
        description="おかえりなさい！あなたの借金ポートフォリオの概要です。"
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="貸付総額"
          value={currencyFormatter.format(totalLent)}
          icon={DollarSign}
          description="全借金の元本総額です。"
        />
        <StatCard
          title="未回収残高総額"
          value={currencyFormatter.format(outstandingBalance)}
          icon={Landmark}
          description="回収予定の未回収残高総額です。"
        />
        <StatCard
          title="アクティブな借り手"
          value={`+${activeDebts}`}
          icon={Users}
          description={`${borrowers?.length || 0}人のユニークな借り手がいます。`}
        />
        <StatCard
          title="延滞した借金"
          value={`+${delinquentDebtsCount}`}
          icon={AlertCircle}
          description="支払い遅延のある借金です。"
        />
      </div>

      <div className="grid gap-6 mt-8 lg:grid-cols-3">
        <DelinquencyAnalyzer />

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>最近の借金</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>借り手</TableHead>
                  <TableHead className="text-right">金額</TableHead>
                  <TableHead>ステータス</TableHead>
                  <TableHead>実行日</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentDebts?.map((debt) => (
                  <TableRow key={debt.id}>
                    <TableCell className="font-medium">{debt.borrowerName}</TableCell>
                    <TableCell className="text-right">{currencyFormatter.format(debt.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={debt.status === '延滞' ? 'destructive' : 'secondary'}>{debt.status}</Badge>
                    </TableCell>
                    <TableCell>{debt.issueDate}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
