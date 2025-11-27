'use client';
import React from 'react';
import Image from 'next/image';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { Skeleton } from '../ui/skeleton';

export default function Logo() {
  const db = useFirestore();
  const logoDocRef = useMemoFirebase(() => db ? doc(db, 'settings', 'logo') : null, [db]);
  const { data: logoData, isLoading } = useDoc<{ url: string }>(logoDocRef);
  
  const logoUrl = logoData?.url;

  return (
    <div className="flex items-center gap-2 p-2">
      <div
        className="h-10 w-10 rounded-lg flex items-center justify-center cursor-pointer overflow-hidden"
        title="ロゴ"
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
