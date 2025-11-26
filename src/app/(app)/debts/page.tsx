'use client';

import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { PlusCircle, MoreHorizontal } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import type { Debt } from '@/lib/types';
import { collection } from 'firebase/firestore';

export default function DebtsPage() {
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  const db = useFirestore();
  const debtsCollection = useMemoFirebase(() => collection(db, 'debts'), [db]);
  const { data: debts } = useCollection<Debt>(debtsCollection);

  return (
    <>
      <PageHeader
        title="借金一覧"
        description="各借り手の個々の借金を追跡します。"
      >
        <Button className="btn-gradient">
          <PlusCircle className="mr-2 h-4 w-4" />
          借金を追加
        </Button>
      </PageHeader>
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>借り手</TableHead>
                <TableHead>ステータス</TableHead>
                <TableHead>金額</TableHead>
                <TableHead>未回収残高</TableHead>
                <TableHead>期日</TableHead>
                <TableHead><span className="sr-only">アクション</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {debts?.map((debt) => (
                <TableRow key={debt.id}>
                  <TableCell className="font-medium">{debt.borrowerName}</TableCell>
                  <TableCell>
                    <Badge 
                      variant={debt.status === '延滞' ? 'destructive' : debt.status === '完済' ? 'default' : 'secondary'}
                    >
                      {debt.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{currencyFormatter.format(debt.amount)}</TableCell>
                  <TableCell>{currencyFormatter.format(debt.outstandingBalance)}</TableCell>
                  <TableCell>{debt.dueDate}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">メニューを開く</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>詳細を見る</DropdownMenuItem>
                        <DropdownMenuItem>返済を記録</DropdownMenuItem>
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
