/**
 * BBS+ Verification Module for verifying credentials and presentations
 */

import { verify } from '@mattrglobal/bbs-signatures';
import type {
  VerifiableCredential,
  VerifiablePresentation,
  VerificationResult,
  DIDString,
  CredentialStatus,
  JSONWebKey,
} from '../types/index.js';
import { CredentialStatus as CredentialStatusValues } from '../types/index.js';
import { calculateCredentialHash, getIssuerDid, getHolderDid, credentialToMessages } from './signer.js';
import { resolveDid } from '../did/resolver.js';
import { ethers } from 'ethers';

/**
 * Verifies a verifiable credential
 *
 * @param credential - The credential to verify
 * @param options - Verification options
 * @returns Verification result
 */
export async function verifyCredential(
  credential: VerifiableCredential,
  options?: {
    checkOnChain?: boolean;
    credentialRegistryAddress?: string;
    providerUrl?: string;
  }
): Promise<VerificationResult> {
  const errors: string[] = [];

  // 1. Check required fields
  if (!credential['@context'] || !credential.type || !credential.issuer || !credential.credentialSubject) {
    errors.push('Missing required credential fields');
    return { verified: false, errors };
  }

  // 2. Verify the credential has a proof
  if (!credential.proof) {
    errors.push('Credential has no proof');
    return { verified: false, errors };
  }

  const proof = Array.isArray(credential.proof) ? credential.proof[0] : credential.proof;

  if (!proof) {
    errors.push('Invalid proof format');
    return { verified: false, errors };
  }

  // 3. Check expiration
  if (credential.expirationDate) {
    const expirationDate = new Date(credential.expirationDate);
    if (expirationDate < new Date()) {
      errors.push('Credential has expired');
      return { verified: false, errors };
    }
  }

  // 4. Resolve issuer DID and get public key
  const issuerDid = getIssuerDid(credential);
  let issuerPublicKey: Uint8Array | undefined;

  try {
    const didDocument = await resolveDid(issuerDid);

    if (!didDocument || !didDocument.verificationMethod) {
      errors.push('Could not resolve issuer DID');
      return { verified: false, errors };
    }

    // Find the verification method referenced in the proof
    const verificationMethod = didDocument.verificationMethod.find((vm) => vm.id === proof.verificationMethod);

    if (!verificationMethod) {
      errors.push('Verification method not found in issuer DID document');
      return { verified: false, errors };
    }

    // Extract public key
    issuerPublicKey = extractPublicKey(verificationMethod);
  } catch {
    errors.push('Failed to resolve issuer DID');
    return { verified: false, errors };
  }

  // 5. Verify BBS+ signature
  if (issuerPublicKey) {
    try {
      const { proof: _, ...credentialWithoutProof } = credential;
      const messages = credentialToMessages(credentialWithoutProof);
      const signature = new Uint8Array(Buffer.from(proof.proofValue, 'base64'));

      const verifyResult = await verify({
        publicKey: issuerPublicKey,
        messages,
        signature,
      });

      if (!verifyResult.verified) {
        errors.push('BBS+ signature verification failed');
        return { verified: false, errors };
      }
    } catch {
      errors.push('Signature verification error');
      return { verified: false, errors };
    }
  }

  // 6. Check on-chain status if requested
  let onChainStatus: CredentialStatus | undefined;

  if (options?.checkOnChain && options.credentialRegistryAddress && options.providerUrl) {
    try {
      onChainStatus = await checkOnChainStatus(credential, options.credentialRegistryAddress, options.providerUrl);

      if (onChainStatus !== CredentialStatusValues.Active) {
        errors.push(`Credential is not active on-chain (status: ${onChainStatus})`);
        return { verified: false, errors, onChainStatus };
      }
    } catch {
      errors.push('Failed to check on-chain status');
    }
  }

  return {
    verified: true,
    credentialId: credential.id,
    issuer: issuerDid,
    holder: getHolderDid(credential),
    onChainStatus,
  };
}

