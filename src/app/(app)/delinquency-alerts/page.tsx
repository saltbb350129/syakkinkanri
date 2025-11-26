import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { delinquencyAlerts } from '@/lib/data';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default function DelinquencyAlertsPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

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
                <TableHead>ローンID</TableHead>
                <TableHead>延滞額</TableHead>
                <TableHead>期日</TableHead>
                <TableHead>連絡先情報</TableHead>
                <TableHead><span className="sr-only">アクション</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {delinquencyAlerts.map((alert) => (
                <TableRow key={alert.loanId}>
                  <TableCell className="font-medium">{alert.borrowerName}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{alert.loanId}</Badge>
                  </TableCell>
                  <TableCell className="text-destructive font-medium">
                    {currencyFormatter.format(alert.amountOverdue)}
                  </TableCell>
                  <TableCell>{alert.dueDate}</TableCell>
                  <TableCell>{alert.contactInfo}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm">リマインダーを送信</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
