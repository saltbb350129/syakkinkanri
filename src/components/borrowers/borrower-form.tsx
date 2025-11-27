'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, buttonVariants } from '@/components/ui/button';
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
import { useFirestore } from '@/firebase';
import { Borrower } from '@/lib/types';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useEffect } from 'react';

const formSchema = z.object({
  name: z.string().min(1, { message: '名前を入力してください。' }),
  loanReason: z.string().min(1, { message: '借入理由を入力してください。' }),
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
      loanReason: '',
    },
  });

  useEffect(() => {
    if (borrower) {
      form.reset({
        name: borrower.name,
        loanReason: borrower.loanReason,
      });
    } else {
      form.reset({
        name: '',
        loanReason: '',
      });
    }
  }, [borrower, form, isOpen]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      if (borrower) {
        // Update existing borrower
        const borrowerRef = doc(db, 'borrowers', borrower.id);
        await updateDoc(borrowerRef, {
          ...values,
        });
        toast({
          title: '成功',
          description: '借り手情報が更新されました。',
        });
      } else {
        // Add new borrower
        const newBorrower: Omit<Borrower, 'id'> = {
            ...values,
            totalLoanAmount: 0,
            outstandingBalance: 0,
            createdAt: serverTimestamp(),
        }
        await addDoc(collection(db, 'borrowers'), newBorrower);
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
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{borrower ? '借り手の編集' : '新しい借り手の追加'}</DialogTitle>
          <DialogDescription>
            {borrower ? '借り手の情報を編集します。' : '新しい借り手の情報を入力してください。'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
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
              name="loanReason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>主な借入理由</FormLabel>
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
