'use client';
import Image from 'next/image';

export function Logo() {
  return (
    <div className="flex items-center gap-2 p-2 w-full">
      <div className="relative group size-8 rounded-md flex items-center justify-center shrink-0">
        <Image
          src="https://firebasestorage.googleapis.com/v0/b/w-yachin-kanban.appspot.com/o/logos%2Fapp-logo.png?alt=media&token=8f0aeb22-10a2-4b96-a3e3-ba0066934af9"
          alt="App Logo"
          width={40}
          height={40}
          className="rounded-lg object-cover"
        />
      </div>
      <h1 className="text-2xl font-bold silver-gradient-text truncate group-data-[collapsible=icon]:hidden">
        借金管理
      </h1>
    </div>
  );
}
