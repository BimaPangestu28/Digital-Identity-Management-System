/**
 * BBS+ Selective Disclosure Module
 *
 * Enables holders to reveal only specific attributes from their credentials
 * while still proving the credential was signed by the issuer.
 */

import { blsCreateProof, blsVerifyProof } from '@mattrglobal/bbs-signatures';
import type {
  VerifiableCredential,
  VerifiablePresentation,
  SelectiveDisclosureRequest,
  PresentationProof,
  DIDString,
} from '../types/index.js';
import { v4 as uuidv4 } from 'uuid';
import { CONTEXTS } from '../types/index.js';
import { credentialToMessages } from './signer.js';

/**
 * Creates a derived proof for selective disclosure
 *
 * This allows a holder to prove they have a valid credential
 * while only revealing specific attributes.
 *
 * @param credential - The original signed credential
 * @param request - The selective disclosure request specifying which attributes to reveal
 * @param holderDid - The holder's DID
 * @returns Verifiable Presentation with derived proof
 */
export async function createSelectiveDisclosure(
  credential: VerifiableCredential,
  request: SelectiveDisclosureRequest,
  holderDid: DIDString
): Promise<VerifiablePresentation> {
  // Validate that the credential has a BBS+ signature
  if (!credential.proof || !isBBSProof(credential.proof)) {
    throw new Error('Credential must have a BBS+ signature for selective disclosure');
  }

  // Create the derived credential with only revealed attributes
  const derivedCredential = deriveCredentialWithRevealedAttributes(credential, request.revealedAttributes);

  // Create the derived proof
  const derivedProof = await createDerivedProof(
    credential,
    derivedCredential,
    request.revealedAttributes,
    request.challenge,
    request.domain
  );

  // Create the verifiable presentation
  const presentation: VerifiablePresentation = {
    '@context': [CONTEXTS.CREDENTIALS_V1, CONTEXTS.BBS_V1],
    id: `urn:uuid:${uuidv4()}`,
    type: ['VerifiablePresentation'],
    holder: holderDid,
    verifiableCredential: [
      {
        ...derivedCredential,
        proof: derivedProof,
      },
    ],
    proof: {
      type: 'BbsBlsSignatureProof2020',
      created: new Date().toISOString(),
      verificationMethod: holderDid + '#keys-1',
      proofPurpose: 'authentication',
      proofValue: '',
      challenge: request.challenge,
      domain: request.domain,
    },
  };

  return presentation;
}

/**
 * Verifies a presentation with selective disclosure
 *
 * @param presentation - The presentation to verify
 * @param issuerPublicKey - The issuer's BBS+ public key
 * @param options - Verification options
 * @returns True if the derived proof is valid
 */
