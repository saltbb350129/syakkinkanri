
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, createUserWithEmailAndPasswordNonBlocking } from '@/firebase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function SignupPage() {
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const auth = useAuth();
  const router = useRouter();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!auth) {
      setError('認証サービスの初期化に失敗しました。');
      return;
    }
    try {
      const email = `${id}@example.com`;
      await createUserWithEmailAndPasswordNonBlocking(auth, email, password);
      setSuccess(`ユーザー「${id}」が正常に作成されました。ログインページにリダイレクトします...`);
      setTimeout(() => {
        router.push('/login');
      }, 3000);
    } catch (err: any) {
      switch (err.code) {
        case 'auth/email-already-in-use':
          setError('このIDは既に使用されています。');
          break;
        case 'auth/weak-password':
          setError('パスワードは6文字以上で入力してください。');
          break;
        default:
          setError('アカウントの作成中にエラーが発生しました。');
          break;
      }
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">サインアップ</CardTitle>
          <CardDescription>新しいアカウントを作成します</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSignup} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="id">ID</Label>
              <Input
                id="id"
                type="text"
                placeholder="例: admin"
                value={id}
                onChange={(e) => setId(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">パスワード</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
            {success && <p className="text-green-500 text-sm">{success}</p>}
            <Button type="submit" className="w-full btn-gradient" disabled={!!success}>
              アカウント作成
            </Button>
            <div className="mt-4 text-center text-sm">
              すでにアカウントをお持ちですか？{' '}
              <Link href="/login" className="underline">
                ログイン
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
