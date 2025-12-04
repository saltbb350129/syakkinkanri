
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
import { useFirestore, useUser, addDocumentNonBlocking, updateDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase';
import type { Borrower, Debt } from '@/lib/types';
import {
  collection,
  doc,
  serverTimestamp,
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
import Image from 'next/image';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useDropzone } from 'react-dropzone';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAuthRole } from '@/hooks/use-auth-role';

const formSchema = z.object({
  borrowerId: z.string().min(1, { message: '借り手を選択または新規作成してください。' }),
  amount: z.coerce.number().positive({ message: '金額は正の数で入力してください。' }),
  fee: z.coerce.number().min(0, { message: '手数料は0以上で入力してください。' }),
  installments: z.coerce.number().int().min(1, { message: '返済回数は少なくとも1回以上である必要があります。' }),
  monthlyPaymentAmount: z.coerce.number().min(0, { message: '月々の返済額は0以上で入力してください。' }).optional().or(z.literal('')),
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

// Function to convert file to Data URL
const toDataURL = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export function DebtForm({ isOpen, setIsOpen, debt, borrowers }: DebtFormProps) {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const { role, isLoading: isRoleLoading } = useAuthRole();
  const isAdmin = role === 'admin';

  const [newBorrowerName, setNewBorrowerName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0];
      setSelectedFile(file);
      const previewUrl = URL.createObjectURL(file);
      setPreview(previewUrl);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'application/pdf': ['.pdf'],
    },
    maxFiles: 1,
    disabled: !isAdmin, // Disable dropzone for non-admins
  });

  const form = useForm<DebtFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      borrowerId: '',
      amount: 0,
      fee: 0,
      installments: 12,
      monthlyPaymentAmount: '',
      loanReason: '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      form.reset();
      setSelectedFile(null);
      setNewBorrowerName('');
      setPreview(debt?.loanAgreementUrl || null);

      if (debt) {
        form.reset({
          borrowerId: debt.borrowerId,
          amount: debt.amount,
          fee: debt.fee,
          installments: debt.installments,
          monthlyPaymentAmount: debt.monthlyPaymentAmount || '',
          issueDate: debt.issueDate ? new Date(debt.issueDate) : new Date(),
          loanReason: debt.loanReason,
        });
      } else {
        form.reset({
          borrowerId: '',
          amount: 0,
          fee: 0,
          installments: 12,
          monthlyPaymentAmount: '',
          issueDate: new Date(),
          loanReason: '',
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debt, isOpen, form]);

  // Clean up preview URL
  useEffect(() => {
    return () => {
      if (preview && !preview.startsWith('data:')) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);
  
  const handleAddNewBorrower = useCallback(async () => {
    if (!db || !newBorrowerName.trim()) {
      toast({ variant: 'destructive', title: 'エラー', description: '新しい借り手の名前を入力してください。' });
      return null;
    }
    try {
      const borrowersColRef = collection(db, 'borrowers');
      const borrowerData = { name: newBorrowerName.trim(), createdAt: serverTimestamp() };
      const newBorrowerRef = await addDocumentNonBlocking(borrowersColRef, borrowerData);
      
      toast({ title: '成功', description: `「${newBorrowerName}」さんを新しい借り手として追加しました。` });
      form.setValue('borrowerId', newBorrowerRef.id, { shouldValidate: true });
      setNewBorrowerName('');
      return newBorrowerRef.id;
    } catch (error) {
      // Non-blocking function handles error emission
      console.error('Error creating new borrower:', error);
      toast({ variant: 'destructive', title: 'エラー', description: '新しい借り手の作成に失敗しました。' });
      return null;
    }
  }, [db, newBorrowerName, form, toast]);


  async function onSubmit(values: DebtFormValues) {
    if (!db) return;
    setIsSaving(true);
  
    try {
      let borrowerId = values.borrowerId;
      if (!borrowerId && newBorrowerName.trim()) {
        const newId = await handleAddNewBorrower();
        if (!newId) {
            setIsSaving(false);
            return;
        };
        borrowerId = newId;
      }
      
      const formValues = form.getValues();
      if (!formValues.borrowerId) {
        toast({ variant: 'destructive', title: 'エラー', description: '借り手を選択または新規作成してください。' });
        setIsSaving(false);
        return;
      }
      borrowerId = formValues.borrowerId;
  
      let fileDataUrl: string | null = debt?.loanAgreementUrl || null;
      if (isAdmin && selectedFile) {
        fileDataUrl = await toDataURL(selectedFile);
      } else if (isAdmin && preview === null) {
        fileDataUrl = null;
      }
  
      const debtData: any = {
        ...values,
        borrowerId: borrowerId, // Make sure borrowerId is included
        monthlyPaymentAmount: values.monthlyPaymentAmount ? Number(values.monthlyPaymentAmount) : null,
        loanAgreementUrl: fileDataUrl,
        issueDate: format(values.issueDate, 'yyyy-MM-dd'),
        dueDate: format(new Date(new Date(values.issueDate).setMonth(new Date(values.issueDate).getMonth() + values.installments)), 'yyyy-MM-dd'),
        updatedAt: serverTimestamp(),
      };
      
      if (debt?.id) {
        const debtRef = doc(db, 'debts', debt.id);
        const { ...updateData } = debtData;
        updateDocumentNonBlocking(debtRef, updateData);
      } else {
        const newDebtData = {
            ...debtData,
            status: 'アクティブ',
            outstandingBalance: values.amount + values.fee,
            createdAt: serverTimestamp(),
        }
        const newDebtRef = collection(db, 'debts');
        addDocumentNonBlocking(newDebtRef, newDebtData);
      }
  
      toast({ title: '成功', description: '借金情報が保存されました。' });
      setIsOpen(false);
    } catch (error: any) {
      // This catch is for errors during file processing or borrower creation
    } finally {
      setIsSaving(false);
    }
  }

  const removeFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
    setPreview(null);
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
                        disabled={!!debt?.id} // Disable if editing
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
                     disabled={!!debt?.id} // Disable if editing
                  />
                  <Button type="button" onClick={handleAddNewBorrower} disabled={!newBorrowerName.trim() || !!debt?.id}>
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
                name="monthlyPaymentAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>月々の返済額 (JPY) - 任意</FormLabel>
                    <FormControl>
                      <Input type="text" inputMode="numeric" placeholder="自動計算" {...field} />
                    </FormControl>
                     <p className="text-xs text-muted-foreground">空欄の場合、(借入額 + 手数料) ÷ 返済回数で自動計算されます。</p>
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
                    "flex justify-center items-center w-full px-6 py-4 border-2 border-dashed rounded-md",
                    isAdmin && "cursor-pointer hover:border-primary transition-colors",
                    isDragActive && isAdmin && "border-primary bg-primary/10",
                    !isAdmin && "cursor-not-allowed bg-muted/50"
                  )}
                >
                  <input {...getInputProps()} />
                  {preview ? (
                    <div className="relative w-full h-48">
                      <Image src={preview} alt="プレビュー" fill style={{ objectFit: 'contain' }} />
                      {isAdmin && (
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-1 right-1 h-6 w-6"
                          onClick={removeFile}
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ) : (
                    isAdmin ? (
                      <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
                        <UploadCloud className="h-8 w-8" />
                        <p className="font-semibold">クリックまたはドラッグ&ドロップ</p>
                        <p className="text-xs">JPG, PNG, PDFなど</p>
                      </div>
                    ) : (
                       <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
                        <FileIcon className="h-8 w-8" />
                        <p>借用書なし</p>
                      </div>
                    )
                  )}
                </div>
                 {!isAdmin && !isRoleLoading && <p className="text-xs text-muted-foreground mt-2">管理者のみが借用書をアップロードできます。</p>}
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
            disabled={isSaving || isRoleLoading}
          >
            {isSaving || isRoleLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
