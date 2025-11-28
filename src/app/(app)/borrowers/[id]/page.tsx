'use client';

import { useEffect, useState, useMemo } from 'react';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { useParams, notFound, useRouter } from 'next/navigation';
import type { Borrower, Payment } from '@/lib/types';
import { useForm, zodResolver, z } from '@/lib/forms';
import { Button, buttonVariants } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Edit, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

const formSchema = z.object({
  name: z.string().min(1, '名前は必須です。'),
  totalLoanAmount: z.coerce.number().positive('借入総額は正の数である必要があります。'),
  installments: z.coerce.number().int().min(1, '返済回数は1以上である必要があります。'),
});


export default function BorrowerDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const db = useFirestore();
  const { toast } = useToast();
  const router = useRouter();

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  
  const docRef = useMemoFirebase(() => db && id ? doc(db, 'borrowers', id) : null, [db, id]);
  const { data: borrower, isLoading, error } = useDoc<Borrower>(docRef);

  const [paymentHistory, setPaymentHistory] = useState<Payment[]>([]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      totalLoanAmount: 0,
      installments: 1,
    }
  });
  
  useEffect(() => {
    if (borrower) {
      setPaymentHistory(borrower.paymentHistory || []);
      form.reset({
        name: borrower.name,
        totalLoanAmount: borrower.totalLoanAmount,
        installments: borrower.installments,
      });
    }
  }, [borrower, form]);
  
  const outstandingBalance = useMemo(() => {
    if (!borrower) return 0;
    const paidAmount = paymentHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);
    return borrower.totalLoanAmount - paidAmount;
  }, [borrower, paymentHistory]);


  const togglePaymentDone = async (index: number) => {
    if (!borrower || !db || !docRef) return;
    
    const newHistory = [...paymentHistory];
    newHistory[index].done = !newHistory[index].done;
    setPaymentHistory(newHistory);
    
    const newOutstandingBalance = borrower.totalLoanAmount - newHistory.filter(p => p.done).reduce((acc, p) => acc + p.amount, 0);
    
    try {
        await updateDoc(docRef, {
          paymentHistory: newHistory,
          outstandingBalance: newOutstandingBalance
        });
      toast({ title: '更新完了', description: `${borrower.name}さんの返済状況を更新しました。` });
    } catch {
      toast({ variant: 'destructive', title: 'エラー', description: '更新に失敗しました。' });
      // Revert local state on failure
      const revertedHistory = [...paymentHistory];
      revertedHistory[index].done = !revertedHistory[index].done;
      setPaymentHistory(revertedHistory);
    }
  };

  const handleUpdate = async (values: z.infer<typeof formSchema>) => {
    if (!borrower || !docRef) return;

    try {
      await updateDoc(docRef, values);
      toast({ title: '更新完了', description: '借り手情報を更新しました。'});
      setIsEditDialogOpen(false);
    } catch(e) {
      toast({ variant: 'destructive', title: 'エラー', description: '更新に失敗しました。' });
    }
  };

  const handleDelete = async () => {
    if (!docRef) return;
    try {
      await deleteDoc(docRef);
      toast({ title: '削除完了', description: '借り手情報を削除しました。' });
      router.push('/borrowers');
    } catch (e) {
      toast({ variant: 'destructive', title: 'エラー', description: '削除に失敗しました。' });
      setIsDeleteDialogOpen(false);
    }
  };
  
  const currencyFormatter = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });
  
  if (isLoading) {
    return (
        <>
            <PageHeader
                title={<Skeleton className="h-8 w-48" />}
                description={<div className="h-4 w-24 mt-1"><Skeleton className="h-full w-full" /></div>}
            />
            <Card>
              <CardHeader>
                <CardTitle><Skeleton className="h-6 w-32" /></CardTitle>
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
                    {[...Array(3)].map((_, i) => (
                        <TableRow key={i}>
                            <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                            <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-5" /></TableCell>
                        </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
        </>
    )
  }

  if (!isLoading && (error || !borrower)) {
    notFound();
    return null;
  }

  // Added a guard against null borrower after the notFound check
  if (!borrower) {
    return null; // Or some other fallback UI
  }

  return (
    <>
      <PageHeader
        title={borrower.name}
        description={`借入総額: ${currencyFormatter.format(borrower.totalLoanAmount)}`}
      >
        <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsEditDialogOpen(true)}>
                <Edit className="mr-2 h-4 w-4" />
                編集
            </Button>
            <Button variant="destructive" onClick={() => setIsDeleteDialogOpen(true)}>
                <Trash2 className="mr-2 h-4 w-4" />
                削除
            </Button>
        </div>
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
                    <Checkbox
                      checked={p.done}
                      onCheckedChange={() => togglePaymentDone(i)}
                      className="h-5 w-5"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>借り手情報の編集</DialogTitle>
                <DialogDescription>
                    {borrower.name}さんの情報を編集します。
                </DialogDescription>
            </DialogHeader>
            <Form {...form}>
                <form onSubmit={form.handleSubmit(handleUpdate)} className="space-y-4">
                     <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>借入者名</FormLabel>
                            <FormControl>
                                <Input {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                    <FormField
                        control={form.control}
                        name="totalLoanAmount"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>借入総額</FormLabel>
                            <FormControl>
                                <Input type="number" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                    <FormField
                        control={form.control}
                        name="installments"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>返済回数</FormLabel>
                            <FormControl>
                                <Input type="number" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                    <DialogFooter>
                        <Button type="button" variant="ghost" onClick={() => setIsEditDialogOpen(false)}>キャンセル</Button>
                        <Button type="submit" className="btn-gradient">更新</Button>
                    </DialogFooter>
                </form>
            </Form>
        </DialogContent>
      </Dialog>


      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>本当に削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作は元に戻せません。{borrower.name}さんのデータを完全に削除します。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className={buttonVariants({ variant: "destructive" })}>
              削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
