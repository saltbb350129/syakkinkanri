'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { Borrower, Debt } from '@/lib/types';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useEffect } from 'react';
import { CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

const formSchema = z.object({
  borrowerId: z.string().min(1, { message: '借り手を選択してください。' }),
  amount: z.coerce.number().positive({ message: '金額は正の数で入力してください。'}),
  interestRate: z.coerce.number().min(0, { message: '金利は0以上で入力してください。'}),
  installments: z.coerce.number().int().min(1, { message: '返済回数は少なくとも1回以上である必要があります。'}),
  issueDate: z.date({ required_error: '貸付日を入力してください。'}),
  loanReason: z.string().optional(),
});

type DebtFormProps = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  debt?: Debt | null;
};

export function DebtForm({ isOpen, setIsOpen, debt }: DebtFormProps) {
  const db = useFirestore();
  const { toast } = useToast();
  
  const borrowersCollection = useMemoFirebase(() => db ? collection(db, 'borrowers'): null, [db]);
  const { data: borrowers } = useCollection<Borrower>(borrowersCollection);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      borrowerId: '',
      amount: 0,
      interestRate: 0,
      installments: 12,
      loanReason: '',
    },
  });

  useEffect(() => {
    if (debt) {
      form.reset({
        borrowerId: debt.borrowerId,
        amount: debt.amount,
        interestRate: debt.interestRate,
        installments: debt.installments,
        issueDate: new Date(debt.issueDate),
        loanReason: debt.loanReason,
      });
    } else {
      form.reset({
        borrowerId: '',
        amount: 0,
        interestRate: 1.5,
        installments: 12,
        issueDate: new Date(),
        loanReason: '',
      });
    }
  }, [debt, form, isOpen]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!db) return;
    const borrower = borrowers?.find(b => b.id === values.borrowerId);
    if (!borrower) {
        toast({ variant: 'destructive', title: 'エラー', description: '選択された借り手が見つかりません。'});
        return;
    }

    try {
      if (debt) {
        // Update existing debt
        const debtRef = doc(db, 'debts', debt.id);
        await updateDoc(debtRef, {
            ...values,
            borrowerName: borrower.name,
            issueDate: format(values.issueDate, 'yyyy-MM-dd'),
            dueDate: format(new Date(new Date(values.issueDate).setMonth(new Date(values.issueDate).getMonth() + values.installments)), 'yyyy-MM-dd')
        });
        toast({
          title: '成功',
          description: '借金情報が更新されました。',
        });
      } else {
        // Add new debt
        const repayments = Array(values.installments).fill({ paid: false });

        const newDebt = {
            ...values,
            borrowerName: borrower.name,
            status: 'アクティブ' as const,
            outstandingBalance: values.amount,
            issueDate: format(values.issueDate, 'yyyy-MM-dd'),
            dueDate: format(new Date(new Date(values.issueDate).setMonth(new Date(values.issueDate).getMonth() + values.installments)), 'yyyy-MM-dd'),
            repayments: repayments,
            createdAt: serverTimestamp(),
        }
        await addDoc(collection(db, 'debts'), newDebt);
        toast({
          title: '成功',
          description: '新しい借金が追加されました。',
        });
      }
      setIsOpen(false);
    } catch (error) {
      console.error('Error saving debt: ', error);
      toast({
        variant: 'destructive',
        title: 'エラー',
        description: '借金の保存中にエラーが発生しました。',
      });
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{debt ? '借金の編集' : '新しい借金の追加'}</DialogTitle>
          <DialogDescription>
            {debt ? '借金の情報を編集します。' : '新しい借金の情報を入力してください。'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="borrowerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>借り手</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value} disabled={!!debt}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="借り手を選択" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {borrowers?.map(b => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>金額 (JPY)</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="50000" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="interestRate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>金利 (%)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.1" placeholder="1.5" {...field} />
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
                    <Input type="number" placeholder="12" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="issueDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>貸付日</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={"outline"}
                          className={cn(
                            "w-full pl-3 text-left font-normal",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          {field.value ? (
                            format(field.value, "PPP")
                          ) : (
                            <span>日付を選択</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        disabled={(date) =>
                          date > new Date() || date < new Date("1900-01-01")
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="loanReason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>借入理由</FormLabel>
                  <FormControl>
                    <Textarea placeholder="例: 生活費のため" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
                キャンセル
              </Button>
              <Button type="submit" className='btn-gradient'>保存</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
