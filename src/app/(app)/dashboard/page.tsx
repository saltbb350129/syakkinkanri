import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { DollarSign, Landmark, Users, AlertCircle } from 'lucide-react';
import { loans, borrowers } from '@/lib/data';
import { DelinquencyAnalyzer } from '@/components/dashboard/delinquency-analyzer';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function DashboardPage() {
  const totalLent = loans.reduce((acc, loan) => acc + loan.amount, 0);
  const outstandingBalance = loans.reduce((acc, loan) => acc + loan.outstandingBalance, 0);
  const activeLoans = loans.filter(loan => loan.status === 'Active' || loan.status === 'Delinquent').length;
  const delinquentLoans = loans.filter(loan => loan.status === 'Delinquent').length;
  const recentLoans = [...loans].sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime()).slice(0, 5);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Welcome back! Here's a summary of your loan portfolio."
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Amount Lent"
          value={new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(totalLent)}
          icon={DollarSign}
          description="Total principal amount across all loans."
        />
        <StatCard
          title="Total Outstanding"
          value={new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(outstandingBalance)}
          icon={Landmark}
          description="Total outstanding balance to be collected."
        />
        <StatCard
          title="Active Loans"
          value={`+${activeLoans}`}
          icon={Users}
          description={`${borrowers.length} unique borrowers.`}
        />
        <StatCard
          title="Delinquent Loans"
          value={`+${delinquentLoans}`}
          icon={AlertCircle}
          description="Loans with overdue payments."
        />
      </div>

      <div className="grid gap-6 mt-8 lg:grid-cols-3">
        <DelinquencyAnalyzer />

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent Loans</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Borrower</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Issue Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentLoans.map((loan) => (
                  <TableRow key={loan.id}>
                    <TableCell className="font-medium">{loan.borrowerName}</TableCell>
                    <TableCell className="text-right">{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(loan.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={loan.status === 'Delinquent' ? 'destructive' : 'secondary'}>{loan.status}</Badge>
                    </TableCell>
                    <TableCell>{loan.issueDate}</TableCell>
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
