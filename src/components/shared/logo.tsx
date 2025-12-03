'use client';
import React, { useRef, useState } from 'react';
import { Loader2, ImageUp } from 'lucide-react';
import Image from 'next/image';
import { useAuthRole } from '@/hooks/use-auth-role';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

interface LogoProps {
  icon: string | null;
  setIcon: (icon: string | null) => void;
}

export default function Logo({ icon, setIcon }: LogoProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { role } = useAuthRole();
  const isAdmin = role === 'admin';
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);

  const handleIconChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = event.target.files?.[0];
    if (file) {
      setIsUploading(true);
      try {
        // 1. Storageにアップロード
        const storage = getStorage();
        const logoStorageRef = storageRef(storage, 'logos/app-logo.png');
        await uploadBytes(logoStorageRef, file);
        const downloadURL = await getDownloadURL(logoStorageRef);

        // 2. URLをFirestoreに保存
        const db = getFirestore();
        const settingsDocRef = doc(db, 'settings', 'logo');
        await setDoc(settingsDocRef, { url: downloadURL });
        
        // 3. 表示を更新し、ローカルストレージにキャッシュ
        setIcon(downloadURL); 
        localStorage.setItem('app-icon', JSON.stringify(downloadURL));

        toast({ title: "ロゴを更新しました。" });
      } catch (error) {
        console.error("Logo upload failed:", error);
        toast({ title: "ロゴのアップロードに失敗しました。", variant: "destructive" });
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleIconClick = () => {
    if (!isAdmin || isUploading) return;
    fileInputRef.current?.click();
  };

  return (
    <div className="flex items-center gap-2 p-2">
      <div 
        className="relative group h-10 w-10 rounded-lg flex items-center justify-center border-2 border-dashed"
        onClick={isAdmin ? handleIconClick : undefined}
        style={{ cursor: isAdmin ? 'pointer' : 'default' }}
      >
        <input 
          type="file" 
          ref={fileInputRef}
          className="hidden" 
          onChange={handleIconChange}
          accept="image/*"
          disabled={!isAdmin || isUploading}
        />
        {icon ? (
          <Image src={icon} alt="icon" layout="fill" className="rounded-lg object-cover" />
        ) : (
          <div className="h-full w-full bg-muted rounded-lg" />
        )}
        {isAdmin && (
          <div className="absolute inset-0 bg-black/50 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            {isUploading ? (
              <Loader2 className="h-6 w-6 text-white animate-spin" />
            ) : (
              <ImageUp className="h-6 w-6 text-white" />
            )}
          </div>
        )}
      </div>
       <h1 className="text-4xl font-extrabold bg-gradient-to-r from-gray-300 via-gray-500 to-gray-700 bg-clip-text text-transparent group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
