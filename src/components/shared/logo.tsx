'use client';
import React, { useRef, useState, useEffect } from 'react';
import { Building, ImageUp, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { useUser, useFirestore } from '@/firebase';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { initializeFirebase } from '@/firebase';

interface LogoProps {
  icon: string | null;
  setIcon: (icon: string | null) => void;
}

export function Logo({ icon, setIcon }: LogoProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const checkAdminRole = async () => {
      if (user && db) {
        const adminRoleRef = doc(db, 'roles_admin', user.uid);
        try {
          const docSnap = await getDoc(adminRoleRef);
          setIsAdmin(docSnap.exists());
        } catch (error) {
          console.error("Error checking admin role:", error);
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
      }
    };
    checkAdminRole();
  }, [user, db]);

  const handleIconChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = event.target.files?.[0];
    if (file && db) {
      setIsUploading(true);
      try {
        const { firebaseApp } = initializeFirebase();
        const storage = getStorage(firebaseApp, "gs://w-yachin-kanban.appspot.com");
        const logoStorageRef = storageRef(storage, 'logos/app-logo.png');
        
        await uploadBytes(logoStorageRef, file);
        const downloadURL = await getDownloadURL(logoStorageRef);

        const settingsDocRef = doc(db, 'settings', 'logo');
        await setDoc(settingsDocRef, { url: downloadURL });
        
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
    <div className="flex items-center justify-center gap-2 p-2 w-full">
      <div
        className="relative group size-8 rounded-md flex items-center justify-center transition-all group-data-[collapsible=icon]:size-6 shrink-0"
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
          <Image src={icon} alt="アプリロゴ" layout="fill" className="rounded-md object-cover" />
        ) : (
          <div className="bg-muted rounded-md w-full h-full flex items-center justify-center">
            <Building className="text-muted-foreground" />
          </div>
        )}
        {isAdmin && (
          <div className="absolute inset-0 bg-black/50 rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            {isUploading ? (
              <Loader2 className="h-4 w-4 text-white animate-spin" />
            ) : (
              <ImageUp className="h-4 w-4 text-white" />
            )}
          </div>
        )}
      </div>
      <h1 className="text-xl font-bold gold-gradient-text truncate group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
