'use client';
import React, { useState, useRef } from 'react';
import Image from 'next/image';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Skeleton } from '../ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useUser } from '@/firebase/provider';


export default function Logo() {
  const db = useFirestore();
  const { toast } = useToast();
  const { user } = useUser();
  const storage = getStorage();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAdmin = user?.uid === "IA8VP4JMiBQ5BkQ5JLaHaa0YwiZ2";


  const logoDocRef = useMemoFirebase(() => db ? doc(db, 'settings', 'logo') : null, [db]);
  const { data: logoData, isLoading } = useDoc<{ url: string }>(logoDocRef);
  
  const logoUrl = logoData?.url;

  const handleLogoClick = () => {
    if (isAdmin) {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const toastId = toast({ title: 'ロゴをアップロード中...', description: 'しばらくお待ちください。' });

      try {
        const storageRef = ref(storage, `logos/app-logo.png`);
        await uploadBytes(storageRef, file);
        const downloadURL = await getDownloadURL(storageRef);

        if (logoDocRef) {
          await setDoc(logoDocRef, { url: downloadURL });
        }

        toastId.update({ id: toastId.id, title: '成功', description: 'ロゴを更新しました。' });
      } catch (error) {
        console.error("Upload error", error);
        toastId.update({ id: toastId.id, variant: 'destructive', title: 'エラー', description: 'ロゴのアップロードに失敗しました。' });
      }
    }
  };

  return (
    <div className="flex items-center gap-2 p-2">
       <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept="image/*"
        disabled={!isAdmin}
      />
      <div
        className={`h-10 w-10 rounded-lg flex items-center justify-center overflow-hidden ${isAdmin ? 'cursor-pointer' : ''}`}
        title={isAdmin ? "ロゴを変更" : "ロゴ"}
        onClick={handleLogoClick}
      >
        {isLoading ? (
           <Skeleton className="h-10 w-10 rounded-lg" />
        ) : logoUrl ? (
          <Image src={logoUrl} alt="App Logo" width={40} height={40} className="object-cover rounded-lg" />
        ) : (
          <div className="h-10 w-10 rounded-lg flex items-center justify-center border-2 border-dashed">
            <span className="text-xs text-muted-foreground text-center">ロゴ</span>
          </div>
        )}
      </div>
       <h1 className="text-4xl font-extrabold bg-gradient-to-r from-gray-300 via-gray-500 to-gray-700 bg-clip-text text-transparent group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
