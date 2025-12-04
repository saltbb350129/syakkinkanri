'use client';

import { useState, useEffect } from 'react';
import { useUser, useFirestore } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';

type UserRole = 'admin' | 'editor' | null;

export function useAuthRole() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const [role, setRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (isUserLoading || !db) {
      setIsLoading(true);
      return; 
    }

    if (!user) {
      setRole(null);
      setIsLoading(false);
      return;
    }

    const checkRole = async () => {
      setIsLoading(true);
      const uid = user.uid;

      // 1. Check for 'admin' role first
      const adminDocRef = doc(db, 'roles_admin', uid);
      const adminDocSnap = await getDoc(adminDocRef);

      if (adminDocSnap.exists()) {
        setRole('admin');
        setIsLoading(false);
        return;
      }

      // 2. If not admin, check for 'editor' role
      const editorDocRef = doc(db, 'roles_editor', uid);
      const editorDocSnap = await getDoc(editorDocRef);

      if (editorDocSnap.exists()) {
        setRole('editor');
        setIsLoading(false);
        return;
      }
      
      // 3. If neither, set role to null
      setRole(null);
      setIsLoading(false);
    };

    checkRole();
  }, [user, isUserLoading, db]);

  return { role, isLoading };
}
