'use client';

import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { getStorage, ref, uploadBytes } from 'firebase/storage';
import { useState } from 'react';
import { useFirebaseApp } from '@/firebase';
import { Loader } from 'lucide-react';

export default function SettingsPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const app = useFirebaseApp();


  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setSelectedFile(event.target.files[0]);
    }
  };

  const handleLogoUpload = async () => {
    if (!selectedFile) {
      toast({
        variant: 'destructive',
        title: 'エラー',
        description: 'ロゴファイルを選択してください。',
      });
      return;
    }

    if (!app) {
        toast({
            variant: 'destructive',
            title: 'エラー',
            description: '認証サービスが利用できません。',
          });
        return;
    }

    setIsUploading(true);
    try {
      const storage = getStorage(app);
      const logoRef = ref(storage, 'logos/app-logo.png');

      await uploadBytes(logoRef, selectedFile);

      // 古いロゴのURLをlocalStorageから削除して再取得を強制する
      localStorage.removeItem('fixedLogoUrl');

      toast({
        title: '成功',
        description: 'ロゴが正常にアップロードされました。ページをリロードすると反映されます。',
      });
    } catch (error) {
      console.error('Logo upload error:', error);
      toast({
        variant: 'destructive',
        title: 'エラー',
        description: 'ロゴのアップロード中にエラーが発生しました。',
      });
    } finally {
      setIsUploading(false);
      setSelectedFile(null);
    }
  };


  return (
    <>
      <PageHeader
        title="設定"
        description="アプリケーション全体の設定と個人設定を行います。"
      />
      <div className="max-w-2xl mx-auto grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>ロゴ管理</CardTitle>
            <CardDescription>
              アプリケーションのロゴを更新します。推奨サイズは128x128ピクセルです。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid w-full max-w-sm items-center gap-2">
              <Label htmlFor="logo-upload">ロゴファイル</Label>
              <Input id="logo-upload" type="file" accept="image/png, image/jpeg" onChange={handleFileChange} />
            </div>
          </CardContent>
          <CardFooter>
            <Button onClick={handleLogoUpload} disabled={isUploading || !selectedFile} className="btn-gradient">
              {isUploading ? (
                <>
                  <Loader className="mr-2 h-4 w-4 animate-spin" />
                  アップロード中...
                </>
              ) : (
                'ロゴを保存'
              )}
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>手数料管理</CardTitle>
            <CardDescription>
              借金に対する全体的または個別の手数料を設定します。これらの設定は新しい借金に適用されます。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid w-full max-w-sm items-center gap-2">
              <Label htmlFor="late-fee">全体的な延滞手数料 (%)</Label>
              <Input id="late-fee" type="number" placeholder="例: 5" defaultValue="5" />
              <p className="text-sm text-muted-foreground">延滞額のパーセンテージを延滞手数料として請求します。</p>
            </div>
          </CardContent>
          <CardFooter>
            <Button className="btn-gradient">変更を保存</Button>
          </CardFooter>
        </Card>
      </div>
    </>
  );
}
