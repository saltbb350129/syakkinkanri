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

function getPathFromRef(ref: Query | CollectionReference): string {
    if ('path' in ref) {
        return ref.path;
    }
    // For queries, we can't get a simple path. 
    // This is a limitation, but it's better than '[object Object]'.
    // A more robust solution might involve inspecting internal properties,
    // but that is brittle. For now, we'll indicate it's a query.
    try {
      // This is an internal property, but it's the best we can do for now.
      // @ts-ignore
      return ref._query.path.segments.join('/');
    } catch (e) {
      return 'invalid_query_path';
    }
}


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
            path: getPathFromRef(ref),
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
