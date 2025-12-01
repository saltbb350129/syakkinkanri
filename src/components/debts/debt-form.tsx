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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { useFirestore } from '@/firebase';
import type { Borrower, Debt } from '@/lib/types';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useCallback, useEffect, useState } from 'react';
import {
  CalendarIcon,
  UploadCloud,
  File as FileIcon,
  Loader2,
  XCircle,
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useDropzone } from 'react-dropzone';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';


const formSchema = z.object({
    borrowerId: z.string().min(1, { message: '借り手を選択または新規作成してください。' }),
    amount: z.coerce.number().positive({ message: '金額は正の数で入力してください。' }),
    fee: z.coerce.number().min(0, { message: '手数料は0以上で入力してください。' }),
    installments: z.coerce.number().int().min(1, { message: '返済回数は少なくとも1回以上である必要があります。' }),
    issueDate: z.date({ required_error: '貸付日を入力してください。' }),
    loanReason: z.string().optional(),
});
  
type DebtFormValues = z.infer<typeof formSchema>;

type DebtFormProps = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  debt?: (Partial<Debt> & { borrowerId: string; borrowerName?: string }) | null;
  borrowers: (Borrower & { id: string; })[] | null;
};

export function DebtForm({ isOpen, setIsOpen, debt, borrowers }: DebtFormProps) {
  const db = useFirestore();
  const { toast } = useToast();

  const [newBorrowerName, setNewBorrowerName] = useState('');
  const [agreementDataUrl, setAgreementDataUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        setAgreementDataUrl(dataUrl);
        setFileName(file.name);
        if (debt?.id) {
          localStorage.setItem(`loan-agreement-${debt.id}`, JSON.stringify({ name: file.name, url: dataUrl }));
        }
      };
      reader.readAsDataURL(file);
    }
  }, [debt?.id]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
    },
    maxFiles: 1,
  });

  const form = useForm<DebtFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      borrowerId: '',
      amount: 0,
      fee: 0,
      installments: 12,
      loanReason: '',
    },
  });

  useEffect(() => {
    if (isOpen) {
        setAgreementDataUrl(null);
        setFileName(null);
        setNewBorrowerName('');

        if (debt) {
            form.reset({
                borrowerId: debt.borrowerId,
                amount: debt.amount,
                fee: debt.fee,
                installments: debt.installments,
                issueDate: debt.issueDate ? new Date(debt.issueDate) : new Date(),
                loanReason: debt.loanReason,
            });
            // Try to load from localStorage first
            const savedAgreement = debt.id ? localStorage.getItem(`loan-agreement-${debt.id}`) : null;
            if (savedAgreement) {
              const { name, url } = JSON.parse(savedAgreement);
              setFileName(name);
              setAgreementDataUrl(url);
            } else if (debt.loanAgreementUrl) {
              setAgreementDataUrl(debt.loanAgreementUrl);
              setFileName("アップロード済みのファイル");
            }
        } else {
            form.reset({
                borrowerId: '',
                amount: 0,
                fee: 0,
                installments: 12,
                issueDate: new Date(),
                loanReason: '',
            });
        }
    }
  }, [debt, isOpen, form]);
  
  const handleAddNewBorrower = useCallback(async () => {
    if (!db || !newBorrowerName.trim()) {
      toast({ variant: 'destructive', title: 'エラー', description: '新しい借り手の名前を入力してください。' });
      return null;
    }

    try {
      const newBorrowerRef = await addDoc(collection(db, 'borrowers'), { name: newBorrowerName.trim(), createdAt: serverTimestamp() });
      toast({ title: '成功', description: `「${newBorrowerName}」さんを新しい借り手として追加しました。` });
      form.setValue('borrowerId', newBorrowerRef.id, { shouldValidate: true });
      setNewBorrowerName('');
      return newBorrowerRef.id;
    } catch (error) {
      console.error('Error creating new borrower:', error);
      toast({ variant: 'destructive', title: 'エラー', description: '新しい借り手の作成に失敗しました。' });
      return null;
    }
  }, [db, newBorrowerName, form, toast]);


  async function onSubmit(values: DebtFormValues) {
    if (!db) return;

    let borrowerId = values.borrowerId;

    if (!borrowerId && newBorrowerName.trim()) {
      const newId = await handleAddNewBorrower();
      if (!newId) {
        toast({ variant: 'destructive', title: 'エラー', description: '借り手の作成に失敗したため、保存できませんでした。' });
        return;
      }
      borrowerId = newId;
    }

    if (!borrowerId) {
        toast({ variant: 'destructive', title: 'エラー', description: '借り手を選択または新規作成してください。' });
        return;
    }

    try {
        const debtData = {
            amount: values.amount,
            fee: values.fee,
            installments: values.installments,
            issueDate: format(values.issueDate, 'yyyy-MM-dd'),
            dueDate: format(new Date(new Date(values.issueDate).setMonth(new Date(values.issueDate).getMonth() + values.installments)), 'yyyy-MM-dd'),
            loanReason: values.loanReason,
            loanAgreementUrl: agreementDataUrl || '',
            status: 'アクティブ' as const,
            outstandingBalance: values.amount + values.fee,
            repayments: Array(values.installments).fill({ paid: false, date: null }),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        };

        if (debt?.id) {
            const debtRef = doc(db, 'borrowers', borrowerId, 'debts', debt.id);
            const { createdAt, ...updateData } = debtData;
            await updateDoc(debtRef, { ...updateData, updatedAt: serverTimestamp() });
            toast({ title: '成功', description: '借金情報が更新されました。' });
             if (agreementDataUrl) {
                localStorage.removeItem(`loan-agreement-${debt.id}`);
            }
        } else {
            const debtsRef = collection(db, 'borrowers', borrowerId, 'debts');
            const newDebt = await addDoc(debtsRef, debtData);
            toast({ title: '成功', description: '新しい借金が追加されました。' });
            if (agreementDataUrl) {
                localStorage.setItem(`loan-agreement-${newDebt.id}`, JSON.stringify({ name: fileName, url: agreementDataUrl }));
            }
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

  const removeFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setAgreementDataUrl(null);
    setFileName(null);
    if(debt?.id) {
      localStorage.removeItem(`loan-agreement-${debt.id}`);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-xl grid-rows-[auto,minmax(0,1fr),auto] p-0 max-h-[90vh]">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle>{debt?.id ? '借金の編集' : '新しい借金の追加'}</DialogTitle>
          <DialogDescription>
            {debt?.id ? '借金の情報を編集します。' : '新しい借金の情報を入力してください。'}
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} id="debt-form" className="space-y-4 p-6">
            
            <FormField
                control={form.control}
                name="borrowerId"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>借り手</FormLabel>
                    <Select
                        onValueChange={field.onChange}
                        value={field.value}
                    >
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="既存の借り手を選択..." />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        {borrowers?.map((b) => (
                            <SelectItem key={b.id} value={b.id}>
                            {b.name}
                            </SelectItem>
                        ))}
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
            />

              <div className="space-y-2">
                <FormLabel>または、新しい借り手を追加</FormLabel>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    placeholder="例: 宮園 一雄"
                    value={newBorrowerName}
                    onChange={(e) => setNewBorrowerName(e.target.value)}
                  />
                  <Button type="button" onClick={handleAddNewBorrower} disabled={!newBorrowerName.trim()}>
                    登録
                  </Button>
                </div>
                 <p className="text-xs text-muted-foreground">新しい借り手を登録すると、上のプルダウンに自動で名前が設定されます。</p>
              </div>

              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>金額 (JPY)</FormLabel>
                    <FormControl>
                      <Input type="text" inputMode="numeric" placeholder="50000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="fee"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>手数料 (JPY)</FormLabel>
                    <FormControl>
                      <Input type="text" inputMode="numeric" placeholder="3000" {...field} />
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
                      <Input type="text" inputMode="numeric" placeholder="12" {...field} />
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
                        <PopoverContent className="w-auto p-0" align="start" side="bottom">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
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
              <FormItem>
                <FormLabel>借用書</FormLabel>
                <div
                  {...getRootProps()}
                  className={cn(
                    "flex justify-center items-center w-full px-6 py-10 border-2 border-dashed rounded-md cursor-pointer hover:border-primary transition-colors",
                    isDragActive && "border-primary bg-primary/10"
                  )}
                >
                  <input {...getInputProps()} />
                  {fileName ? (
                    <div className="flex items-center gap-2 text-green-600">
                      <FileIcon className="h-8 w-8" />
                      <a 
                        href={agreementDataUrl!} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium underline"
                      >
                        {fileName}
                      </a>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={removeFile}
                      >
                        <XCircle className="h-5 w-5" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
                      <UploadCloud className="h-8 w-8" />
                      <p className="font-semibold">クリックまたはドラッグ&ドロップ</p>
                      <p className="text-xs">PDF, PNG, JPGなど</p>
                    </div>
                  )}
                </div>
              </FormItem>
            </form>
          </Form>
        </div>

        <DialogFooter className="p-6 pt-4 border-t">
          <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
            キャンセル
          </Button>
          <Button
            type="submit"
            form="debt-form"
            className="btn-gradient"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

    