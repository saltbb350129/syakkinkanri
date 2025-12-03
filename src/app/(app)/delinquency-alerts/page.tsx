
'use client';

import { useMemo, useState, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, getDocs } from 'firebase/firestore';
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
  const { user } = useUser();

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

    const fetchDelinquentDebts = async () => {
      setIsLoading(true);
      const alerts: DelinquencyAlert[] = [];
      const borrowerMap = new Map(borrowersSnapshot.map(doc => [doc.id, doc.name]));

      for (const borrowerDoc of borrowersSnapshot) {
        const debtsRef = collection(db, 'users', user.uid, 'borrowers', borrowerDoc.id, 'debts');
        const debtsSnapshot = await getDocs(debtsRef);

        debtsSnapshot.forEach(debtDoc => {
          const debtData = { id: debtDoc.id, ...debtDoc.data() } as Debt;

          if (debtData.status === '完済') {
            return;
          }

          if (isDelinquent(debtData)) {
            alerts.push({
              loanId: debtData.id,
              borrowerName: borrowerMap.get(borrowerDoc.id) || '不明な借り手',
              amountOverdue: debtData.outstandingBalance,
              dueDate: debtData.dueDate,
              contactInfo: borrowerDoc.id,
            });
          }
        });
      }
      setDelinquentDebts(alerts);
      setIsLoading(false);
    };

    fetchDelinquentDebts();
  }, [db, user, borrowersSnapshot, borrowersLoading]);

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
