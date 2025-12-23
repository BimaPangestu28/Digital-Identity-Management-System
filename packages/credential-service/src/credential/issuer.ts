/**
 * Credential Issuer Module
 *
 * Handles credential issuance, including signing and on-chain anchoring
 */

import { ethers } from 'ethers';
import type {
  VerifiableCredential,
  CredentialType,
  DIDString,
  IssuanceRequest,
  IssuerConfig,
  CredentialSubject,
  BBSKeyPair,
} from '../types/index.js';
import { CONTEXTS } from '../types/index.js';
import { signCredential, calculateCredentialHash, deserializeKeyPair } from '../bbs/signer.js';
import { v4 as uuidv4 } from 'uuid';

// Credential Registry ABI for anchoring
const CREDENTIAL_REGISTRY_ABI = [
  'function registerCredential(bytes32 credentialHash, address holder, uint256 expiresAt) external',
  'function registerCredentialBatch(bytes32[] credentialHashes, address[] holders, uint256[] expiresAts) external',
  'function revokeCredential(bytes32 credentialHash) external',
  'function revokeCredentialBatch(bytes32[] credentialHashes) external',
];

/**
 * Issuer class for creating and managing verifiable credentials
 */
export class CredentialIssuer {
  private config: IssuerConfig;
  private wallet: ethers.Wallet;
  private credentialRegistry: ethers.Contract | null = null;

  /**
   * Creates a new CredentialIssuer instance
   *
   * @param config - Issuer configuration
   * @param providerUrl - Ethereum/Polygon RPC URL
   * @param credentialRegistryAddress - Address of the CredentialRegistry contract
   */
  constructor(config: IssuerConfig, providerUrl: string, credentialRegistryAddress?: string) {
    this.config = config;

    const provider = new ethers.JsonRpcProvider(providerUrl);
    this.wallet = new ethers.Wallet(config.privateKey, provider);

    if (credentialRegistryAddress) {
      this.credentialRegistry = new ethers.Contract(
        credentialRegistryAddress,
        CREDENTIAL_REGISTRY_ABI,
        this.wallet
      );
    }
  }

  /**
   * Issues a new verifiable credential
   *
   * @param request - Issuance request containing credential details
   * @param options - Additional options
   * @returns The signed verifiable credential
   */
  async issueCredential(
    request: IssuanceRequest,
    options?: {
      anchorOnChain?: boolean;
    }
  ): Promise<VerifiableCredential> {
    // Validate issuer can issue this credential type
    if (!this.config.allowedCredentialTypes.includes(request.credentialType)) {
      throw new Error(`Issuer not authorized to issue ${request.credentialType} credentials`);
    }

    // Create credential subject
    const credentialSubject: CredentialSubject = {
      id: request.holderDid,
      ...request.claims,
    };

    // Build the credential
    const credential: Omit<VerifiableCredential, 'proof'> = {
      '@context': [CONTEXTS.CREDENTIALS_V1, CONTEXTS.BBS_V1],
      id: `urn:uuid:${uuidv4()}`,
      type: ['VerifiableCredential', request.credentialType],
      issuer: {
        id: this.config.did,
        name: this.config.name,
      },
      issuanceDate: new Date().toISOString(),
      expirationDate: request.expirationDate,
      credentialSubject,
    };

    // Get BBS+ key pair
    const keyPair = this.getBBSKeyPair();

    // Sign the credential
    const signedCredential = await signCredential(
      credential,
      keyPair,
      `${this.config.did}#bbs-1`
    );

    // Anchor on-chain if requested
    if (options?.anchorOnChain && this.credentialRegistry) {
      await this.anchorCredential(signedCredential, request.holderDid, request.expirationDate);
    }

    return signedCredential;
  }

  /**
   * Issues multiple credentials in a batch
   *
   * @param requests - Array of issuance requests
   * @param options - Additional options
   * @returns Array of signed credentials
   */
  async issueCredentialBatch(
    requests: IssuanceRequest[],
    options?: {
      anchorOnChain?: boolean;
    }
  ): Promise<VerifiableCredential[]> {
    const credentials: VerifiableCredential[] = [];

    for (const request of requests) {
      const credential = await this.issueCredential(request, { anchorOnChain: false });
      credentials.push(credential);
    }

    // Batch anchor if requested
    if (options?.anchorOnChain && this.credentialRegistry) {
      await this.anchorCredentialBatch(credentials, requests);
    }

    return credentials;
  }

  /**
   * Revokes a credential
   *
   * @param credential - The credential to revoke
   * @returns Transaction hash
   */
  async revokeCredential(credential: VerifiableCredential): Promise<string> {
    if (!this.credentialRegistry) {
      throw new Error('Credential registry not configured');
    }

    const hash = calculateCredentialHash(credential);
    const revokeCredentialFn = this.credentialRegistry['revokeCredential'] as (hash: string) => Promise<ethers.ContractTransactionResponse>;
    const tx = await revokeCredentialFn(hash);
    const receipt = await tx.wait();

    return receipt?.hash ?? '';
  }

  /**
   * Revokes multiple credentials in a batch
   *
   * @param credentials - Array of credentials to revoke
   * @returns Transaction hash
   */
  async revokeCredentialBatch(credentials: VerifiableCredential[]): Promise<string> {
    if (!this.credentialRegistry) {
      throw new Error('Credential registry not configured');
    }

    const hashes = credentials.map((c) => calculateCredentialHash(c));
    const revokeCredentialBatchFn = this.credentialRegistry['revokeCredentialBatch'] as (hashes: string[]) => Promise<ethers.ContractTransactionResponse>;
    const tx = await revokeCredentialBatchFn(hashes);
    const receipt = await tx.wait();

    return receipt?.hash ?? '';
  }

