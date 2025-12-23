/**
 * Credential Holder Module
 *
 * Manages credentials from the holder's perspective,
 * including storage, presentation, and selective disclosure.
 */

import type {
  VerifiableCredential,
  VerifiablePresentation,
  DIDString,
  SelectiveDisclosureRequest,
  HolderWallet,
  CredentialType,
} from '../types/index.js';
import { createSelectiveDisclosure, getDisclosableAttributes } from '../bbs/selectiveDisclosure.js';
import { verifySignature, calculateCredentialHash } from '../bbs/signer.js';
import { v4 as uuidv4 } from 'uuid';
import { CONTEXTS } from '../types/index.js';

/**
 * Credential Holder Wallet
 *
 * Manages a holder's credentials and creates presentations
 */
export class CredentialHolder {
  private wallet: HolderWallet;
  private credentialIndex: Map<string, VerifiableCredential>;

  /**
   * Creates a new CredentialHolder instance
   *
   * @param did - The holder's DID
   * @param address - The holder's Ethereum address
   */
  constructor(did: DIDString, address: string) {
    this.wallet = {
      did,
      address,
      credentials: [],
    };
    this.credentialIndex = new Map();
  }

  /**
   * Stores a credential in the wallet
   *
   * @param credential - The credential to store
   * @returns The credential ID
   */
  storeCredential(credential: VerifiableCredential): string {
    const id = credential.id ?? `urn:uuid:${uuidv4()}`;

    // Verify the credential is for this holder
    if (credential.credentialSubject.id && credential.credentialSubject.id !== this.wallet.did) {
      throw new Error('Credential is not issued to this holder');
    }

    this.wallet.credentials.push(credential);
    this.credentialIndex.set(id, credential);

    return id;
  }

  /**
   * Gets a credential by ID
   *
   * @param credentialId - The credential ID
   * @returns The credential or undefined
   */
  getCredential(credentialId: string): VerifiableCredential | undefined {
    return this.credentialIndex.get(credentialId);
  }

  /**
   * Gets all credentials
   *
   * @returns Array of all stored credentials
   */
  getAllCredentials(): VerifiableCredential[] {
    return [...this.wallet.credentials];
  }

  /**
   * Gets credentials by type
   *
   * @param type - The credential type to filter by
   * @returns Array of matching credentials
   */
  getCredentialsByType(type: CredentialType | string): VerifiableCredential[] {
    return this.wallet.credentials.filter((c) => c.type.includes(type));
  }

  /**
   * Removes a credential from the wallet
   *
   * @param credentialId - The credential ID to remove
   * @returns True if the credential was removed
   */
  removeCredential(credentialId: string): boolean {
    const credential = this.credentialIndex.get(credentialId);

    if (!credential) {
      return false;
    }

    this.wallet.credentials = this.wallet.credentials.filter((c) => c.id !== credentialId);
    this.credentialIndex.delete(credentialId);

    return true;
  }

  /**
   * Creates a verifiable presentation with selective disclosure
   *
   * @param request - Selective disclosure request
   * @returns Verifiable presentation with only revealed attributes
   */
  async createPresentation(request: SelectiveDisclosureRequest): Promise<VerifiablePresentation> {
    const credential = this.credentialIndex.get(request.credentialId);

    if (!credential) {
      throw new Error(`Credential ${request.credentialId} not found`);
    }

    return createSelectiveDisclosure(credential, request, this.wallet.did);
  }

  /**
   * Creates a presentation with multiple credentials
   *
   * @param requests - Array of selective disclosure requests
   * @param options - Presentation options
   * @returns Verifiable presentation
   */
  async createMultiCredentialPresentation(
    requests: SelectiveDisclosureRequest[],
    options?: {
      challenge?: string;
      domain?: string;
    }
  ): Promise<VerifiablePresentation> {
    const derivedCredentials: VerifiableCredential[] = [];

    for (const request of requests) {
      const presentation = await this.createPresentation({
        ...request,
        challenge: options?.challenge,
        domain: options?.domain,
      });

      derivedCredentials.push(...presentation.verifiableCredential);
    }

    return {
      '@context': [CONTEXTS.CREDENTIALS_V1, CONTEXTS.BBS_V1],
      id: `urn:uuid:${uuidv4()}`,
      type: ['VerifiablePresentation'],
      holder: this.wallet.did,
      verifiableCredential: derivedCredentials,
      proof: {
        type: 'BbsBlsSignatureProof2020',
        created: new Date().toISOString(),
        verificationMethod: `${this.wallet.did}#keys-1`,
        proofPurpose: 'authentication',
        proofValue: '', // Would be generated
        challenge: options?.challenge,
        domain: options?.domain,
      },
    };
  }

