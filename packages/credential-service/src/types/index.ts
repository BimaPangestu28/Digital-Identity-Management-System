/**
 * Core type definitions for the Digital Identity Management System
 */

/**
 * Decentralized Identifier (DID) string format
 * Example: did:ethr:polygon:0x1234...
 */
export type DIDString = `did:${string}:${string}`;

/**
 * JSON Web Key interface
 */
export interface JSONWebKey {
  kty: string;
  crv?: string;
  x?: string;
  y?: string;
  n?: string;
  e?: string;
  d?: string;
  kid?: string;
  use?: string;
  alg?: string;
}

/**
 * DID Document following W3C DID Core specification
 */
export interface DIDDocument {
  '@context': string | string[];
  id: DIDString;
  controller?: DIDString | DIDString[];
  verificationMethod?: VerificationMethod[];
  authentication?: (string | VerificationMethod)[];
  assertionMethod?: (string | VerificationMethod)[];
  keyAgreement?: (string | VerificationMethod)[];
  capabilityInvocation?: (string | VerificationMethod)[];
  capabilityDelegation?: (string | VerificationMethod)[];
  service?: ServiceEndpoint[];
}

/**
 * Verification Method in DID Document
 */
export interface VerificationMethod {
  id: string;
  type: string;
  controller: DIDString;
  publicKeyMultibase?: string;
  publicKeyJwk?: JSONWebKey;
  blockchainAccountId?: string;
}

/**
 * Service Endpoint in DID Document
 */
export interface ServiceEndpoint {
  id: string;
  type: string;
  serviceEndpoint: string | string[] | Record<string, unknown>;
}

/**
 * W3C Verifiable Credential
 */
export interface VerifiableCredential {
  '@context': string[];
  id?: string;
  type: string[];
  issuer: DIDString | { id: DIDString; name?: string };
  issuanceDate: string;
  expirationDate?: string;
  credentialSubject: CredentialSubject;
  proof?: CredentialProof | CredentialProof[];
}

/**
 * Credential Subject - the entity the credential is about
 */
export interface CredentialSubject {
  id?: DIDString;
  [key: string]: unknown;
}

/**
 * Credential Proof (BBS+ signature)
 */
export interface CredentialProof {
  type: string;
  created: string;
  verificationMethod: string;
  proofPurpose: string;
  proofValue: string;
}

/**
 * W3C Verifiable Presentation
 */
export interface VerifiablePresentation {
  '@context': string[];
  id?: string;
  type: string[];
  holder: DIDString;
  verifiableCredential: VerifiableCredential[];
  proof?: PresentationProof;
}

/**
 * Presentation Proof (derived BBS+ proof for selective disclosure)
 */
export interface PresentationProof {
  type: string;
  created: string;
  verificationMethod: string;
  proofPurpose: string;
  proofValue: string;
  challenge?: string;
  domain?: string;
}

/**
 * Credential Types supported by the system
 */
export enum CredentialType {
  UniversityDegree = 'UniversityDegree',
  EmploymentCredential = 'EmploymentCredential',
  GovernmentID = 'GovernmentID',
  ProfessionalLicense = 'ProfessionalLicense',
  AgeVerification = 'AgeVerification',
}

/**
 * Credential Status from on-chain registry
 */
export const CredentialStatus = {
  NotFound: 0,
  Active: 1,
  Revoked: 2,
  Expired: 3,
} as const;

export type CredentialStatus = (typeof CredentialStatus)[keyof typeof CredentialStatus];

/**
 * BBS+ Key Pair
 */
export interface BBSKeyPair {
  publicKey: Uint8Array;
  secretKey?: Uint8Array;
  publicKeyBase58?: string;
  secretKeyBase58?: string;
}

/**
 * Selective Disclosure Request
 */
export interface SelectiveDisclosureRequest {
  credentialId: string;
  revealedAttributes: string[];
  challenge?: string;
  domain?: string;
}

/**
 * Credential Issuance Request
 */
export interface IssuanceRequest {
  credentialType: CredentialType;
  holderDid: DIDString;
  claims: Record<string, unknown>;
  expirationDate?: string;
}

/**
 * Credential Verification Result
 */
export interface VerificationResult {
  verified: boolean;
  credentialId?: string;
  issuer?: DIDString;
  holder?: DIDString;
  errors?: string[];
  onChainStatus?: CredentialStatus;
}

/**
 * On-chain Credential Record
 */
export interface OnChainCredentialRecord {
  issuer: string;
  holder: string;
  issuedAt: bigint;
  expiresAt: bigint;
  revoked: boolean;
  revokedAt: bigint;
}

/**
 * Issuer Configuration
 */
export interface IssuerConfig {
  did: DIDString;
  name: string;
  address: string;
  privateKey: string;
  bbsKeyPair: BBSKeyPair;
  allowedCredentialTypes: CredentialType[];
}

/**
 * Holder Wallet
 */
export interface HolderWallet {
  did: DIDString;
  address: string;
  credentials: VerifiableCredential[];
}

/**
 * Network Configuration
 */
export interface NetworkConfig {
  chainId: number;
  name: string;
  rpcUrl: string;
  contracts: {
    didRegistry: string;
    issuerRegistry: string;
    credentialRegistry: string;
  };
}

/**
 * Polygon Network Configurations
 */
export const POLYGON_MAINNET: NetworkConfig = {
  chainId: 137,
  name: 'Polygon Mainnet',
  rpcUrl: 'https://polygon-rpc.com',
  contracts: {
    didRegistry: '',
    issuerRegistry: '',
    credentialRegistry: '',
  },
};

export const POLYGON_AMOY: NetworkConfig = {
  chainId: 80002,
  name: 'Polygon Amoy Testnet',
  rpcUrl: 'https://rpc-amoy.polygon.technology',
  contracts: {
    didRegistry: '',
    issuerRegistry: '',
    credentialRegistry: '',
  },
};

/**
 * JSON-LD Context URLs
 */
export const CONTEXTS = {
  CREDENTIALS_V1: 'https://www.w3.org/2018/credentials/v1',
  BBS_V1: 'https://w3id.org/security/bbs/v1',
  DID_V1: 'https://www.w3.org/ns/did/v1',
} as const;
