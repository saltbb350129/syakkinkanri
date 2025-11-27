'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useFieldArray } from 'react-hook-form';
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
import { useFirestore } from '@/firebase';
import { Borrower, Payment } from '@/lib/types';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useMemo } from 'react';

const formSchema = z.object({
  name: z.string().min(1, { message: '名前を入力してください。' }),
  totalLoanAmount: z.coerce.number().positive({ message: '金額は正の数で入力してください。'}),
  installments: z.coerce.number().int().min(1, { message: '返済回数は少なくとも1回以上である必要があります。'}),
  paymentHistory: z.array(z.object({
    amount: z.coerce.number().min(0),
    done: z.boolean(),
  })),
});

type BorrowerFormProps = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  borrower?: Borrower | null;
};

export function BorrowerForm({ isOpen, setIsOpen, borrower }: BorrowerFormProps) {
  const db = useFirestore();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      totalLoanAmount: 0,
      installments: 1,
      paymentHistory: [],
    },
  });

  const { fields, replace } = useFieldArray({
    control: form.control,
    name: "paymentHistory",
  });

  const installments = form.watch('installments');

  useEffect(() => {
    if (borrower) {
      form.reset({
        name: borrower.name,
        totalLoanAmount: borrower.totalLoanAmount,
        installments: borrower.installments,
        paymentHistory: borrower.paymentHistory,
      });
    } else {
      const initialPayment = { amount: 0, done: false };
      form.reset({
        name: '',
        totalLoanAmount: 0,
        installments: 1,
        paymentHistory: [initialPayment],
      });
    }
  }, [borrower, isOpen, form]);

  useEffect(() => {
    const newHistory = Array.from({ length: installments }, (_, i) => form.getValues('paymentHistory')[i] || { amount: 0, done: false });
    replace(newHistory);
  }, [installments, replace, form]);

  const outstandingBalance = useMemo(() => {
    const { totalLoanAmount, paymentHistory } = form.getValues();
    return paymentHistory.reduce(
      (acc, p) => acc - (p.done ? p.amount : 0),
      totalLoanAmount
    );
  }, [form.watch('totalLoanAmount'), form.watch('paymentHistory')]);


  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!db) return;
    try {
      const dataToSave = {
        ...values,
        outstandingBalance: outstandingBalance,
      };

      if (borrower) {
        // Update existing borrower
        const borrowerRef = doc(db, 'borrowers', borrower.id);
        await updateDoc(borrowerRef, dataToSave);
        toast({
          title: '成功',
          description: '借り手情報が更新されました。',
        });
      } else {
        // Add new borrower
        await addDoc(collection(db, 'borrowers'), {
          ...dataToSave,
          createdAt: serverTimestamp(),
        });
        toast({
          title: '成功',
          description: '新しい借り手が追加されました。',
        });
      }
      setIsOpen(false);
    } catch (error) {
      console.error('Error saving borrower: ', error);
      toast({
        variant: 'destructive',
        title: 'エラー',
        description: '借り手の保存中にエラーが発生しました。',
      });
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{borrower ? '借り手の編集' : '新しい借り手の追加'}</DialogTitle>
          <DialogDescription>
            {borrower ? '借り手の情報を編集します。' : '新しい借り手の情報を入力してください。'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 max-h-[80vh] overflow-y-auto pr-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>名前</FormLabel>
                  <FormControl>
                    <Input placeholder="山田 太郎" {...field} />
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
                  <FormLabel>借入総額 (JPY)</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="100000" {...field} />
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
                    <Input type="number" min={1} placeholder="12" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div>
              <h4 className="font-bold mb-2">返済履歴</h4>
              <div className="space-y-2">
              {fields.map((field, index) => (
                 <FormField
                    key={field.id}
                    control={form.control}
                    name={`paymentHistory.${index}`}
                    render={({ field: itemField }) => (
                    <div className="flex items-center space-x-2">
                        <span>{index + 1}回目:</span>
                        <Input
                            type="number"
                            placeholder="支払額"
                            value={itemField.value.amount}
                            onChange={(e) => form.setValue(`paymentHistory.${index}.amount`, Number(e.target.value))}
                            className="border p-1 w-28"
                        />
                         <label className="flex items-center space-x-2">
                            <input
                                type="checkbox"
                                checked={itemField.value.done}
                                onChange={(e) => form.setValue(`paymentHistory.${index}.done`, e.target.checked)}
                                className="form-checkbox h-5 w-5"
                            />
                            <span>完了</span>
                        </label>
                    </div>
                    )}
                />
              ))}
              </div>
            </div>
            
            <div className="mt-4 font-bold text-lg">残高: {new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' }).format(outstandingBalance)}</div>

            <DialogFooter className="sticky bottom-0 bg-background py-4">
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
