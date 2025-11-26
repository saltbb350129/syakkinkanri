'use client';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { debts, borrowers } from '@/lib/data';
import { notFound } from 'next/navigation';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export default function BorrowerDetailPage({ params }: { params: { id: string } }) {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const borrower = borrowers.find(b => b.id === params.id);
  const borrowerDebts = debts.filter(l => l.borrowerId === params.id);

  if (!borrower) {
    notFound();
  }
  
  const totalLent = borrowerDebts.reduce((acc, debt) => acc + debt.amount, 0);
  const outstandingBalance = borrowerDebts.reduce((acc, debt) => acc + debt.outstandingBalance, 0);

  return (
    <>
      <PageHeader
        title={borrower.name}
        description={`ID: ${borrower.id}`}
      />
      <div className="grid gap-6">
        <div className="grid gap-4 md:grid-cols-2">
            <Card>
                <CardHeader>
                    <CardTitle>借り手情報</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                    <p><strong>メール:</strong> {borrower.email}</p>
                    <p><strong>電話番号:</strong> {borrower.phone}</p>
                    <p><strong>借入理由:</strong> {borrower.loanReason}</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>借金概要</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                    <p><strong>貸付総額:</strong> {currencyFormatter.format(totalLent)}</p>
                    <p><strong>未回収残高:</strong> {currencyFormatter.format(outstandingBalance)}</p>
                    <p><strong>借金件数:</strong> {borrowerDebts.length}</p>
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
                {borrowerDebts.map((debt) => (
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
