'use client';
import {
  createContext,
  useContext,
  PropsWithChildren,
  useMemo,
  ComponentType,
} from 'react';
import { FirebaseApp } from 'firebase/app';
import { Auth } from 'firebase/auth';
import { Firestore } from 'firebase/firestore';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';

export interface FirebaseContextValue {
  app: FirebaseApp;
  db: Firestore;
  auth: Auth;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(
  undefined
);

export function FirebaseProvider({
  children,
  firebaseApp,
  firestore,
  auth,
}: PropsWithChildren<{
  firebaseApp: FirebaseApp;
  firestore: Firestore;
  auth: Auth;
}>) {
  const value = useMemo(
    () => ({
      app: firebaseApp,
      db: firestore,
      auth: auth,
    }),
    [auth, firebaseApp, firestore]
  );
  return (
    <FirebaseContext.Provider value={value}>
      <FirebaseErrorListener />
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return context;
}

export function useFirebaseApp() {
  return useFirebase().app;
}

export function useFirestore() {
  return useFirebase().db;
}

export function useAuth() {
  return useFirebase().auth;
}

export function withFirebase<T extends object>(
  Component: ComponentType<T & FirebaseContextValue>
) {
  return function WithFirebaseComponent(props: T) {
    const firebase = useFirebase();
    return <Component {...props} {...firebase} />;
  };
}
