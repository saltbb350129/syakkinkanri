'use client';
import {
  collection,
  onSnapshot,
  query,
  where,
  type CollectionReference,
  type Query,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { useFirestore } from '../provider';
import { errorEmitter } from '../error-emitter';
import { FirestorePermissionError } from '../errors';

export function useCollection<T>(ref: Query | CollectionReference | null) {
  const [data, setData] = useState<T[]>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ref) {
        setLoading(false);
        return;
    }
    const unsubscribe = onSnapshot(ref, 
      (snapshot) => {
        const allData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as T[];
        setData(allData);
        setLoading(false);
      },
      (error) => {
        const permissionError = new FirestorePermissionError({
            path: 'path' in ref ? ref.path : ref.toString(),
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [ref]);

  return { data, loading };
}
