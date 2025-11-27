'use client';

import { useState, useRef } from "react";
import { useFirestore, useUser } from "@/firebase";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { doc, setDoc } from "firebase/firestore";
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import Logo from "@/components/shared/logo";


export default function SettingsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useUser();

  const isAdmin = user?.uid === "IA8VP4JMiBQ5BkQ5JLaHaa0YwiZ2";

  const db = useFirestore();
  const storage = getStorage();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };
  
  const handleUpload = async () => {
    if (!file || !db || !isAdmin) return;

    setIsUploading(true);
    const toastId = toast({ title: 'アップロード中...', description: 'ロゴをアップロードしています。' });
    
    try {
      const storageRef = ref(storage, `logos/app-logo.png`);
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);

      await setDoc(doc(db, "settings", "logo"), { url: downloadURL });
      
      toastId.update({ id: toastId.id, title: '成功', description: 'ロゴをアップロードしました。' });

      setFile(null);
      if(fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Upload error", error);
      toastId.update({ id: toastId.id, variant: 'destructive', title: 'エラー', description: 'ロゴのアップロードに失敗しました。' });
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
              {isAdmin 
                ? "新しいロゴをアップロードして、アプリケーションのブランディングを更新します。"
                : "現在のアプリケーションロゴです。変更権限がありません。"
              }
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
             <div className="space-y-2">
                <h3 className="text-sm font-medium">現在のロゴ</h3>
                <div className="w-40 h-40 rounded-lg border border-dashed flex items-center justify-center p-2">
                  <Logo />
                </div>
            </div>
            {isAdmin && (
              <>
                <div className="space-y-2">
                    <h3 className="text-sm font-medium">新しいロゴをアップロード</h3>
                    <Input type="file" accept="image/*" onChange={handleFileChange} ref={fileInputRef} />
                </div>
                <Button onClick={handleUpload} disabled={!file || isUploading} className="btn-gradient">
                  {isUploading ? 'アップロード中...' : 'アップロード'}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
