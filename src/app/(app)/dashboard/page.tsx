'use client';

import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { DollarSign, Landmark, Users, AlertCircle } from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, collectionGroup, getDocs, query, where } from 'firebase/firestore';
import type { Debt, Borrower, DelinquencyAlert } from '@/lib/types';
import { useMemo, useState, useEffect } from 'react';
import { isDelinquent } from '@/lib/delinquency';
import { Skeleton } from '@/components/ui/skeleton';
import { DelinquencyAnalyzer } from '@/components/dashboard/delinquency-analyzer';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

export default function DashboardPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();
  const { user } = useUser();
  
  const [stats, setStats] = useState({ totalLent: 0, outstandingBalance: 0, uniqueBorrowers: 0 });
  const [delinquentDebts, setDelinquentDebts] = useState<DelinquencyAlert[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const borrowersQuery = useMemoFirebase(() => db && user ? collection(db, 'users', user.uid, 'borrowers') : null, [db, user]);
  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);

  useEffect(() => {
    if (!db || !user || borrowersLoading) return;
    if (!borrowersSnapshot) {
      setIsLoading(false);
      return;
    }

    const fetchAllData = async () => {
      setIsLoading(true);
      const borrowerMap = new Map(borrowersSnapshot.map(doc => [doc.id, doc.name]));
      
      const debtsQuery = query(collectionGroup(db, 'debts'), where('userId', '==', user.uid));
      
      getDocs(debtsQuery).then(debtsSnapshot => {
        const allDebts = debtsSnapshot.docs.map(doc => {
            const data = doc.data() as Debt;
            const borrowerId = doc.ref.parent.parent!.id;
            return {
              ...data,
              id: doc.id,
              borrowerId: borrowerId,
              borrowerName: borrowerMap.get(borrowerId) || '不明',
            }
          }
        );

        const calculatedStats = allDebts.reduce((acc, debt) => {
          acc.totalLent += debt.amount;
          acc.outstandingBalance += debt.outstandingBalance;
          return acc;
        }, { totalLent: 0, outstandingBalance: 0 });

        setStats({
          ...calculatedStats,
          uniqueBorrowers: borrowersSnapshot.length
        });
        
        const delinquentAlerts = allDebts
          .filter(debt => debt.status === '延滞' || isDelinquent(debt))
          .map(debt => ({
              loanId: debt.id,
              borrowerName: debt.borrowerName,
              amountOverdue: debt.outstandingBalance,
              dueDate: debt.dueDate,
              contactInfo: debt.borrowerId,
          }));
        
        setDelinquentDebts(delinquentAlerts);
        setIsLoading(false);

      }).catch(error => {
        console.error("Dashboard data fetching failed:", error);
        const permissionError = new FirestorePermissionError({
            path: `debts`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        setIsLoading(false);
      });
    };

    fetchAllData();
  }, [db, user, borrowersSnapshot, borrowersLoading]);


  return (
    <>
      <PageHeader
        title="ダッシュボード"
        description="おかえりなさい！あなたの借金ポートフォリオの概要です。"
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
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
                value={currencyFormatter.format(stats.totalLent)}
                icon={DollarSign}
                description="全借金の元本総額です。"
                />
                <StatCard
                title="未回収残高総額"
                value={currencyFormatter.format(stats.outstandingBalance)}
                icon={Landmark}
                description="回収予定の未回収残高総額です。"
                />
                <StatCard
                title="アクティブな借り手"
                value={`${stats.uniqueBorrowers}人`}
                icon={Users}
                description={`${stats.uniqueBorrowers}人のユニークな借り手がいます。`}
                />
                <StatCard
                title="延滞した借金"
                value={`${delinquentDebts.length}件`}
                icon={AlertCircle}
                description="支払い遅延のある借金です。"
                />
            </>
        )}
      </div>
      <DelinquencyAnalyzer alerts={delinquentDebts} isLoading={isLoading} />
    </>
  );
}
