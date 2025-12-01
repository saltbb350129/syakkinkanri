'use client';

import { useMemo } from 'react';
import { useCollection, useFirestore } from '@/firebase';
import { collection, collectionGroup, DocumentData } from 'firebase/firestore';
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

  const borrowersQuery = useMemo(() => db ? collection(db, 'borrowers') : null, [db]);
  const allDebtsQuery = useMemo(() => db ? collectionGroup(db, 'debts') : null, [db]);
  
  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);
  const { data: allDebtsSnapshot, isLoading: debtsLoading } = useCollection<Debt>(allDebtsQuery);

  const isLoading = borrowersLoading || debtsLoading;

  const delinquentDebts: DelinquencyAlert[] = useMemo(() => {
    if (isLoading || !borrowersSnapshot || !allDebtsSnapshot) {
      return [];
    }

    const borrowerMap = new Map(borrowersSnapshot.docs.map(doc => [doc.id, doc.data().name]));

    return allDebtsSnapshot.docs
      .map(doc => {
        const debt = { id: doc.id, ...doc.data() } as Debt;
        const borrowerId = doc.ref.parent.parent!.id;
        const borrowerName = borrowerMap.get(borrowerId) || '不明な借り手';
        
        if (isDelinquent(debt, borrowerName)) {
          return {
            loanId: debt.id,
            borrowerName: borrowerName,
            amountOverdue: debt.outstandingBalance,
            dueDate: debt.dueDate,
            contactInfo: borrowerId, // Using borrowerId to link to the page
          };
        }
        return null;
      })
      .filter((d): d is DelinquencyAlert => d !== null);
  }, [borrowersSnapshot, allDebtsSnapshot, isLoading]);

  return (
    <>
      <PageHeader
        title="延滞アラート"
        description="支払い遅延または一部支払いのあるローンを監視および管理します。"
      />
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>借り手</TableHead>
                <TableHead>延滞額</TableHead>
                <TableHead>期日</TableHead>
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
