
'use client';

import { useState, useEffect, useMemo } from 'react';
import { useUser, useFirestore, useDoc } from '@/firebase';
import { doc } from 'firebase/firestore';

type UserRole = 'admin' | 'editor' | null;

export function useUserRole() {
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  
  const adminRoleRef = useMemo(() => 
    db && user ? doc(db, 'roles_admin', user.uid) : null
  , [db, user]);

  const editorRoleRef = useMemo(() =>
    db && user ? doc(db, 'roles_editor', user.uid) : null
  , [db, user]);

  const { data: adminDoc, isLoading: adminLoading } = useDoc(adminRoleRef);
  const { data: editorDoc, isLoading: editorLoading } = useDoc(editorRoleRef);
  
  const [role, setRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Determine loading state
    const loading = isUserLoading || adminLoading || editorLoading;
    setIsLoading(loading);

    if (loading) {
      // Still loading, don't determine role yet
      return;
    }

    if (!user) {
      setRole(null);
      return;
    }
    
    if (adminDoc) {
      setRole('admin');
    } else if (editorDoc) {
      setRole('editor');
    } else {
      setRole(null);
    }
  }, [user, adminDoc, editorDoc, isUserLoading, adminLoading, editorLoading]);

  return { role, isLoading };
}