export async function verifySelectiveDisclosure(
  presentation: VerifiablePresentation,
  issuerPublicKey: Uint8Array,
  options?: {
    challenge?: string;
    domain?: string;
  }
): Promise<boolean> {
  // Check challenge if provided
  if (options?.challenge && presentation.proof?.challenge !== options.challenge) {
    return false;
  }

  // Check domain if provided
  if (options?.domain && presentation.proof?.domain !== options.domain) {
    return false;
  }

  // Verify each credential's derived proof
  for (const credential of presentation.verifiableCredential) {
    const proof = Array.isArray(credential.proof) ? credential.proof[0] : credential.proof;

    if (!proof || proof.type !== 'BbsBlsSignatureProof2020') {
      return false;
    }

    try {
      // Extract the credential without proof
      const { proof: _, ...credentialWithoutProof } = credential;

      // Get revealed messages (attributes that were disclosed)
      const revealedMessages = extractRevealedMessages(credentialWithoutProof);

      // Decode the derived proof
      const derivedProof = new Uint8Array(Buffer.from(proof.proofValue, 'base64'));

      // Verify the derived proof
      const nonce = options?.challenge
        ? new TextEncoder().encode(options.challenge)
        : new Uint8Array(0);

      const result = await blsVerifyProof({
        publicKey: issuerPublicKey,
        proof: derivedProof,
        messages: revealedMessages,
        nonce,
      });

      if (!result.verified) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Lists all attributes available for selective disclosure in a credential
 *
 * @param credential - The credential to analyze
 * @returns List of attribute paths that can be selectively disclosed
 */
export function getDisclosableAttributes(credential: VerifiableCredential): string[] {
  const attributes: string[] = [];
  const subject = credential.credentialSubject;

  // Recursively collect all attribute paths
  function collectAttributes(obj: Record<string, unknown>, prefix: string = 'credentialSubject') {
    for (const [key, value] of Object.entries(obj)) {
      const path = `${prefix}.${key}`;

      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        collectAttributes(value as Record<string, unknown>, path);
      } else {
        attributes.push(path);
      }
    }
  }

  collectAttributes(subject as Record<string, unknown>);

  // Also include top-level credential attributes
  attributes.push('type');
  attributes.push('issuer');
  attributes.push('issuanceDate');

  if (credential.expirationDate) {
    attributes.push('expirationDate');
  }

  return attributes;
}

/**
 * Creates a minimal credential with only revealed attributes
 */
function deriveCredentialWithRevealedAttributes(
  credential: VerifiableCredential,
  revealedAttributes: string[]
): Omit<VerifiableCredential, 'proof'> {
  // Start with the minimal required structure
  const derived: Omit<VerifiableCredential, 'proof'> = {
    '@context': credential['@context'],
    type: credential.type,
    issuer: credential.issuer,
    issuanceDate: credential.issuanceDate,
    credentialSubject: { id: credential.credentialSubject.id },
  };

  // Add revealed attributes
  for (const attrPath of revealedAttributes) {
    if (attrPath.startsWith('credentialSubject.')) {
      const key = attrPath.replace('credentialSubject.', '');
      const value = getNestedValue(credential.credentialSubject, key);

      if (value !== undefined) {
        setNestedValue(derived.credentialSubject, key, value);
      }
    } else if (attrPath === 'expirationDate' && credential.expirationDate) {
      derived.expirationDate = credential.expirationDate;
    }
  }

  return derived;
}

/**
 * Creates a derived BBS+ proof for selective disclosure
 */
async function createDerivedProof(
  originalCredential: VerifiableCredential,
  derivedCredential: Omit<VerifiableCredential, 'proof'>,
  revealedAttributes: string[],
  challenge?: string,
  domain?: string
): Promise<PresentationProof> {
  const originalProof = Array.isArray(originalCredential.proof)
    ? originalCredential.proof[0]
    : originalCredential.proof;

  if (!originalProof) {
    throw new Error('Original credential has no proof');
  }

  // Get all messages from the original credential
  const { proof: _, ...credentialWithoutProof } = originalCredential;
  const messages = credentialToMessages(credentialWithoutProof);

  // Get indices of revealed messages
  const allAttributes = getDisclosableAttributes(originalCredential);
  const revealedIndices = revealedAttributes
    .map((attr) => allAttributes.indexOf(attr))
    .filter((i) => i !== -1);

  // Decode the original signature
  const originalSignature = new Uint8Array(Buffer.from(originalProof.proofValue, 'base64'));

  try {
    // Create the derived proof using BBS+
    const nonce = challenge
      ? new TextEncoder().encode(challenge)
      : new Uint8Array(0);

    const derivedProof = await blsCreateProof({
      signature: originalSignature,
      publicKey: new Uint8Array(0), // Would be resolved from issuer DID in production
      messages,
      revealed: revealedIndices,
      nonce,
    });

    return {
      type: 'BbsBlsSignatureProof2020',
      created: new Date().toISOString(),
      verificationMethod: originalProof.verificationMethod,
      proofPurpose: 'assertionMethod',
      proofValue: Buffer.from(derivedProof).toString('base64'),
      challenge,
      domain,
    };
  } catch (error) {
    // In production, throw the error to prevent invalid proofs
    // The issuer's public key must be properly resolved from their DID
    throw new Error(
      `Failed to create derived BBS+ proof: ${error instanceof Error ? error.message : 'Unknown error'}. ` +
      'Ensure the issuer public key is correctly resolved from their DID document.'
    );
  }
}

/**
 * Checks if a proof is a BBS+ proof
 */
function isBBSProof(
  proof: VerifiableCredential['proof']
): proof is { type: string; proofValue: string; verificationMethod: string; proofPurpose: string; created: string } {
  if (!proof) return false;

  const p = Array.isArray(proof) ? proof[0] : proof;
  return p?.type === 'BbsBlsSignature2020' || p?.type === 'BbsBlsSignatureProof2020';
}

/**
 * Gets a nested value from an object using a dot-notation path
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce((current: unknown, key) => {
    if (current && typeof current === 'object') {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

/**
 * Sets a nested value in an object using a dot-notation path
 */
function setNestedValue(obj: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.');
  const lastKey = keys.pop();

  if (!lastKey) return;

  let current = obj;

  for (const key of keys) {
    if (!(key in current)) {
      current[key] = {};
    }
    current = current[key] as Record<string, unknown>;
  }

  current[lastKey] = value;
}

/**
 * Extracts revealed message values from a derived credential
 */
function extractRevealedMessages(credential: Omit<VerifiableCredential, 'proof'>): Uint8Array[] {
  return credentialToMessages(credential);
}
