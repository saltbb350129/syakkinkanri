'use client';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Button } from '../ui/button';
import { Edit2, Loader2 } from 'lucide-react';
import { getStorage, ref, uploadBytes, getDownloadURL, Storage } from 'firebase/storage';
import { useFirebase } from '@/firebase';

const LOGO_STORAGE_PATH = 'app-assets/logo.png';

export default function Logo() {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Get firebase services availability from the provider
  const { areServicesAvailable } = useFirebase();

  // Memoize the storage instance, so it's stable.
  // It will be null until firebase is ready.
  const storage = useMemo(() => {
    if (areServicesAvailable) {
      return getStorage();
    }
    return null;
  }, [areServicesAvailable]);

  const fetchLogo = useCallback(async (storageInstance: Storage) => {
    setIsLoading(true);
    try {
      const logoRef = ref(storageInstance, LOGO_STORAGE_PATH);
      const url = await getDownloadURL(logoRef);
      // Add a timestamp to break the cache when a new logo is uploaded
      setLogoUrl(`${url}?t=${new Date().getTime()}`);
    } catch (error: any) {
      if (error.code === 'storage/object-not-found') {
        setLogoUrl(null); // No logo exists, this is not an error state.
      } else {
        console.error('Error fetching logo:', error);
        setLogoUrl(null); // Set to null on other errors
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Effect to fetch the logo only when storage is available.
  useEffect(() => {
    if (storage) {
      fetchLogo(storage);
    } else {
      // If storage is not available (yet), stay in loading state.
      setIsLoading(true);
    }
  }, [storage, fetchLogo]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !storage) return;

    setIsUploading(true);
    try {
      const logoRef = ref(storage, LOGO_STORAGE_PATH);
      await uploadBytes(logoRef, file);
      // After upload, fetch the new URL to update the display
      await fetchLogo(storage);
    } catch (error) {
      console.error('Error uploading logo:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleEditClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex items-center gap-2 p-2">
      <div className="group relative h-10 w-10 rounded-lg flex items-center justify-center border-2 border-dashed">
        {isLoading || isUploading ? (
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        ) : logoUrl ? (
          <img src={logoUrl} alt="logo" className="h-full w-full object-cover rounded-lg" />
        ) : (
          <span className="text-xs text-muted-foreground text-center">ロゴ</span>
        )}
        {!isUploading && !isLoading && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute inset-0 h-full w-full bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-lg"
            onClick={handleEditClick}
          >
            <Edit2 className="h-5 w-5 text-white" />
          </Button>
        )}
      </div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImageChange}
        accept="image/png, image/jpeg, image/gif, image/webp"
        className="hidden"
      />
      <h1 className="text-4xl font-extrabold bg-gradient-to-r from-gray-300 via-gray-500 to-gray-700 bg-clip-text text-transparent group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
