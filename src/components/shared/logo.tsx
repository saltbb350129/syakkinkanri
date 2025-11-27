'use client';
import React, { useRef, useEffect, useState } from 'react';
import Image from 'next/image';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { initializeFirebase } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

// Initialize Firebase services
const { firestore, firebaseApp } = initializeFirebase();
const storage = getStorage(firebaseApp);


export function Logo() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  // FirestoreからロゴURLを読み込む
  useEffect(() => {
    const fetchLogo = async () => {
      setIsLoading(true);
      try {
        const docRef = doc(firestore, 'settings', 'logo');
        const snapshot = await getDoc(docRef);
        const url = snapshot.data()?.url;
        if (url) {
          setIconUrl(url);
        }
      } catch (error) {
        console.error("Failed to fetch logo:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchLogo();
  }, []);

  // クリックでファイル選択
  const handleClick = () => {
    if (isUploading) return;
    fileInputRef.current?.click();
  };

  // ファイル選択後の処理
  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const logoRef = storageRef(storage, `logos/app-logo.png`);
      await uploadBytes(logoRef, file);
      const downloadURL = await getDownloadURL(logoRef);

      await setDoc(doc(firestore, 'settings', 'logo'), { url: downloadURL });

      setIconUrl(downloadURL);
      toast({ title: "ロゴを更新しました。" });
    } catch (error) {
       console.error("Upload failed:", error);
       toast({ title: "ロゴのアップロードに失敗しました。", variant: "destructive" });
    } finally {
        setIsUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-2 p-2 w-full">
      <div
        className="relative group size-8 rounded-md flex items-center justify-center shrink-0 cursor-pointer"
        onClick={handleClick}
      >
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/*"
          onChange={handleChange}
          disabled={isUploading}
        />
        {isLoading ? (
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        ) : isUploading ? (
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
        ) : iconUrl ? (
          <Image src={iconUrl} alt="App Logo" width={40} height={40} className="rounded-lg object-cover" />
        ) : (
          <div className="w-full h-full rounded-lg bg-muted flex items-center justify-center text-xs text-muted-foreground text-center">
            ロゴ
          </div>
        )}
      </div>
      <h1 className="text-2xl font-bold silver-gradient-text truncate group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
