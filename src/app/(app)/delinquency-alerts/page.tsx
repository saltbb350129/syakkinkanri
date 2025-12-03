
'use client';

import { useMemo, useState, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import type { Debt, Borrower, DelinquencyAlert } from '@/lib/types';
import { isDelinquent } from '@/lib/delinquency';

import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';

export default function DelinquencyAlertsPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();

  const borrowersQuery = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);
  const debtsQuery = useMemoFirebase(() => db ? query(collection(db, 'debts'), where('status', '!=', '完済')) : null, [db]);
  
  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);
  const { data: debtsSnapshot, isLoading: debtsLoading } = useCollection<Debt>(debtsQuery);
  
  const isLoading = borrowersLoading || debtsLoading;

  const delinquentDebts = useMemo<DelinquencyAlert[]>(() => {
    if (isLoading || !borrowersSnapshot || !debtsSnapshot) {
      return [];
    }

    const borrowerMap = new Map(borrowersSnapshot.map(doc => [doc.id, doc.name]));
    const alerts: DelinquencyAlert[] = [];
    
    debtsSnapshot.forEach(debtData => {
      if (isDelinquent(debtData)) {
        alerts.push({
          loanId: debtData.id,
          borrowerName: borrowerMap.get(debtData.borrowerId) || '不明な借り手',
          amountOverdue: debtData.outstandingBalance,
          dueDate: debtData.dueDate,
          contactInfo: debtData.borrowerId,
        });
      }
    });

    return alerts;
  }, [isLoading, borrowersSnapshot, debtsSnapshot]);

  return (
    <>
      <PageHeader
        title="延滞アラート"
        description="最後の返済日から60日以上が経過した借金の一覧です。"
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
