'use client';
import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../ui/button';
import { Edit2 } from 'lucide-react';

export default function Logo() {
  const [logo, setLogo] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // クライアントサイドでのみlocalStorageからロゴを読み込む
    const savedLogo = localStorage.getItem('app-logo');
    if (savedLogo) {
      setLogo(savedLogo);
    }
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setLogo(base64String);
        // ローカルストレージに保存
        localStorage.setItem('app-logo', base64String);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex items-center gap-2 p-2">
      <div className="group relative h-10 w-10 rounded-lg flex items-center justify-center border-2 border-dashed">
        {logo ? (
          <img src={logo} alt="logo" className="h-full w-full object-cover rounded-lg" />
        ) : (
          <span className="text-xs text-muted-foreground text-center">ロゴ</span>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="absolute inset-0 h-full w-full bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-lg"
          onClick={handleEditClick}
        >
          <Edit2 className="h-5 w-5 text-white" />
        </Button>
      </div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImageChange}
        accept="image/*"
        className="hidden"
      />
      <h1 className="text-4xl font-extrabold bg-gradient-to-r from-gray-300 via-gray-500 to-gray-700 bg-clip-text text-transparent group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
