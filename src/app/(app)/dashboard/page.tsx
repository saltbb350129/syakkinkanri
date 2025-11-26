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
  const activeLoans = loans.filter(loan => loan.status === 'アクティブ' || loan.status === '延滞').length;
  const delinquentLoans = loans.filter(loan => loan.status === '延滞').length;
  const recentLoans = [...loans].sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime()).slice(0, 5);
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });


  return (
    <>
      <PageHeader
        title="ダッシュボード"
        description="おかえりなさい！あなたのローンポートフォリオの概要です。"
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="貸付総額"
          value={currencyFormatter.format(totalLent)}
          icon={DollarSign}
          description="全ローンの元本総額です。"
        />
        <StatCard
          title="未回収残高総額"
          value={currencyFormatter.format(outstandingBalance)}
          icon={Landmark}
          description="回収予定の未回収残高総額です。"
        />
        <StatCard
          title="アクティブなローン"
          value={`+${activeLoans}`}
          icon={Users}
          description={`${borrowers.length}人のユニークな借り手がいます。`}
        />
        <StatCard
          title="延滞ローン"
          value={`+${delinquentLoans}`}
          icon={AlertCircle}
          description="支払い遅延のあるローンです。"
        />
      </div>

      <div className="grid gap-6 mt-8 lg:grid-cols-3">
        <DelinquencyAnalyzer />

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>最近のローン</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>借り手</TableHead>
                  <TableHead className="text-right">金額</TableHead>
                  <TableHead>ステータス</TableHead>
                  <TableHead>実行日</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentLoans.map((loan) => (
                  <TableRow key={loan.id}>
                    <TableCell className="font-medium">{loan.borrowerName}</TableCell>
                    <TableCell className="text-right">{currencyFormatter.format(loan.amount)}</TableCell>
                    <TableCell>
                      <Badge variant={loan.status === '延滞' ? 'destructive' : 'secondary'}>{loan.status}</Badge>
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
