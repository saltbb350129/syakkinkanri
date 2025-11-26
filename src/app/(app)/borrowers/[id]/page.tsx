'use client';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { notFound, useParams } from 'next/navigation';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useMemo } from 'react';
import { doc, collection, query, where } from 'firebase/firestore';
import { useFirestore, useDoc, useCollection } from '@/firebase';
import { Borrower, Debt } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

export default function BorrowerDetailPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const params = useParams();
  const id = params.id as string;
  const db = useFirestore();

  const borrowerRef = useMemo(() => doc(db, 'borrowers', id), [db, id]);
  const { data: borrower, loading: borrowerLoading } = useDoc<Borrower>(borrowerRef);

  const debtsQuery = useMemo(() => query(collection(db, 'debts'), where('borrowerId', '==', id)), [db, id]);
  const { data: borrowerDebts, loading: debtsLoading } = useCollection<Debt>(debtsQuery);

  if (!borrower && !borrowerLoading) {
    notFound();
  }

  const totalLent = useMemo(() => borrowerDebts?.reduce((acc, debt) => acc + debt.amount, 0) ?? 0, [borrowerDebts]);
  const outstandingBalance = useMemo(() => borrowerDebts?.reduce((acc, debt) => acc + debt.outstandingBalance, 0) ?? 0, [borrowerDebts]);

  if (borrowerLoading || debtsLoading) {
    return (
        <>
            <PageHeader
                title={<Skeleton className="h-8 w-48" />}
                description={<Skeleton className="h-4 w-24" />}
            />
            <div className="grid gap-6">
                <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>借り手情報</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-4 w-1/2" />
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>借金概要</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                           <Skeleton className="h-4 w-3/4" />
                           <Skeleton className="h-4 w-1/2" />
                           <Skeleton className="h-4 w-1/3" />
                        </CardContent>
                    </Card>
                </div>
                <Card>
                  <CardHeader>
                    <CardTitle>借金一覧</CardTitle>
                    <CardDescription>この借り手に関連するすべての借金</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>借金ID</TableHead>
                          <TableHead>金額</TableHead>
                          <TableHead>未回収残高</TableHead>
                          <TableHead>ステータス</TableHead>
                          <TableHead>期日</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {[...Array(2)].map((_, i) => (
                            <TableRow key={i}>
                                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                                <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                                <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                                <TableCell><Skeleton className="h-6 w-16 rounded-full" /></TableCell>
                                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                            </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
            </div>
        </>
    )
  }

  return (
    <>
      <PageHeader
        title={borrower?.name || ''}
        description={`ID: ${borrower?.id}`}
      />
      <div className="grid gap-6">
        <div className="grid gap-4 md:grid-cols-2">
            <Card>
                <CardHeader>
                    <CardTitle>借り手情報</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                    <p><strong>借入理由:</strong> {borrower?.loanReason}</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>借金概要</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                    <p><strong>貸付総額:</strong> {currencyFormatter.format(totalLent)}</p>
                    <p><strong>未回収残高:</strong> {currencyFormatter.format(outstandingBalance)}</p>
                    <p><strong>借金件数:</strong> {borrowerDebts?.length ?? 0}</p>
                </CardContent>
            </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>借金一覧</CardTitle>
            <CardDescription>この借り手に関連するすべての借金</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>借金ID</TableHead>
                  <TableHead>金額</TableHead>
                  <TableHead>未回収残高</TableHead>
                  <TableHead>ステータス</TableHead>
                  <TableHead>期日</TableHead>
                  <TableHead>理由</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {borrowerDebts?.map((debt) => (
                  <TableRow key={debt.id}>
                    <TableCell>{debt.id}</TableCell>
                    <TableCell>{currencyFormatter.format(debt.amount)}</TableCell>
                    <TableCell>{currencyFormatter.format(debt.outstandingBalance)}</TableCell>
                    <TableCell>
                      <Badge variant={debt.status === '延滞' ? 'destructive' : debt.status === '完済' ? 'default' : 'secondary'}>
                        {debt.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{debt.dueDate}</TableCell>
                    <TableCell>{debt.loanReason}</TableCell>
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
