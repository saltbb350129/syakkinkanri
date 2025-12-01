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

    if (!user) {
      setRole(null);
      return;
    }

    if (user.email === 'admin@example.com') {
      setRole('admin');
    } else if (user.email === 'editor@example.com') {
      setRole('editor');
    } else {
      setRole(null);
    }
  }, [user, isUserLoading]);

  return { role, isLoading: isUserLoading };
}
