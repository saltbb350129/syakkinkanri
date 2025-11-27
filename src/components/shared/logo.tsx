'use client';
import React, { useRef, useState, useEffect } from 'react';
import Image from 'next/image';

export default function LogoUploader() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [iconUrl, setIconUrl] = useState<string | null>(null);

  // ページ読み込み時に localStorage から復元
  useEffect(() => {
    const saved = localStorage.getItem('app-icon');
    if (saved) {
      setIconUrl(JSON.parse(saved));
    }
  }, []);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    setIconUrl(url);
    localStorage.setItem('app-icon', JSON.stringify(url)); // 保存
  };

  return (
    <div className="flex items-center gap-2 p-2">
      <div
        className="h-10 w-10 rounded-lg bg-gray-200 flex items-center justify-center cursor-pointer overflow-hidden"
        onClick={handleClick}
      >
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/*"
          onChange={handleChange}
        />
        {iconUrl ? (
          <Image src={iconUrl} alt="App Logo" width={40} height={40} className="object-cover rounded-lg" />
        ) : (
          <span className="text-xs text-gray-500">ロゴなし</span>
        )}
      </div>
      <h1 className="text-xl font-bold silver-gradient-text group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
