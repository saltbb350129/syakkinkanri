'use client';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { loans, borrowers } from '@/lib/data';
import { notFound } from 'next/navigation';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export default function BorrowerDetailPage({ params }: { params: { id: string } }) {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const borrower = borrowers.find(b => b.id === params.id);
  const borrowerLoans = loans.filter(l => l.borrowerId === params.id);

  if (!borrower) {
    notFound();
  }
  
  const totalLent = borrowerLoans.reduce((acc, loan) => acc + loan.amount, 0);
  const outstandingBalance = borrowerLoans.reduce((acc, loan) => acc + loan.outstandingBalance, 0);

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
                    <CardTitle>ローン概要</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                    <p><strong>貸付総額:</strong> {currencyFormatter.format(totalLent)}</p>
                    <p><strong>未回収残高:</strong> {currencyFormatter.format(outstandingBalance)}</p>
                    <p><strong>ローン件数:</strong> {borrowerLoans.length}</p>
                </CardContent>
            </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>ローン一覧</CardTitle>
            <CardDescription>この借り手に関連するすべてのローン</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ローンID</TableHead>
                  <TableHead>金額</TableHead>
                  <TableHead>未回収残高</TableHead>
                  <TableHead>ステータス</TableHead>
                  <TableHead>期日</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {borrowerLoans.map((loan) => (
                  <TableRow key={loan.id}>
                    <TableCell>{loan.id}</TableCell>
                    <TableCell>{currencyFormatter.format(loan.amount)}</TableCell>
                    <TableCell>{currencyFormatter.format(loan.outstandingBalance)}</TableCell>
                    <TableCell>
                      <Badge variant={loan.status === '延滞' ? 'destructive' : loan.status === '完済' ? 'default' : 'secondary'}>
                        {loan.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{loan.dueDate}</TableCell>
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
