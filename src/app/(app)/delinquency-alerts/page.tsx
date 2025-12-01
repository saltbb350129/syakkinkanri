
'use client';

import { useMemo } from 'react';
import { useCollection, useFirestore } from '@/firebase';
import { collection, collectionGroup } from 'firebase/firestore';
import type { Debt, Borrower, DelinquencyAlert, PaymentRecord } from '@/lib/types';
import { isDelinquent } from '@/lib/delinquency';
import { fromUnixTime } from 'date-fns';

import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';

export default function DelinquencyAlertsPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();

  const borrowersQuery = useMemo(() => db ? collection(db, 'borrowers') : null, [db]);
  const allDebtsQuery = useMemo(() => db ? collectionGroup(db, 'debts') : null, [db]);
  const paymentRecordsQuery = useMemo(() => db ? collectionGroup(db, 'paymentRecords') : null, [db]);

  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);
  const { data: allDebtsSnapshot, isLoading: debtsLoading } = useCollection<Debt>(allDebtsQuery);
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


  const delinquentDebts: DelinquencyAlert[] = useMemo(() => {
    if (isLoading || !borrowersSnapshot || !allDebtsSnapshot) {
      return [];
    }

    const borrowerMap = new Map(borrowersSnapshot.docs.map(doc => [doc.id, doc.data().name]));

    return allDebtsSnapshot.docs
      .map(doc => {
        const debtData = { id: doc.id, ...doc.data() } as Debt;
        const borrowerId = doc.ref.parent.parent!.id;
        const borrowerName = borrowerMap.get(borrowerId) || '不明な借り手';
        
        if (debtData.status === '完済') {
          return null;
        }

        const lastPayment = lastPaymentMap.get(debtData.id);

        const debtWithLastPayment = {
            ...debtData,
            lastPaymentDate: lastPayment,
        } as Debt;

        if (isDelinquent(debtWithLastPayment)) {
          return {
            loanId: debtData.id,
            borrowerName: borrowerName,
            amountOverdue: debtData.outstandingBalance,
            dueDate: debtData.dueDate,
            contactInfo: borrowerId, 
          };
        }
        return null;
      })
      .filter((d): d is DelinquencyAlert => d !== null);
  }, [borrowersSnapshot, allDebtsSnapshot, isLoading, lastPaymentMap]);

  return (
    <>
      <PageHeader
        title="延滞アラート"
        description="最終返済日から60日以上が経過した借金の一覧です。"
      />
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>借り手</TableHead>
                <TableHead>延滞額</TableHead>
                <TableHead>最終期日</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <>
                  <TableRow>
                    <TableCell colSpan={3}><Skeleton className="h-8 w-full" /></TableCell>
                  </TableRow>
                   <TableRow>
                    <TableCell colSpan={3}><Skeleton className="h-8 w-full" /></TableCell>
                  </TableRow>
                </>
              ) : delinquentDebts.length > 0 ? (
                delinquentDebts.map((alert) => (
                  <TableRow key={alert.loanId}>
                    <TableCell className="font-medium">
                      <Link href={`/borrowers/${alert.contactInfo}`} className="text-primary hover:underline">
                        {alert.borrowerName}
                      </Link>
                    </TableCell>
                    <TableCell className="text-destructive font-medium">
                      {currencyFormatter.format(alert.amountOverdue)}
                    </TableCell>
                    <TableCell>{alert.dueDate}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground">
                    延滞中の借金はありません。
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