  /**
   * Gets the issuer's DID
   */
  getDid(): DIDString {
    return this.config.did;
  }

  /**
   * Gets the issuer's name
   */
  getName(): string {
    return this.config.name;
  }

  /**
   * Gets allowed credential types for this issuer
   */
  getAllowedCredentialTypes(): CredentialType[] {
    return this.config.allowedCredentialTypes;
  }

  /**
   * Checks if the issuer can issue a specific credential type
   */
  canIssue(credentialType: CredentialType): boolean {
    return this.config.allowedCredentialTypes.includes(credentialType);
  }

  /**
   * Gets the BBS+ key pair for signing
   */
  private getBBSKeyPair(): BBSKeyPair {
    // If key pair has base58 encoded keys, deserialize them
    if (this.config.bbsKeyPair.publicKeyBase58 && this.config.bbsKeyPair.secretKeyBase58) {
      return deserializeKeyPair({
        publicKey: Buffer.from(this.config.bbsKeyPair.publicKeyBase58, 'base64').toString('base64'),
        secretKey: Buffer.from(this.config.bbsKeyPair.secretKeyBase58, 'base64').toString('base64'),
      });
    }

    // Otherwise, use the raw key pair
    return this.config.bbsKeyPair;
  }

  /**
   * Anchors a credential on-chain
   */
  private async anchorCredential(
    credential: VerifiableCredential,
    holderDid: DIDString,
    expirationDate?: string
  ): Promise<void> {
    if (!this.credentialRegistry) {
      throw new Error('Credential registry not configured');
    }

    const hash = calculateCredentialHash(credential);
    const holderAddress = this.extractAddressFromDid(holderDid);
    const expiresAt = expirationDate ? Math.floor(new Date(expirationDate).getTime() / 1000) : 0;

    const registerCredentialFn = this.credentialRegistry['registerCredential'] as (hash: string, holder: string, expiresAt: number) => Promise<ethers.ContractTransactionResponse>;
    const tx = await registerCredentialFn(hash, holderAddress, expiresAt);
    await tx.wait();
  }

  /**
   * Anchors multiple credentials on-chain in a batch
   */
  private async anchorCredentialBatch(
    credentials: VerifiableCredential[],
    requests: IssuanceRequest[]
  ): Promise<void> {
    if (!this.credentialRegistry) {
      throw new Error('Credential registry not configured');
    }

    const hashes = credentials.map((c) => calculateCredentialHash(c));
    const holders = requests.map((r) => this.extractAddressFromDid(r.holderDid));
    const expiresAts = requests.map((r) =>
      r.expirationDate ? Math.floor(new Date(r.expirationDate).getTime() / 1000) : 0
    );

    const registerCredentialBatchFn = this.credentialRegistry['registerCredentialBatch'] as (hashes: string[], holders: string[], expiresAts: number[]) => Promise<ethers.ContractTransactionResponse>;
    const tx = await registerCredentialBatchFn(hashes, holders, expiresAts);
    await tx.wait();
  }

  /**
   * Extracts Ethereum address from a DID
   */
  private extractAddressFromDid(did: DIDString): string {
    const parts = did.split(':');
    const address = parts[parts.length - 1];

    if (!address?.startsWith('0x')) {
      throw new Error(`Invalid DID format: ${did}`);
    }

    return address;
  }
}

/**
 * Creates credential claim data for common credential types
 */
export const CredentialClaims = {
  /**
   * Creates claims for a university degree credential
   */
  universityDegree(data: {
    degreeName: string;
    degreeType: 'Bachelor' | 'Master' | 'Doctorate';
    fieldOfStudy: string;
    university: string;
    graduationDate: string;
    gpa?: number;
  }): Record<string, unknown> {
    return {
      degree: {
        name: data.degreeName,
        type: data.degreeType,
        fieldOfStudy: data.fieldOfStudy,
      },
      institution: {
        name: data.university,
      },
      graduationDate: data.graduationDate,
      ...(data.gpa && { gpa: data.gpa }),
    };
  },

  /**
   * Creates claims for an employment credential
   */
  employment(data: {
    employer: string;
    jobTitle: string;
    startDate: string;
    endDate?: string;
    department?: string;
  }): Record<string, unknown> {
    return {
      employer: {
        name: data.employer,
      },
      jobTitle: data.jobTitle,
      startDate: data.startDate,
      ...(data.endDate && { endDate: data.endDate }),
      ...(data.department && { department: data.department }),
    };
  },

  /**
   * Creates claims for a government ID credential
   */
  governmentId(data: {
    idType: string;
    idNumber: string;
    fullName: string;
    dateOfBirth: string;
    nationality: string;
    issueDate: string;
    expiryDate: string;
  }): Record<string, unknown> {
    return {
      idType: data.idType,
      idNumber: data.idNumber,
      fullName: data.fullName,
      dateOfBirth: data.dateOfBirth,
      nationality: data.nationality,
      issueDate: data.issueDate,
      expiryDate: data.expiryDate,
    };
  },

  /**
   * Creates claims for age verification
   */
  ageVerification(data: { dateOfBirth: string; isOver18: boolean; isOver21?: boolean }): Record<string, unknown> {
    return {
      dateOfBirth: data.dateOfBirth,
      isOver18: data.isOver18,
      ...(data.isOver21 !== undefined && { isOver21: data.isOver21 }),
    };
  },
};
