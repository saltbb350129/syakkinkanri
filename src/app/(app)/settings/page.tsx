'use client';

import { useState, useEffect, useRef } from "react";
import { useFirestore, useDoc, useMemoFirebase } from "@/firebase";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';
import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const db = useFirestore();
  const storage = getStorage();

  const logoDocRef = useMemoFirebase(() => db ? doc(db, "settings", "logo") : null, [db]);
  const { data: logoData, isLoading } = useDoc<{url: string}>(logoDocRef);
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };
  
  const handleUpload = async () => {
    if (!file || !db) return;
    setIsUploading(true);
    try {
      const storageRef = ref(storage, `logos/app-logo.png`);
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);

      await setDoc(doc(db, "settings", "logo"), { url: downloadURL });
      
      toast({ title: '成功', description: 'ロゴをアップロードしました。' });
      setFile(null);
      if(fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Upload error", error);
      toast({ variant: 'destructive', title: 'エラー', description: 'ロゴのアップロードに失敗しました。' });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="設定"
        description="アプリケーションのロゴを管理します。"
      />
      <div className="max-w-2xl grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>ロゴ管理</CardTitle>
            <CardDescription>
              新しいロゴをアップロードして、アプリケーションのブランディングを更新します。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
             <div className="space-y-2">
                <h3 className="text-sm font-medium">現在のロゴ</h3>
                <div className="w-40 h-40 rounded-lg border border-dashed flex items-center justify-center">
                {isLoading ? (
                    <Skeleton className="w-full h-full" />
                ) : logoData?.url ? (
                    <Image src={logoData.url} alt="現在のロゴ" width={160} height={160} className="object-contain rounded-lg" />
                ) : (
                    <span className="text-xs text-muted-foreground">ロゴなし</span>
                )}
                </div>
            </div>
            <div className="space-y-2">
                <h3 className="text-sm font-medium">新しいロゴをアップロード</h3>
                <Input type="file" accept="image/*" onChange={handleFileChange} ref={fileInputRef} />
            </div>
            <Button onClick={handleUpload} disabled={!file || isUploading} className="btn-gradient">
              {isUploading ? 'アップロード中...' : 'アップロード'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
