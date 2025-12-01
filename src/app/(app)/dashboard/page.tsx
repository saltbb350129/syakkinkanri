
'use client';

import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { DollarSign, Landmark, Users, AlertCircle } from 'lucide-react';
import { useCollection, useFirestore } from '@/firebase';
import { collection, collectionGroup, Query, DocumentData } from 'firebase/firestore';
import type { Debt, Borrower, PaymentRecord } from '@/lib/types';
import { useMemo } from 'react';
import { isDelinquent } from '@/lib/delinquency';
import { Skeleton } from '@/components/ui/skeleton';
import { fromUnixTime } from 'date-fns';

export default function DashboardPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();
  
  const borrowersQuery = useMemo(() => db ? collection(db, 'borrowers') : null, [db]);
  const debtsQuery = useMemo(() => db ? collectionGroup(db, 'debts') : null, [db]);
  const paymentRecordsQuery = useMemo(() => db ? collectionGroup(db, 'paymentRecords') : null, [db]);


  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);
  const { data: debtsSnapshot, isLoading: debtsLoading } = useCollection<Debt>(debtsQuery);
  const { data: paymentRecordsSnapshot, isLoading: paymentRecordsLoading } = useCollection<PaymentRecord>(paymentRecordsQuery);

  const isLoading = borrowersLoading || debtsLoading || paymentRecordsLoading;

  const lastPaymentMap = useMemo(() => {
    if (!paymentRecordsSnapshot) return new Map<string, Date>();
  
    const map = new Map<string, Date>();
  
    paymentRecordsSnapshot.docs.forEach(doc => {
      const data = doc.data();
      let paymentDate: Date | null = null;
      
      if (data.paymentDate?.seconds) {
        paymentDate = fromUnixTime(data.paymentDate.seconds);
      } else if (data.paymentDate) {
        try {
            paymentDate = new Date(data.paymentDate);
            if(isNaN(paymentDate.getTime())) paymentDate = null;
        } catch (e) {
            paymentDate = null;
        }
      }

      if (!paymentDate) return;
  
      const debtId = doc.ref.parent.parent?.id;
  
      if (!debtId) return;
  
      const existingDate = map.get(debtId);
      if (!existingDate || paymentDate > existingDate) {
        map.set(debtId, paymentDate);
      }
    });
  
    return map;
  }, [paymentRecordsSnapshot]);


  const { totalLent, outstandingBalance, activeDebts, delinquentDebtsCount, uniqueBorrowers } = useMemo(() => {
    if (isLoading || !debtsSnapshot || !borrowersSnapshot) {
        return { totalLent: 0, outstandingBalance: 0, activeDebts: 0, delinquentDebtsCount: 0, uniqueBorrowers: 0 };
    }
    
    const debtsData = debtsSnapshot.docs.map(doc => ({ id: doc.id, ref: doc.ref, ...doc.data() } as Debt & { id: string, ref: DocumentData }));
    
    const borrowerIds = new Set<string>();
    let totalLent = 0;
    let outstandingBalance = 0;
    let activeDebts = 0;

    debtsData.forEach(debt => {
      totalLent += debt.amount;
      outstandingBalance += debt.outstandingBalance;

      if(debt.status === 'アクティブ' || debt.status === '延滞') activeDebts++;
      
      const borrowerId = debt.ref?.parent.parent?.id;
      if (borrowerId) {
        borrowerIds.add(borrowerId);
      }
    });

    const delinquentCount = debtsSnapshot.docs.filter(doc => {
      const debtData = doc.data() as Debt;
      const debtId = doc.id;
  
      if (debtData.status === '完済') {
        return false;
      }

      const lastPayment = lastPaymentMap.get(debtId);
  
      const debtWithLastPayment = {
        ...debtData,
        lastPaymentDate: lastPayment
      } as Debt;
  
      return isDelinquent(debtWithLastPayment);
    }).length;

    return { 
      totalLent,
      outstandingBalance,
      activeDebts,
      delinquentDebtsCount: delinquentCount,
      uniqueBorrowers: borrowerIds.size,
    };
  }, [debtsSnapshot, borrowersSnapshot, isLoading, lastPaymentMap]);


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
    </>
  );
}
