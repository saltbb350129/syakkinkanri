'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { doc, setDoc } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

export default function SignupPage() {
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const auth = useAuth();
  const db = useFirestore();
  const router = useRouter();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    const email = `${id}@example.com`;

    if (id === 'admin' && password !== '350129') {
        setError('指定されたパスワードと一致しません。');
        return;
    } else if (id === 'editor' && password !== '000022') {
        setError('指定されたパスワードと一致しません。');
        return;
    } else if (id !== 'admin' && id !== 'editor') {
        setError('IDは "admin" または "editor" である必要があります。');
        return;
    }


    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Add role to Firestore
      const roleCollection = id === 'admin' ? 'roles_admin' : 'roles_editor';
      const roleDocRef = doc(db, roleCollection, user.uid);
      const roleData = { role: id };

      setDoc(roleDocRef, roleData)
        .then(() => {
            // After successful role creation, redirect to dashboard
            router.push('/dashboard');
        })
        .catch(async (firestoreError) => {
            // Firestore write failed, emit contextual error
            const permissionError = new FirestorePermissionError({
                path: roleDocRef.path,
                operation: 'create',
                requestResourceData: roleData,
            });
            errorEmitter.emit('permission-error', permissionError);

            // IMPORTANT: Delete the created user if role setting fails to prevent inconsistent state
            if (user) {
                await deleteUser(user);
            }
        });

    } catch (err: any) {
       if (err.code === 'auth/email-already-in-use') {
        setError('このIDは既に使用されています。');
      } else if (err.code === 'auth/configuration-not-found') {
        setError('Firebase Authenticationでメール/パスワード認証が有効になっていません。Firebaseコンソールで設定を確認してください。');
      } else {
        console.error("Signup Error:", err);
        setError('サインアップ中にエラーが発生しました。');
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
                placeholder="admin または editor"
                value={id}
                onChange={(e) => setId(e.target.value)}
                required
              />
               <p className="text-xs text-muted-foreground">管理者: admin, 編集者: editor</p>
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
               <p className="text-xs text-muted-foreground">管理者: 350129, 編集者: 000022</p>
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
            <Button type="submit" className="w-full btn-gradient">
              サインアップ
            </Button>
          </form>
          <div className="mt-4 text-center text-sm">
            すでにアカウントをお持ちですか？{' '}
            <Link href="/login" className="underline">
              ログイン
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
