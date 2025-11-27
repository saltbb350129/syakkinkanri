'use client';
import React, { useRef, useState } from 'react';
import Image from 'next/image';

export default function LogoTest() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setPreview(url);
    }
  };

  return (
    <div className="flex items-center gap-2 p-2">
      {/* ロゴ部分 */}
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
        {preview ? (
          <Image
            src={preview}
            alt="preview"
            width={40}
            height={40}
            className="object-cover rounded-lg"
          />
        ) : (
          <span className="text-xs text-gray-500">ロゴなし</span>
        )}
      </div>

      {/* タイトル部分 */}
      <h1 className="text-xl font-bold silver-gradient-text group-data-[collapsible=icon]:hidden">
        家賃・看板管理
      </h1>
    </div>
  );
}
