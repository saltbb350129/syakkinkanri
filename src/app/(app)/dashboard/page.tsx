'use client';

import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { DollarSign, Landmark, Users, AlertCircle } from 'lucide-react';
import { DelinquencyAnalyzer } from '@/components/dashboard/delinquency-analyzer';
import { useCollection, useFirestore } from '@/firebase';
import { collection, collectionGroup, Query } from 'firebase/firestore';
import type { Debt } from '@/lib/types';
import { useMemo, useState, useEffect } from 'react';

export default function DashboardPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();
  const [debtsQuery, setDebtsQuery] = useState<Query | null>(null);

  useEffect(() => {
    if (db) {
      // Use collectionGroup to get all debts from all borrowers
      setDebtsQuery(collectionGroup(db, 'debts'));
    }
  }, [db]);

  const { data: debts } = useCollection<Debt>(debtsQuery);
  
  const { totalLent, outstandingBalance, activeDebts, delinquentDebts, uniqueBorrowers } = useMemo(() => {
    if (!debts) return { totalLent: 0, outstandingBalance: 0, activeDebts: 0, delinquentDebts: 0, uniqueBorrowers: 0 };
    
    const borrowerIds = new Set<string>();
    const result = debts.reduce((acc, d) => {
      acc.totalLent += d.amount;
      acc.outstandingBalance += d.outstandingBalance;
      
      // The parent of a doc in a subcollection has its ID in the path
      const borrowerId = (d as any).ref?.parent.parent?.id;
      if (borrowerId) {
        borrowerIds.add(borrowerId);
      }
      
      return acc;
    }, { totalLent: 0, outstandingBalance: 0 });

    return { 
      ...result,
      activeDebts: debts.filter(d => d.status === 'アクティブ').length,
      delinquentDebts: debts.filter(d => d.status === '延滞').length,
      uniqueBorrowers: borrowerIds.size
    };
  }, [debts]);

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
          value={`+${uniqueBorrowers}`}
          icon={Users}
          description={`${uniqueBorrowers}人のユニークな借り手がいます。`}
        />
        <StatCard
          title="延滞した借金"
          value={`+${delinquentDebts}`}
          icon={AlertCircle}
          description="支払い遅延のある借金です。"
        />
      </div>

      <div className="grid gap-6 mt-8 lg:grid-cols-3">
        <DelinquencyAnalyzer />
      </div>
    </>
  );
}
