'use client';

import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { DollarSign, Landmark, Users, AlertCircle } from 'lucide-react';
import { DelinquencyAnalyzer } from '@/components/dashboard/delinquency-analyzer';
import { useCollection, useFirestore } from '@/firebase';
import { collection, collectionGroup, Query, DocumentData } from 'firebase/firestore';
import type { Debt, Borrower, DelinquencyAlert } from '@/lib/types';
import { useMemo, useState, useEffect } from 'react';
import { isDelinquent } from '@/lib/delinquency';
import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();
  
  const borrowersQuery = useMemo(() => db ? collection(db, 'borrowers') : null, [db]);
  const debtsQuery = useMemo(() => db ? collectionGroup(db, 'debts') : null, [db]);

  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);
  const { data: debtsSnapshot, isLoading: debtsLoading } = useCollection<Debt>(debtsQuery);

  const isLoading = borrowersLoading || debtsLoading;

  const { totalLent, outstandingBalance, activeDebts, delinquentDebtsCount, uniqueBorrowers, delinquencyAlerts } = useMemo(() => {
    if (isLoading || !debtsSnapshot || !borrowersSnapshot) {
        return { totalLent: 0, outstandingBalance: 0, activeDebts: 0, delinquentDebtsCount: 0, uniqueBorrowers: 0, delinquencyAlerts: [] };
    }
    
    const borrowerMap = new Map(borrowersSnapshot.docs.map(doc => [doc.id, doc.data()]));
    const debtsData = debtsSnapshot.docs.map(doc => ({ id: doc.id, ref: doc.ref, ...doc.data() } as Debt & { id: string, ref: DocumentData }));
    
    const borrowerIds = new Set<string>();
    let totalLent = 0;
    let outstandingBalance = 0;
    let activeDebts = 0;
    const calculatedDelinquencyAlerts: DelinquencyAlert[] = [];

    debtsData.forEach(debt => {
      totalLent += debt.amount;
      outstandingBalance += debt.outstandingBalance;

      if(debt.status === 'アクティブ') activeDebts++;
      
      const borrowerId = debt.ref?.parent.parent?.id;
      if (borrowerId) {
        borrowerIds.add(borrowerId);
      }
      
      const borrower = borrowerMap.get(borrowerId);
      const borrowerName = borrower?.name || '不明な借り手';

      if (isDelinquent(debt, borrowerName)) {
          calculatedDelinquencyAlerts.push({
            loanId: debt.id,
            borrowerName: borrowerName,
            amountOverdue: debt.outstandingBalance,
            dueDate: debt.dueDate,
            contactInfo: borrowerId || '', 
          });
      }
    });

    return { 
      totalLent,
      outstandingBalance,
      activeDebts,
      delinquentDebtsCount: calculatedDelinquencyAlerts.length,
      uniqueBorrowers: borrowerIds.size,
      delinquencyAlerts: calculatedDelinquencyAlerts
    };
  }, [debtsSnapshot, borrowersSnapshot, isLoading]);


  return (
    <>
      <PageHeader
        title="ダッシュボード"
        description="おかえりなさい！あなたの借金ポートフォリオの概要です。"
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
            <>
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
            </>
        ) : (
            <>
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
                value={`${uniqueBorrowers}人`}
                icon={Users}
                description={`${uniqueBorrowers}人のユニークな借り手がいます。`}
                />
                <StatCard
                title="延滞した借金"
                value={`${delinquentDebtsCount}件`}
                icon={AlertCircle}
                description="支払い遅延のある借金です。"
                />
            </>
        )}
      </div>

      <div className="grid gap-6 mt-8 lg:grid-cols-3">
        <DelinquencyAnalyzer alerts={delinquencyAlerts} isLoading={isLoading} />
      </div>
    </>
  );
}
