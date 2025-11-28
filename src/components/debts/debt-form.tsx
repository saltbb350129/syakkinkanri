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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { useCollection, useFirestore } from '@/firebase';
import type { Borrower, Debt } from '@/lib/types';
import { addDoc, collection, doc, serverTimestamp, setDoc, updateDoc, Query } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useCallback, useEffect, useState, useMemo } from 'react';
import { CalendarIcon, UploadCloud, File as FileIcon, Loader2, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useDropzone } from 'react-dropzone';
import { v4 as uuidv4 } from 'uuid';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';


const formSchema = z.object({
  borrowerId: z.string().optional(),
  borrowerName: z.string().min(1, { message: '借り手の名前を入力してください。' }),
  amount: z.coerce.number().positive({ message: '金額は正の数で入力してください。'}),
  fee: z.coerce.number().min(0, { message: '手数料は0以上で入力してください。'}),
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
  
  const [borrowersQuery, setBorrowersQuery] = useState<Query | null>(null);

  useEffect(() => {
    if (db) {
      setBorrowersQuery(collection(db, 'borrowers'));
    }
  }, [db]);

  const { data: borrowers } = useCollection<Borrower>(borrowersQuery);

  const [newBorrowerName, setNewBorrowerName] = useState('');
  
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
      fee: 0,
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
        fee: debt.fee,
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
        fee: 0,
        installments: 12,
        issueDate: new Date(),
        loanReason: '',
      });
       setFile(null);
       setExistingAgreementUrl(null);
    }
  }, [debt, form, isOpen]);

  const handleAddNewBorrower = useCallback(async () => {
    if (!db || !newBorrowerName.trim()) {
      toast({ variant: 'destructive', title: 'エラー', description: '新しい借り手の名前を入力してください。'});
      return;
    }
    
    try {
      const newBorrowerRef = await addDoc(collection(db, 'borrowers'), { name: newBorrowerName.trim() });
      toast({ title: '成功', description: `「${newBorrowerName}」さんを新しい借り手として追加しました。`});
      form.setValue('borrowerId', newBorrowerRef.id);
      form.setValue('borrowerName', newBorrowerName.trim());
      setNewBorrowerName('');
    } catch (error) {
       toast({ variant: 'destructive', title: 'エラー', description: '新しい借り手の作成に失敗しました。'});
    }
  }, [db, newBorrowerName, form, toast]);
  

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!db) return;

    let borrowerId = values.borrowerId;
    let borrowerName = values.borrowerName;

    // Handle new borrower creation if no ID is present
    if (!borrowerId && borrowerName) {
        try {
            const newBorrowerRef = await addDoc(collection(db, 'borrowers'), { name: borrowerName });
            borrowerId = newBorrowerRef.id;
        } catch (error) {
            console.error('Error creating new borrower:', error);
            toast({ variant: 'destructive', title: 'エラー', description: '新しい借り手の作成に失敗しました。'});
            return;
        }
    }
    
    if(!borrowerId || !borrowerName){
      toast({ variant: 'destructive', title: 'エラー', description: '借り手を選択または入力してください。'});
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
      const debtData = {
            ...values,
            borrowerId: borrowerId,
            borrowerName: borrowerName,
            issueDate: format(values.issueDate, 'yyyy-MM-dd'),
            dueDate: format(new Date(new Date(values.issueDate).setMonth(new Date(values.issueDate).getMonth() + values.installments)), 'yyyy-MM-dd'),
            loanAgreementUrl: loanAgreementUrl
      };


      if (debt) {
        const debtRef = doc(db, 'debts', debt.id);
        await updateDoc(debtRef, debtData);
        toast({
          title: '成功',
          description: '借金情報が更新されました。',
        });
      } else {
        const repayments = Array(values.installments).fill({ paid: false });
        const newDebt = {
            ...debtData,
            status: 'アクティブ' as const,
            outstandingBalance: values.amount + values.fee,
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
      <DialogContent className="sm:max-w-xl grid-rows-[auto,minmax(0,1fr),auto] p-0 max-h-[90vh]">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle>{debt ? '借金の編集' : '新しい借金の追加'}</DialogTitle>
          <DialogDescription>
            {debt ? '借金の情報を編集します。' : '新しい借金の情報を入力してください。'}
          </DialogDescription>
        </DialogHeader>
        
        <div className="overflow-y-auto">
          <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} id="debt-form" className="space-y-4 p-6">
                
                <FormField
                    control={form.control}
                    name="borrowerName"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>借り手</FormLabel>
                        <Select
                            onValueChange={(value) => {
                                const selected = borrowers?.find(b => b.id === value);
                                field.onChange(selected?.name || '');
                                form.setValue('borrowerId', selected?.id || '');
                            }}
                            defaultValue={debt?.borrowerId}
                        >
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="既存の借り手を選択...">
                                    {field.value || "既存の借り手を選択..."}
                                </SelectValue>
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                            {borrowers?.map(b => (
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
                </div>
                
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
                  name="fee"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>手数料 (JPY)</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="3000" {...field} />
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
              </form>
            </Form>
        </div>

        <DialogFooter className="p-6 pt-4 border-t">
          <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
            キャンセル
          </Button>
          <Button type="submit" form="debt-form" className='btn-gradient' disabled={form.formState.isSubmitting || isUploading}>
            {(form.formState.isSubmitting || isUploading) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
