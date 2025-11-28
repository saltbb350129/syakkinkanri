// このファイルはサーバーコンポーネントとして動作します
import { doc, getDoc } from 'firebase/firestore';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import type { Borrower, Payment } from '@/lib/types';
import { initializeFirebase } from '@/firebase'; // 注意：サーバーサイドでの利用方法

// Next.js App Routerでは、ページコンポーネント自体をasyncにできます
export default async function BorrowerDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const { firestore: db } = initializeFirebase(); // サーバーサイドでFirestoreインスタンスを取得

  const docRef = doc(db, 'borrowers', id);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    notFound(); // ドキュメントが存在しない場合は404を返す
  }

  // WithId<T> のような型を手動で適用
  const borrower = { id: docSnap.id, ...docSnap.data() } as Borrower;
  const paymentHistory: Payment[] = borrower.paymentHistory || [];
  
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

  // サーバーコンポーネントなので、outstandingBalanceは直接計算
  const paidAmount = paymentHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);
  const outstandingBalance = borrower.totalLoanAmount - paidAmount;

  return (
    <>
      <PageHeader
        title={borrower.name}
        description={`借入総額: ${currencyFormatter.format(borrower.totalLoanAmount)}`}
      >
        {/* 編集・削除機能はクライアントコンポーネントで別途実装する必要があります */}
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>返済履歴</CardTitle>
          <CardDescription>
            残高: <span className="font-bold text-foreground">{currencyFormatter.format(outstandingBalance)}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>回数</TableHead>
                <TableHead>支払額</TableHead>
                <TableHead>完了</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paymentHistory.map((p, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{i + 1} / {borrower.installments} 回目</TableCell>
                  <TableCell>{currencyFormatter.format(p.amount)}</TableCell>
                  <TableCell>
                    {/* チェックボックスの操作はクライアントサイドで行う必要があります */}
                    <Checkbox
                      checked={p.done}
                      disabled // サーバーコンポーネントでは操作不可
                      className="h-5 w-5"
                    />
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
