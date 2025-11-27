'use client';
import React from 'react';

export default function Logo() {
  return (
    <div className="flex items-center gap-2 p-2">
      <div className="h-10 w-10 rounded-lg flex items-center justify-center border-2 border-dashed">
        <span className="text-xs text-muted-foreground text-center">ロゴ</span>
      </div>
      <h1 className="text-4xl font-extrabold bg-gradient-to-r from-gray-300 via-gray-500 to-gray-700 bg-clip-text text-transparent group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
