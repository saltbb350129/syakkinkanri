import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { delinquencyAlerts } from '@/lib/data';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default function DelinquencyAlertsPage() {
  return (
    <>
      <PageHeader
        title="Delinquency Alerts"
        description="Monitor and manage loans with missed or partial payments."
      />
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Borrower</TableHead>
                <TableHead>Loan ID</TableHead>
                <TableHead>Amount Overdue</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Contact Info</TableHead>
                <TableHead><span className="sr-only">Actions</span></TableHead>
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
                    {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(alert.amountOverdue)}
                  </TableCell>
                  <TableCell>{alert.dueDate}</TableCell>
                  <TableCell>{alert.contactInfo}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm">Send Reminder</Button>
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
