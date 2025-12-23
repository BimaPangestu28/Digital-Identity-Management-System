/**
 * BBS+ Signature Module for creating and signing verifiable credentials
 *
 * Uses @mattrglobal/bbs-signatures for BLS12-381 BBS+ operations
 */

import {
  generateBls12381G2KeyPair,
  sign,
  verify,
} from '@mattrglobal/bbs-signatures';
import type { BBSKeyPair, VerifiableCredential, CredentialProof, DIDString } from '../types/index.js';
import { v4 as uuidv4 } from 'uuid';
import { CONTEXTS } from '../types/index.js';
import { ethers } from 'ethers';

/**
 * Generates a new BBS+ key pair for credential signing
 *
 * @returns Promise containing the generated key pair
 */
export async function generateKeyPair(): Promise<BBSKeyPair> {
  const keyPair = await generateBls12381G2KeyPair();

  return {
    publicKey: keyPair.publicKey,
    secretKey: keyPair.secretKey,
  };
}

/**
 * Serializes a key pair to base64 for storage
 *
 * @param keyPair - The BBS+ key pair
 * @returns Object with base64-encoded keys
 */
export function serializeKeyPair(keyPair: BBSKeyPair): { publicKey: string; secretKey?: string } {
  return {
    publicKey: Buffer.from(keyPair.publicKey).toString('base64'),
    secretKey: keyPair.secretKey ? Buffer.from(keyPair.secretKey).toString('base64') : undefined,
  };
}

/**
 * Deserializes a key pair from base64
 *
 * @param serialized - Object with base64-encoded keys
 * @returns BBSKeyPair
 */
export function deserializeKeyPair(serialized: { publicKey: string; secretKey?: string }): BBSKeyPair {
  return {
    publicKey: new Uint8Array(Buffer.from(serialized.publicKey, 'base64')),
    secretKey: serialized.secretKey
      ? new Uint8Array(Buffer.from(serialized.secretKey, 'base64'))
      : undefined,
  };
}

/**
 * Signs a verifiable credential with BBS+ signature
 *
 * @param credential - The credential to sign (without proof)
 * @param keyPair - The issuer's BBS+ key pair
 * @param verificationMethod - The verification method ID (e.g., did:ethr:polygon:0x123#keys-1)
 * @returns Signed verifiable credential with proof
 */
export async function signCredential(
  credential: Omit<VerifiableCredential, 'proof'>,
  keyPair: BBSKeyPair,
  verificationMethod: string
): Promise<VerifiableCredential> {
  if (!keyPair.secretKey) {
    throw new Error('Secret key is required for signing');
  }

  // Ensure BBS context is included
  const contexts = Array.isArray(credential['@context']) ? [...credential['@context']] : [credential['@context']];

  if (!contexts.includes(CONTEXTS.BBS_V1)) {
    contexts.push(CONTEXTS.BBS_V1);
  }

  const credentialWithContext: Omit<VerifiableCredential, 'proof'> = {
    ...credential,
    '@context': contexts,
    id: credential.id ?? `urn:uuid:${uuidv4()}`,
  };

  // Convert credential to messages for BBS+ signing
  const messages = credentialToMessages(credentialWithContext);

  // Sign with BBS+
  const signature = await sign({
    keyPair: {
      publicKey: keyPair.publicKey,
      secretKey: keyPair.secretKey,
      messageCount: messages.length,
    },
    messages,
  });

  // Create the proof
  const proof: CredentialProof = {
    type: 'BbsBlsSignature2020',
    created: new Date().toISOString(),
    verificationMethod,
    proofPurpose: 'assertionMethod',
    proofValue: Buffer.from(signature).toString('base64'),
  };

  return {
    ...credentialWithContext,
    proof,
  };
}

/**
 * Verifies a BBS+ signed credential
 *
 * @param credential - The signed credential to verify
 * @param publicKey - The issuer's public key
 * @returns True if the signature is valid
 */
export async function verifySignature(credential: VerifiableCredential, publicKey: Uint8Array): Promise<boolean> {
  if (!credential.proof) {
    return false;
  }

  const proof = Array.isArray(credential.proof) ? credential.proof[0] : credential.proof;

  if (!proof || proof.type !== 'BbsBlsSignature2020') {
    return false;
  }

  try {
    // Extract the credential without proof for verification
    const { proof: _, ...credentialWithoutProof } = credential;

    // Convert to messages
    const messages = credentialToMessages(credentialWithoutProof);

    // Decode the signature
    const signature = new Uint8Array(Buffer.from(proof.proofValue, 'base64'));

    // Verify with BBS+
    const result = await verify({
      publicKey,
      messages,
      signature,
    });

    return result.verified;
  } catch {
    return false;
  }
}

/**
 * Converts a credential to an array of messages for BBS+ operations
 *
 * @param credential - The credential to convert
 * @returns Array of Uint8Array messages
 */
export function credentialToMessages(credential: Omit<VerifiableCredential, 'proof'>): Uint8Array[] {
  const messages: Uint8Array[] = [];
  const encoder = new TextEncoder();

  // Add context
  messages.push(encoder.encode(JSON.stringify(credential['@context'])));

  // Add type
  messages.push(encoder.encode(JSON.stringify(credential.type)));

  // Add issuer
  messages.push(encoder.encode(JSON.stringify(credential.issuer)));

  // Add issuance date
  messages.push(encoder.encode(credential.issuanceDate));

  // Add expiration date if present
  if (credential.expirationDate) {
    messages.push(encoder.encode(credential.expirationDate));
  }

  // Add credential subject fields
  const subject = credential.credentialSubject;
  for (const [key, value] of Object.entries(subject).sort()) {
    messages.push(encoder.encode(`${key}:${JSON.stringify(value)}`));
  }

  return messages;
}

/**
 * Calculates the credential hash for on-chain anchoring
 *
 * @param credential - The credential to hash
 * @returns Keccak256 hash of the credential
 */
export function calculateCredentialHash(credential: VerifiableCredential): string {
  // Create a deterministic string representation (excluding proof)
  const { proof: _, ...credentialWithoutProof } = credential;
  const canonicalCredential = JSON.stringify(credentialWithoutProof, Object.keys(credentialWithoutProof).sort());

  return ethers.keccak256(ethers.toUtf8Bytes(canonicalCredential));
}

/**
 * Extracts the issuer DID from a credential
 *
 * @param credential - The credential
 * @returns Issuer DID string
 */
export function getIssuerDid(credential: VerifiableCredential): DIDString {
  if (typeof credential.issuer === 'string') {
    return credential.issuer;
  }
  return credential.issuer.id;
}

/**
 * Extracts the holder DID from a credential
 *
 * @param credential - The credential
 * @returns Holder DID string or undefined
 */
export function getHolderDid(credential: VerifiableCredential): DIDString | undefined {
  const subject = credential.credentialSubject;
  return subject.id;
}
