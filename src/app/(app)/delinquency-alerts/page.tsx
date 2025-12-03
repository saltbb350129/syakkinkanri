
'use client';

import { useMemo, useState, useEffect } from 'react';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, collectionGroup, getDocs, query, where } from 'firebase/firestore';
import type { Debt, Borrower, DelinquencyAlert } from '@/lib/types';
import { isDelinquent } from '@/lib/delinquency';

import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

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

    const fetchDelinquentDebts = () => {
      setIsLoading(true);
      const borrowerMap = new Map(borrowersSnapshot.map(doc => [doc.id, doc.name]));
      
      const debtsQuery = query(collectionGroup(db, 'debts'), where('userId', '==', user.uid));
      
      getDocs(debtsQuery).then(debtsSnapshot => {
        const alerts: DelinquencyAlert[] = [];
        debtsSnapshot.forEach(debtDoc => {
          const debtData = { id: debtDoc.id, ...debtDoc.data() } as Debt;
          const borrowerId = debtDoc.ref.parent.parent!.id;

          if (debtData.status !== '完済' && isDelinquent(debtData)) {
            alerts.push({
              loanId: debtData.id,
              borrowerName: borrowerMap.get(borrowerId) || '不明な借り手',
              amountOverdue: debtData.outstandingBalance,
              dueDate: debtData.dueDate,
              contactInfo: borrowerId,
            });
          }
        });

        setDelinquentDebts(alerts);
        setIsLoading(false);
      }).catch(error => {
        console.error("Delinquency alerts fetching failed:", error);
        const permissionError = new FirestorePermissionError({
            path: `debts`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        setIsLoading(false);
      });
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
