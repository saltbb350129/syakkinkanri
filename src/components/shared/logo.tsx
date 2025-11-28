'use client';
import React, { useRef, useState, useEffect } from 'react';

export default function Logo() {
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
    // Note: Saving blob URL to localStorage isn't ideal as it's tied to session.
    // A better approach would be to read the file as a Data URL.
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      localStorage.setItem('app-icon', JSON.stringify(dataUrl)); // 保存
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex items-center gap-2 p-2">
      <div
        className="group relative h-10 w-10 rounded-lg bg-gray-200 flex items-center justify-center cursor-pointer overflow-hidden border-2 border-dashed"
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
          <img src={iconUrl} alt="App Logo" className="h-full w-full object-cover rounded-lg" />
        ) : (
          <span className="text-xs text-muted-foreground text-center">ロゴ</span>
        )}
      </div>
      <h1 className="text-4xl font-extrabold bg-gradient-to-r from-gray-300 via-gray-500 to-gray-700 bg-clip-text text-transparent group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
