import { useCallback, useEffect, useState } from 'react';
import { useWallet } from './useWallet';

/**
 * Stored credential format
 */
export interface StoredCredential {
  id: string;
  hash: string;
  type: string;
  issuer: {
    address: string;
    name: string;
    did: string;
  };
  holder: string;
  issuanceDate: string;
  expirationDate?: string;
  claims: Record<string, unknown>;
  proof?: {
    type: string;
    created: string;
    proofValue: string;
  };
  rawCredential: object;
}

const STORAGE_KEY_PREFIX = 'did-credentials-';

/**
 * Hook for managing credential storage in localStorage
 */
export function useCredentialStorage() {
  const { address } = useWallet();
  const [credentials, setCredentials] = useState<StoredCredential[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const storageKey = `${STORAGE_KEY_PREFIX}${address?.toLowerCase() || 'anonymous'}`;

  // Load credentials from localStorage
  useEffect(() => {
    if (!address) {
      setCredentials([]);
      setIsLoading(false);
      return;
    }

    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        setCredentials(JSON.parse(stored));
      } else {
        setCredentials([]);
      }
    } catch (error) {
      console.error('Failed to load credentials from storage:', error);
      setCredentials([]);
    }
    setIsLoading(false);
  }, [address, storageKey]);

  // Save credentials to localStorage
  const saveToStorage = useCallback(
    (creds: StoredCredential[]) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(creds));
        setCredentials(creds);
      } catch (error) {
        console.error('Failed to save credentials to storage:', error);
        throw error;
      }
    },
    [storageKey]
  );

  // Add a new credential
  const addCredential = useCallback(
    (credential: StoredCredential) => {
      const existing = credentials.find((c) => c.id === credential.id || c.hash === credential.hash);
      if (existing) {
        throw new Error('Credential already exists');
      }
      const newCredentials = [...credentials, credential];
      saveToStorage(newCredentials);
      return credential;
    },
    [credentials, saveToStorage]
  );

  // Remove a credential
  const removeCredential = useCallback(
    (credentialId: string) => {
      const newCredentials = credentials.filter((c) => c.id !== credentialId);
      saveToStorage(newCredentials);
    },
    [credentials, saveToStorage]
  );

  // Get credential by ID
  const getCredential = useCallback(
    (credentialId: string): StoredCredential | undefined => {
      return credentials.find((c) => c.id === credentialId);
    },
    [credentials]
  );

  // Get credential by hash
  const getCredentialByHash = useCallback(
    (hash: string): StoredCredential | undefined => {
      return credentials.find((c) => c.hash === hash);
    },
    [credentials]
  );

  // Get credentials by type
  const getCredentialsByType = useCallback(
    (type: string): StoredCredential[] => {
      return credentials.filter((c) => c.type === type);
    },
    [credentials]
  );

  // Get credentials by issuer
  const getCredentialsByIssuer = useCallback(
    (issuerAddress: string): StoredCredential[] => {
      return credentials.filter(
        (c) => c.issuer.address.toLowerCase() === issuerAddress.toLowerCase()
      );
    },
    [credentials]
  );

  // Update credential (e.g., mark as revoked)
  const updateCredential = useCallback(
    (credentialId: string, updates: Partial<StoredCredential>) => {
      const newCredentials = credentials.map((c) =>
        c.id === credentialId ? { ...c, ...updates } : c
      );
      saveToStorage(newCredentials);
    },
    [credentials, saveToStorage]
  );

  // Clear all credentials
  const clearCredentials = useCallback(() => {
    saveToStorage([]);
  }, [saveToStorage]);

  // Export credentials as JSON
  const exportCredentials = useCallback((): string => {
    return JSON.stringify(credentials, null, 2);
  }, [credentials]);

  // Import credentials from JSON
  const importCredentials = useCallback(
    (json: string) => {
      try {
        const imported = JSON.parse(json) as StoredCredential[];
        if (!Array.isArray(imported)) {
          throw new Error('Invalid format');
        }
        // Merge with existing, avoiding duplicates
        const existingIds = new Set(credentials.map((c) => c.id));
        const existingHashes = new Set(credentials.map((c) => c.hash));
        const newCreds = imported.filter(
          (c) => !existingIds.has(c.id) && !existingHashes.has(c.hash)
        );
        saveToStorage([...credentials, ...newCreds]);
        return newCreds.length;
      } catch (error) {
        console.error('Failed to import credentials:', error);
        throw new Error('Invalid credential format');
      }
    },
    [credentials, saveToStorage]
  );

  return {
    credentials,
    isLoading,
    addCredential,
    removeCredential,
    getCredential,
    getCredentialByHash,
    getCredentialsByType,
    getCredentialsByIssuer,
    updateCredential,
    clearCredentials,
    exportCredentials,
    importCredentials,
  };
}

/**
 * Create a StoredCredential object from raw credential data
 */
export function createStoredCredential(
  rawCredential: {
    id?: string;
    type: string[];
    issuer: { id: string; name?: string } | string;
    credentialSubject: Record<string, unknown>;
    issuanceDate: string;
    expirationDate?: string;
    proof?: object;
  },
  hash: string,
  issuerInfo: { address: string; name: string; did: string }
): StoredCredential {
  const credentialType = rawCredential.type.find((t) => t !== 'VerifiableCredential') || 'Unknown';

  return {
    id: rawCredential.id || `cred-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    hash,
    type: credentialType,
    issuer: issuerInfo,
    holder: (rawCredential.credentialSubject.id as string) || '',
    issuanceDate: rawCredential.issuanceDate,
    expirationDate: rawCredential.expirationDate,
    claims: rawCredential.credentialSubject,
    proof: rawCredential.proof as StoredCredential['proof'],
    rawCredential,
  };
}
