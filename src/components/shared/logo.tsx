'use client';
import React, { useRef, useState, useEffect } from 'react';
import Image from 'next/image';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { Skeleton } from '../ui/skeleton';

export default function Logo() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  const db = useFirestore();
  const logoDocRef = useMemoFirebase(() => db ? doc(db, 'settings', 'logo') : null, [db]);
  const { data: logoData, isLoading } = useDoc<{ url: string }>(logoDocRef);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !logoDocRef) return;

    setIsUploading(true);
    try {
      const storage = getStorage();
      const storageRef = ref(storage, `logos/app-logo.png`);
      
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);

      await setDoc(logoDocRef, { url: downloadURL });

    } catch (error) {
      console.error("Error uploading logo:", error);
      // You might want to show a toast notification here
    } finally {
      setIsUploading(false);
    }
  };
  
  const logoUrl = logoData?.url;

  return (
    <div className="flex items-center gap-2 p-2">
      <div
        className="h-10 w-10 rounded-lg flex items-center justify-center cursor-pointer overflow-hidden"
        onClick={handleClick}
        title="ロゴを変更"
      >
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/*"
          onChange={handleChange}
          disabled={isUploading}
        />
        {isLoading || isUploading ? (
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
