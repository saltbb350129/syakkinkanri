'use client';
import React, { useRef, useState, useEffect } from 'react';
import { Building, ImageUp, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { useUser, useFirestore } from '@/firebase';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { initializeFirebase } from '@/firebase';
import { Button } from '@/components/ui/button';

export function Logo() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useUser();
  const db = useFirestore();
  const { toast } = useToast();

  const [icon, setIcon] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCheckingAdmin, setIsCheckingAdmin] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const fetchIcon = async () => {
      const cachedIcon = localStorage.getItem('app-icon');
      if (cachedIcon && cachedIcon !== 'null') {
        setIcon(JSON.parse(cachedIcon));
        // No return here, to allow re-fetching in case it changed
      }
      try {
        if (!db) return;
        const settingsDocRef = doc(db, 'settings', 'logo');
        const docSnap = await getDoc(settingsDocRef);
        if (docSnap.exists()) {
          const downloadURL = docSnap.data().url;
          setIcon(downloadURL);
          localStorage.setItem('app-icon', JSON.stringify(downloadURL));
        } else {
           if (!cachedIcon || cachedIcon === 'null') {
             setIcon(null);
           }
           localStorage.setItem('app-icon', 'null');
        }
      } catch (error) {
        console.error("Error fetching logo from Firestore:", error);
      }
    };
    
    if (db) fetchIcon();
  }, [db]);
  
  useEffect(() => {
    const checkAdminRole = async () => {
      if (user && db) {
        setIsCheckingAdmin(true);
        const adminRoleRef = doc(db, 'roles_admin', user.uid);
        try {
          const docSnap = await getDoc(adminRoleRef);
          setIsAdmin(docSnap.exists());
        } catch (error) {
          console.error("Error checking admin role:", error);
          setIsAdmin(false);
        } finally {
          setIsCheckingAdmin(false);
        }
      } else if (!user) { // If user is explicitly null (logged out)
        setIsAdmin(false);
        setIsCheckingAdmin(false);
      }
    };
    
    if (db) checkAdminRole();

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
  
  const handleButtonClick = () => {
    if (isAdmin && !isUploading) {
      fileInputRef.current?.click();
    }
  };

  return (
    <div className="flex flex-col items-center gap-2 p-2 w-full">
      <div className="flex items-center justify-center gap-2 w-full">
        <div className="relative group size-8 rounded-md flex items-center justify-center shrink-0">
          {icon ? (
            <Image src={icon} alt="アプリロゴ" layout="fill" className="rounded-md object-cover" />
          ) : (
            <div className="bg-muted rounded-md w-full h-full flex items-center justify-center">
              <Building className="text-muted-foreground" />
            </div>
          )}
        </div>
        <h1 className="text-2xl font-bold silver-gradient-text truncate group-data-[collapsible=icon]:hidden">
          借金管理
        </h1>
      </div>
      
      {isCheckingAdmin ? (
        <div className="w-full pt-2 group-data-[collapsible=icon]:hidden flex justify-center">
            <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      ) : isAdmin && (
        <div className="w-full pt-2 group-data-[collapsible=icon]:hidden">
          <input 
            type="file" 
            ref={fileInputRef}
            className="hidden" 
            onChange={handleIconChange}
            accept="image/*"
            disabled={isUploading}
          />
          <Button 
            variant="outline" 
            size="sm" 
            className="w-full"
            onClick={handleButtonClick}
            disabled={isUploading}
          >
            {isUploading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ImageUp className="mr-2 h-4 w-4" />
            )}
            ロゴを更新
          </Button>
        </div>
      )}
    </div>
  );
}
