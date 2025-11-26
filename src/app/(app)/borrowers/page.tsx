import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { PlusCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { borrowers } from '@/lib/data';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal } from 'lucide-react';

export default function BorrowersPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

  return (
    <>
      <PageHeader
        title="借り手一覧"
        description="借り手とその情報を管理します。"
      >
        <Button className="btn-gradient">
          <PlusCircle className="mr-2 h-4 w-4" />
          借り手を追加
        </Button>
      </PageHeader>
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名前</TableHead>
                <TableHead>連絡先</TableHead>
                <TableHead>貸付総額</TableHead>
                <TableHead className="text-right">未回収残高</TableHead>
                <TableHead><span className="sr-only">アクション</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {borrowers.map((borrower) => (
                <TableRow key={borrower.id}>
                  <TableCell className="font-medium">{borrower.name}</TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span>{borrower.email}</span>
                      <span className="text-xs text-muted-foreground">{borrower.phone}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {currencyFormatter.format(borrower.totalLoanAmount)}
                  </TableCell>
                  <TableCell className="text-right">
                    {currencyFormatter.format(borrower.outstandingBalance)}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">メニューを開く</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>借り手を編集</DropdownMenuItem>
                        <DropdownMenuItem>ローンを見る</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive">削除</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
