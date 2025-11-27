'use client';
import React, { useRef, useState } from 'react';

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
    <div className="p-4">
      <div
        className="h-16 w-16 bg-gray-200 flex items-center justify-center cursor-pointer"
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
          <img src={preview} alt="preview" className="h-full w-full object-cover rounded" />
        ) : (
          <span className="text-xs text-gray-500">ロゴなし</span>
        )}
      </div>
    </div>
  );
}
