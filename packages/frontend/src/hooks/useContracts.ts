import { useCallback, useMemo } from 'react';
import { ethers } from 'ethers';
import { useWallet } from './useWallet';
import {
  CONTRACT_ADDRESSES,
  DID_REGISTRY_ABI,
  ISSUER_REGISTRY_ABI,
  CREDENTIAL_REGISTRY_ABI,
  CREDENTIAL_STATUS,
  ISSUER_STATUS,
} from '../config/contracts';

export interface CredentialRecord {
  issuer: string;
  holder: string;
  issuedAt: bigint;
  expiresAt: bigint;
  revoked: boolean;
  revokedAt: bigint;
}

export interface IssuerRecord {
  status: number;
  name: string;
  did: string;
  registeredAt: bigint;
  updatedAt: bigint;
}

/**
 * Hook for interacting with smart contracts
 */
export function useContracts() {
  const { isConnected, address } = useWallet();

  const getProvider = useCallback(() => {
    if (typeof window.ethereum === 'undefined') {
      throw new Error('MetaMask not installed');
    }
    return new ethers.BrowserProvider(window.ethereum);
  }, []);

  const getSigner = useCallback(async () => {
    const provider = getProvider();
    return provider.getSigner();
  }, [getProvider]);

  // Check if contract addresses are configured
  const hasContractAddresses = Boolean(
    CONTRACT_ADDRESSES.DIDRegistry &&
    CONTRACT_ADDRESSES.IssuerRegistry &&
    CONTRACT_ADDRESSES.CredentialRegistry
  );

  // Contract instances
  const contracts = useMemo(() => {
    if (!isConnected || typeof window.ethereum === 'undefined') return null;
    if (!hasContractAddresses) return null;

    const provider = new ethers.BrowserProvider(window.ethereum);

    return {
      didRegistry: new ethers.Contract(
        CONTRACT_ADDRESSES.DIDRegistry,
        DID_REGISTRY_ABI,
        provider
      ),
      issuerRegistry: new ethers.Contract(
        CONTRACT_ADDRESSES.IssuerRegistry,
        ISSUER_REGISTRY_ABI,
        provider
      ),
      credentialRegistry: new ethers.Contract(
        CONTRACT_ADDRESSES.CredentialRegistry,
        CREDENTIAL_REGISTRY_ABI,
        provider
      ),
    };
  }, [isConnected, hasContractAddresses]);

  // DID Registry functions
  const getIdentityOwner = useCallback(
    async (identity: string): Promise<string> => {
      if (!contracts) throw new Error('Not connected');
      return contracts.didRegistry.identityOwner(identity);
    },
    [contracts]
  );

  const changeOwner = useCallback(
    async (identity: string, newOwner: string): Promise<ethers.ContractTransactionResponse> => {
      const signer = await getSigner();
      const contract = new ethers.Contract(
        CONTRACT_ADDRESSES.DIDRegistry,
        DID_REGISTRY_ABI,
        signer
      );
      return contract.changeOwner(identity, newOwner);
    },
    [getSigner]
  );

  const addDelegate = useCallback(
    async (
      identity: string,
      delegateType: string,
      delegate: string,
      validity: number
    ): Promise<ethers.ContractTransactionResponse> => {
      const signer = await getSigner();
      const contract = new ethers.Contract(
        CONTRACT_ADDRESSES.DIDRegistry,
        DID_REGISTRY_ABI,
        signer
      );
      const delegateTypeBytes = ethers.encodeBytes32String(delegateType);
      return contract.addDelegate(identity, delegateTypeBytes, delegate, validity);
    },
    [getSigner]
  );

  const revokeDelegate = useCallback(
    async (
      identity: string,
      delegateType: string,
      delegate: string
    ): Promise<ethers.ContractTransactionResponse> => {
      const signer = await getSigner();
      const contract = new ethers.Contract(
        CONTRACT_ADDRESSES.DIDRegistry,
        DID_REGISTRY_ABI,
        signer
      );
      const delegateTypeBytes = ethers.encodeBytes32String(delegateType);
      return contract.revokeDelegate(identity, delegateTypeBytes, delegate);
    },
    [getSigner]
  );

  const validDelegate = useCallback(
    async (identity: string, delegateType: string, delegate: string): Promise<boolean> => {
      if (!contracts) throw new Error('Not connected');
      const delegateTypeBytes = ethers.encodeBytes32String(delegateType);
      return contracts.didRegistry.validDelegate(identity, delegateTypeBytes, delegate);
    },
    [contracts]
  );

  // Issuer Registry functions
  const isIssuer = useCallback(
    async (issuerAddress: string): Promise<boolean> => {
      if (!contracts) throw new Error('Not connected');
      return contracts.issuerRegistry.isIssuer(issuerAddress);
    },
    [contracts]
  );

  const canIssue = useCallback(
    async (issuerAddress: string, credentialType: string): Promise<boolean> => {
      if (!contracts) throw new Error('Not connected');
      return contracts.issuerRegistry.canIssue(issuerAddress, credentialType);
    },
    [contracts]
  );

  const getIssuerRecord = useCallback(
    async (issuerAddress: string): Promise<IssuerRecord> => {
      if (!contracts) throw new Error('Not connected');
      const record = await contracts.issuerRegistry.getIssuerRecord(issuerAddress);
      return {
        status: Number(record.status),
        name: record.name,
        did: record.did,
        registeredAt: record.registeredAt,
        updatedAt: record.updatedAt,
      };
    },
    [contracts]
  );

  const getCredentialTypes = useCallback(
    async (issuerAddress: string): Promise<string[]> => {
      if (!contracts) throw new Error('Not connected');
      return contracts.issuerRegistry.getCredentialTypes(issuerAddress);
    },
    [contracts]
  );

  const getActiveIssuers = useCallback(async (): Promise<string[]> => {
    if (!contracts) throw new Error('Not connected');
    return contracts.issuerRegistry.getActiveIssuers();
  }, [contracts]);

  // Credential Registry functions
  const registerCredential = useCallback(
    async (
      credentialHash: string,
      holder: string,
      expiresAt: number
    ): Promise<ethers.ContractTransactionResponse> => {
      const signer = await getSigner();
      const contract = new ethers.Contract(
        CONTRACT_ADDRESSES.CredentialRegistry,
        CREDENTIAL_REGISTRY_ABI,
        signer
      );
      return contract.registerCredential(credentialHash, holder, expiresAt);
    },
    [getSigner]
  );

  const revokeCredential = useCallback(
    async (credentialHash: string): Promise<ethers.ContractTransactionResponse> => {
      const signer = await getSigner();
      const contract = new ethers.Contract(
        CONTRACT_ADDRESSES.CredentialRegistry,
        CREDENTIAL_REGISTRY_ABI,
        signer
      );
      return contract.revokeCredential(credentialHash);
    },
    [getSigner]
  );

  const isCredentialValid = useCallback(
    async (credentialHash: string): Promise<boolean> => {
      if (!contracts) throw new Error('Not connected');
      return contracts.credentialRegistry.isCredentialValid(credentialHash);
    },
    [contracts]
  );

  const getCredentialStatus = useCallback(
    async (credentialHash: string): Promise<number> => {
      if (!contracts) throw new Error('Not connected');
      const status = await contracts.credentialRegistry.getCredentialStatus(credentialHash);
      return Number(status);
    },
    [contracts]
  );

  const getCredentialRecord = useCallback(
    async (credentialHash: string): Promise<CredentialRecord> => {
      if (!contracts) throw new Error('Not connected');
      const record = await contracts.credentialRegistry.getCredentialRecord(credentialHash);
      return {
        issuer: record.issuer,
        holder: record.holder,
        issuedAt: record.issuedAt,
        expiresAt: record.expiresAt,
        revoked: record.revoked,
        revokedAt: record.revokedAt,
      };
    },
    [contracts]
  );

  const verifyCredentialOnChain = useCallback(
    async (
      credentialHash: string,
      expectedIssuer: string,
      expectedHolder: string
    ): Promise<boolean> => {
      if (!contracts) throw new Error('Not connected');
      return contracts.credentialRegistry.verifyCredential(
        credentialHash,
        expectedIssuer,
        expectedHolder
      );
    },
    [contracts]
  );

  const getHolderCredentials = useCallback(
    async (holder: string): Promise<string[]> => {
      if (!contracts) throw new Error('Not connected');
      return contracts.credentialRegistry.getHolderCredentials(holder);
    },
    [contracts]
  );

  const getIssuerCredentials = useCallback(
    async (issuer: string): Promise<string[]> => {
      if (!contracts) throw new Error('Not connected');
      return contracts.credentialRegistry.getIssuerCredentials(issuer);
    },
    [contracts]
  );

  // Utility functions
  const hashCredential = useCallback((credential: object): string => {
    const json = JSON.stringify(credential);
    return ethers.keccak256(ethers.toUtf8Bytes(json));
  }, []);

  return {
    isConnected,
    address,
    contracts,
    hasContractAddresses,
    // DID Registry
    getIdentityOwner,
    changeOwner,
    addDelegate,
    revokeDelegate,
    validDelegate,
    // Issuer Registry
    isIssuer,
    canIssue,
    getIssuerRecord,
    getCredentialTypes,
    getActiveIssuers,
    // Credential Registry
    registerCredential,
    revokeCredential,
    isCredentialValid,
    getCredentialStatus,
    getCredentialRecord,
    verifyCredentialOnChain,
    getHolderCredentials,
    getIssuerCredentials,
    // Utilities
    hashCredential,
    // Constants
    CREDENTIAL_STATUS,
    ISSUER_STATUS,
  };
}
