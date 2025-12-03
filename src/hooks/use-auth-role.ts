'use client';

import { useState, useEffect } from 'react';
import { useUser } from '@/firebase';

type UserRole = 'admin' | 'editor' | null;

export function useAuthRole() {
  const { user, isUserLoading } = useUser();
  const [role, setRole] = useState<UserRole>(null);
  
  useEffect(() => {
    if (isUserLoading) {
      return; // Wait until user object is available
    }

    if (!user || !user.email) {
      setRole(null);
      return;
    }

    const username = user.email.split('@')[0];
    if (username === 'admin') {
      setRole('admin');
    } else if (username === 'editor') {
      setRole('editor');
    } else {
      setRole(null);
    }
  }, [user, isUserLoading]);

  return { role, isLoading: isUserLoading };
}
