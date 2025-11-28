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
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { Borrower, Debt } from '@/lib/types';
import { addDoc, collection, doc, serverTimestamp, updateDoc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useCallback, useEffect, useState, useMemo } from 'react';
import { CalendarIcon, Check, ChevronsUpDown, UploadCloud, File as FileIcon, Loader2, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Combobox, ComboboxInput, ComboboxOptions, ComboboxOption } from '@headlessui/react'
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useDropzone } from 'react-dropzone';
import { v4 as uuidv4 } from 'uuid';

const formSchema = z.object({
  borrowerName: z.string().min(1, { message: '借り手を選択または入力してください。' }),
  borrowerId: z.string().optional(),
  amount: z.coerce.number().positive({ message: '金額は正の数で入力してください。'}),
  interestRate: z.coerce.number().min(0, { message: '金利は0以上で入力してください。'}),
  installments: z.coerce.number().int().min(1, { message: '返済回数は少なくとも1回以上である必要があります。'}),
  issueDate: z.date({ required_error: '貸付日を入力してください。'}),
  loanReason: z.string().optional(),
  loanAgreementFile: z.instanceof(File).optional(),
});

type DebtFormProps = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  debt?: Debt | null;
};

export function DebtForm({ isOpen, setIsOpen, debt }: DebtFormProps) {
  const db = useFirestore();
  const storage = getStorage();
  const { toast } = useToast();
  
  const borrowersCollection = useMemoFirebase(() => db ? collection(db, 'borrowers'): null, [db]);
  const { data: borrowers } = useCollection<Borrower>(borrowersCollection);
  
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [existingAgreementUrl, setExistingAgreementUrl] = useState<string | null>(null);


  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setFile(acceptedFiles[0]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.png'],
      'application/pdf': ['.pdf'],
    },
    maxFiles: 1,
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      borrowerId: '',
      borrowerName: '',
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
        borrowerName: debt.borrowerName,
        amount: debt.amount,
        interestRate: debt.interestRate,
        installments: debt.installments,
        issueDate: new Date(debt.issueDate),
        loanReason: debt.loanReason,
      });
      setExistingAgreementUrl(debt.loanAgreementUrl || null);
    } else {
      form.reset({
        borrowerId: '',
        borrowerName: '',
        amount: 0,
        interestRate: 1.5,
        installments: 12,
        issueDate: new Date(),
        loanReason: '',
      });
       setFile(null);
       setExistingAgreementUrl(null);
    }
  }, [debt, form, isOpen]);
  
  const uniqueBorrowerNames = useMemo(() => {
    if (!borrowers) return [];
    const names = borrowers.map(b => b.name);
    return [...new Set(names)];
  }, [borrowers]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!db) return;

    let borrowerId = values.borrowerId;
    const borrowerName = values.borrowerName;
    
    // Find existing borrower by name
    const existingBorrower = borrowers?.find(b => b.name === borrowerName);

    if (existingBorrower) {
      borrowerId = existingBorrower.id;
    } else {
       // Create a new borrower if they don't exist
      try {
        const newBorrowerRef = doc(collection(db, 'borrowers'));
        await setDoc(newBorrowerRef, { name: borrowerName });
        borrowerId = newBorrowerRef.id;
      } catch (error) {
        toast({ variant: 'destructive', title: 'エラー', description: '新しい借り手の作成に失敗しました。'});
        return;
      }
    }
    
    if(!borrowerId){
        toast({ variant: 'destructive', title: 'エラー', description: '借り手IDの取得に失敗しました。'});
        return;
    }
    
     let loanAgreementUrl = debt?.loanAgreementUrl;

    if (file) {
      setIsUploading(true);
      try {
        const fileExtension = file.name.split('.').pop();
        const storageRef = ref(storage, `loan-agreements/${uuidv4()}.${fileExtension}`);
        const snapshot = await uploadBytes(storageRef, file);
        loanAgreementUrl = await getDownloadURL(snapshot.ref);
      } catch (error) {
        console.error('File upload error: ', error);
        toast({ variant: 'destructive', title: 'エラー', description: 'ファイルアップロードに失敗しました。' });
        setIsUploading(false);
        return;
      } finally {
        setIsUploading(false);
      }
    }


    try {
      if (debt) {
        // Update existing debt
        const debtRef = doc(db, 'debts', debt.id);
        await updateDoc(debtRef, {
            ...values,
            borrowerId: borrowerId,
            borrowerName: borrowerName,
            issueDate: format(values.issueDate, 'yyyy-MM-dd'),
            dueDate: format(new Date(new Date(values.issueDate).setMonth(new Date(values.issueDate).getMonth() + values.installments)), 'yyyy-MM-dd'),
            loanAgreementUrl: loanAgreementUrl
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
            borrowerId: borrowerId,
            borrowerName: borrowerName,
            status: 'アクティブ' as const,
            outstandingBalance: values.amount,
            issueDate: format(values.issueDate, 'yyyy-MM-dd'),
            dueDate: format(new Date(new Date(values.issueDate).setMonth(new Date(values.issueDate).getMonth() + values.installments)), 'yyyy-MM-dd'),
            repayments: repayments,
            createdAt: serverTimestamp(),
            loanAgreementUrl: loanAgreementUrl,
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
              name="borrowerName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>借り手</FormLabel>
                   <div className="relative">
                     <Combobox
                       value={field.value}
                       onChange={(value: string) => {
                          field.onChange(value)
                          const selectedBorrower = borrowers?.find(b => b.name === value);
                          form.setValue('borrowerId', selectedBorrower?.id);
                       }}
                     >
                        <div className="relative">
                            <ComboboxInput
                                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                                placeholder="名前を検索または新規入力"
                                displayValue={(name: string) => name}
                                onChange={(event) => field.onChange(event.target.value)}
                                onBlur={field.onBlur}
                                autoComplete="off"
                            />
                            <Combobox.Button className="absolute inset-y-0 right-0 flex items-center pr-2">
                                <ChevronsUpDown className="h-4 w-4 text-gray-400" aria-hidden="true" />
                            </Combobox.Button>
                        </div>
                        <ComboboxOptions className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md bg-popover py-1 text-base shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm">
                        {uniqueBorrowerNames?.filter(name => name.toLowerCase().includes(field.value?.toLowerCase() ?? '')).map((name) => (
                            <ComboboxOption
                            key={name}
                            value={name}
                            className="group relative cursor-default select-none py-2 pl-10 pr-4 text-popover-foreground data-[focus]:bg-accent data-[focus]:text-accent-foreground"
                            >
                            {({ selected }) => (
                                <>
                                <span className={`block truncate ${selected ? 'font-medium' : 'font-normal'}`}>
                                    {name}
                                </span>
                                {selected ? (
                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-primary">
                                    <Check className="h-5 w-5" aria-hidden="true" />
                                    </span>
                                ) : null}
                                </>
                            )}
                            </ComboboxOption>
                        ))}
                        </ComboboxOptions>
                    </Combobox>
                   </div>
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
            <FormItem>
                <FormLabel>借用書</FormLabel>
                 <div {...getRootProps()} className={cn("flex justify-center items-center w-full px-6 py-10 border-2 border-dashed rounded-md cursor-pointer hover:border-primary transition-colors", isDragActive && "border-primary bg-primary/10")}>
                    <input {...getInputProps()} />
                    {isUploading ? (
                        <div className="flex flex-col items-center gap-2">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            <p className="text-sm text-muted-foreground">アップロード中...</p>
                        </div>
                    ) : file ? (
                        <div className="flex items-center gap-2 text-green-600">
                           <FileIcon className="h-8 w-8" />
                           <span className="font-medium">{file.name}</span>
                           <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); setFile(null); }}>
                               <XCircle className="h-5 w-5" />
                           </Button>
                        </div>
                    ) : existingAgreementUrl ? (
                         <div className="flex items-center gap-2 text-blue-600">
                           <FileIcon className="h-8 w-8" />
                           <a href={existingAgreementUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline" onClick={e => e.stopPropagation()}>アップロード済みファイル</a>
                            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); setExistingAgreementUrl(null); }}>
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
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
                キャンセル
              </Button>
              <Button type="submit" className='btn-gradient' disabled={isUploading}>
                {isUploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