  /**
   * Gets disclosable attributes for a credential
   *
   * @param credentialId - The credential ID
   * @returns Array of attribute paths that can be selectively disclosed
   */
  getDisclosableAttributes(credentialId: string): string[] {
    const credential = this.credentialIndex.get(credentialId);

    if (!credential) {
      throw new Error(`Credential ${credentialId} not found`);
    }

    return getDisclosableAttributes(credential);
  }

  /**
   * Gets the holder's DID
   */
  getDid(): DIDString {
    return this.wallet.did;
  }

  /**
   * Gets the holder's Ethereum address
   */
  getAddress(): string {
    return this.wallet.address;
  }

  /**
   * Gets the credential count
   */
  getCredentialCount(): number {
    return this.wallet.credentials.length;
  }

  /**
   * Checks if a credential is valid (not expired)
   *
   * @param credentialId - The credential ID
   * @returns Validity status
   */
  isCredentialValid(credentialId: string): { valid: boolean; reason?: string } {
    const credential = this.credentialIndex.get(credentialId);

    if (!credential) {
      return { valid: false, reason: 'Credential not found' };
    }

    if (credential.expirationDate) {
      const expiration = new Date(credential.expirationDate);

      if (expiration < new Date()) {
        return { valid: false, reason: 'Credential has expired' };
      }
    }

    return { valid: true };
  }

  /**
   * Gets credential metadata
   *
   * @param credentialId - The credential ID
   * @returns Credential metadata
   */
  getCredentialMetadata(credentialId: string): {
    id: string;
    type: string[];
    issuer: string;
    issuanceDate: string;
    expirationDate?: string;
    isValid: boolean;
    hash: string;
  } | null {
    const credential = this.credentialIndex.get(credentialId);

    if (!credential) {
      return null;
    }

    const validity = this.isCredentialValid(credentialId);

    return {
      id: credential.id ?? credentialId,
      type: credential.type,
      issuer: typeof credential.issuer === 'string' ? credential.issuer : credential.issuer.id,
      issuanceDate: credential.issuanceDate,
      expirationDate: credential.expirationDate,
      isValid: validity.valid,
      hash: calculateCredentialHash(credential),
    };
  }

  /**
   * Exports the wallet for backup
   *
   * @returns Serialized wallet data
   */
  exportWallet(): string {
    return JSON.stringify({
      did: this.wallet.did,
      address: this.wallet.address,
      credentials: this.wallet.credentials,
    });
  }

  /**
   * Imports wallet from backup
   *
   * @param data - Serialized wallet data
   * @returns New CredentialHolder instance
   */
  static importWallet(data: string): CredentialHolder {
    const parsed = JSON.parse(data) as HolderWallet;
    const holder = new CredentialHolder(parsed.did, parsed.address);

    for (const credential of parsed.credentials) {
      holder.storeCredential(credential);
    }

    return holder;
  }
}

/**
 * Creates a presentation request from a verifier
 *
 * @param options - Request options
 * @returns Presentation request
 */
export function createPresentationRequest(options: {
  verifierDid: DIDString;
  requiredCredentialTypes: string[];
  requiredAttributes?: Record<string, string[]>;
  challenge?: string;
  domain?: string;
}): {
  type: 'PresentationRequest';
  verifier: DIDString;
  requiredCredentialTypes: string[];
  requiredAttributes: Record<string, string[]>;
  challenge: string;
  domain?: string;
  createdAt: string;
} {
  return {
    type: 'PresentationRequest',
    verifier: options.verifierDid,
    requiredCredentialTypes: options.requiredCredentialTypes,
    requiredAttributes: options.requiredAttributes ?? {},
    challenge: options.challenge ?? uuidv4(),
    domain: options.domain,
    createdAt: new Date().toISOString(),
  };
}
