'use client';

import { useEffect } from 'react';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';

function SecurityRuleViolation({
  error,
}: {
  error: FirestorePermissionError;
}) {
  const { auth, path, operation } = error.context;
  const { uid } = auth || {};

  return (
    <div className="flex flex-col gap-2">
      <p>
        A Firestore security rule violation occurred. Check the browser console
        for more details.
      </p>
      <div className="text-xs">
        <p>
          <span className="font-bold">Operation:</span> {operation}
        </p>
        <p>
          <span className="font-bold">Path:</span> {path}
        </p>
        <p>
          <span className="font-bold">Authenticated:</span> {uid ? 'Yes' : 'No'}
          {uid && ` (UID: ${uid})`}
        </p>
      </div>
    </div>
  );
}

export function FirebaseErrorListener() {
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribe = errorEmitter.on('permission-error', (error) => {
      console.error(
        'Firestore Permission Error:',
        JSON.stringify(error.context, null, 2)
      );
      toast({
        variant: 'destructive',
        title: 'Firestore Permission Error',
        description: <SecurityRuleViolation error={error} />,
        duration: 10000,
      });
    });

    return () => unsubscribe();
  }, [toast]);

  return null;
}
