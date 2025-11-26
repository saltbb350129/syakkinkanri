import { getAuth } from 'firebase/auth';
import { initializeFirebase } from '.';

export type SecurityRuleContext = {
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  requestResourceData?: any;
};

export class FirestorePermissionError extends Error {
  public context: any;

  constructor(context: SecurityRuleContext) {
    const { auth } = initializeFirebase();
    const user = auth.currentUser;

    const authContext = user
      ? {
          uid: user.uid,
          token: {
            name: user.displayName,
            picture: user.photoURL,
            email: user.email,
            email_verified: user.emailVerified,
            phone_number: user.phoneNumber,
            firebase: {
              identities: {
                'google.com': user.providerData
                  .filter((p) => p.providerId === 'google.com')
                  .map((p) => p.uid),
              },
              sign_in_provider: user.providerId,
            },
          },
        }
      : null;

    const fullContext = {
      auth: authContext,
      method: context.operation,
      path: `/databases/(default)/documents/${context.path}`,
      request: {
        resource: context.requestResourceData
          ? { data: context.requestResourceData }
          : undefined,
      },
    };

    const message = `FirestoreError: Missing or insufficient permissions: The following request was denied by Firestore Security Rules:\n${JSON.stringify(
      fullContext,
      null,
      2
    )}`;

    super(message);
    this.name = 'FirestorePermissionError';
    this.context = fullContext;
  }
}