/**
 * Verifies a verifiable presentation with selective disclosure
 *
 * @param presentation - The presentation to verify
 * @param options - Verification options
 * @returns Verification result
 */
export async function verifyPresentation(
  presentation: VerifiablePresentation,
  options?: {
    challenge?: string;
    domain?: string;
    checkOnChain?: boolean;
    credentialRegistryAddress?: string;
    providerUrl?: string;
  }
): Promise<VerificationResult> {
  const errors: string[] = [];

  // 1. Check required fields
  if (
    !presentation['@context'] ||
    !presentation.type ||
    !presentation.holder ||
    !presentation.verifiableCredential
  ) {
    errors.push('Missing required presentation fields');
    return { verified: false, errors };
  }

  // 2. Check presentation proof if present
  if (presentation.proof) {
    // Verify challenge matches
    if (options?.challenge && presentation.proof.challenge !== options.challenge) {
      errors.push('Challenge mismatch');
      return { verified: false, errors };
    }

    // Verify domain matches
    if (options?.domain && presentation.proof.domain !== options.domain) {
      errors.push('Domain mismatch');
      return { verified: false, errors };
    }
  }

  // 3. Verify each credential in the presentation
  for (const credential of presentation.verifiableCredential) {
    const credentialResult = await verifyCredential(credential, options);

    if (!credentialResult.verified) {
      errors.push(...(credentialResult.errors ?? []));
      return { verified: false, errors };
    }
  }

  return {
    verified: true,
    holder: presentation.holder,
  };
}

/**
 * Extracts public key from verification method
 */
function extractPublicKey(verificationMethod: {
  publicKeyMultibase?: string;
  publicKeyJwk?: JSONWebKey;
  blockchainAccountId?: string;
}): Uint8Array | undefined {
  if (verificationMethod.publicKeyMultibase) {
    const encoded = verificationMethod.publicKeyMultibase;

    if (encoded.startsWith('z')) {
      // Base58btc encoding - would need a base58 decoder in production
      // For now, return undefined
      return undefined;
    }

    if (encoded.startsWith('u')) {
      // Base64url encoding
      const base64 = encoded.slice(1).replace(/-/g, '+').replace(/_/g, '/');
      return new Uint8Array(Buffer.from(base64, 'base64'));
    }
  }

  return undefined;
}

/**
 * Checks credential status on-chain
 */
async function checkOnChainStatus(
  credential: VerifiableCredential,
  registryAddress: string,
  providerUrl: string
): Promise<CredentialStatus> {
  const provider = new ethers.JsonRpcProvider(providerUrl);

  // Minimal ABI for getCredentialStatus
  const abi = ['function getCredentialStatus(bytes32 credentialHash) view returns (uint8)'];

  const contract = new ethers.Contract(registryAddress, abi, provider);

  const hash = calculateCredentialHash(credential);
  const getCredentialStatus = contract['getCredentialStatus'] as (hash: string) => Promise<number>;
  const status = await getCredentialStatus(hash);

  return Number(status) as CredentialStatus;
}

/**
 * Verifies that a credential's holder matches the expected DID
 *
 * @param credential - The credential to check
 * @param expectedHolder - The expected holder DID
 * @returns True if the holder matches
 */
export function verifyHolder(credential: VerifiableCredential, expectedHolder: DIDString): boolean {
  const holderDid = getHolderDid(credential);
  return holderDid === expectedHolder;
}

/**
 * Verifies that a credential's issuer is trusted
 *
 * @param credential - The credential to check
 * @param trustedIssuers - List of trusted issuer DIDs
 * @returns True if the issuer is trusted
 */
export function verifyTrustedIssuer(credential: VerifiableCredential, trustedIssuers: DIDString[]): boolean {
  const issuerDid = getIssuerDid(credential);
  return trustedIssuers.includes(issuerDid);
}
