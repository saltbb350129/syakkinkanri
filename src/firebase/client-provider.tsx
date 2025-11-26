'use client';

import { PropsWithChildren, useEffect, useState } from 'react';
import { FirebaseApp } from 'firebase/app';
import { Auth } from 'firebase/auth';
import { Firestore } from 'firebase/firestore';

import { initializeFirebase, FirebaseProvider } from '@/firebase';

let firebaseApp: FirebaseApp | undefined;
let firestore: Firestore | undefined;
let auth: Auth | undefined;

export function FirebaseClientProvider({ children }: PropsWithChildren) {
  const [firebaseReady, setFirebaseReady] = useState(false);

  useEffect(() => {
    if (firebaseReady) {
      return;
    }
    const { app, db, auth: authInstance } = initializeFirebase();
    firebaseApp = app;
    firestore = db;
    auth = authInstance;
    setFirebaseReady(true);
  }, [firebaseReady]);

  if (!firebaseApp || !firestore || !auth) {
    return null;
  }

  return (
    <FirebaseProvider
      firebaseApp={firebaseApp}
      firestore={firestore}
      auth={auth}
    >
      {children}
    </FirebaseProvider>
  );
}
