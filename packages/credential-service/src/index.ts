/**
 * Digital Identity Management System - Credential Service
 *
 * Off-chain credential service for managing Verifiable Credentials
 * with BBS+ signatures for selective disclosure.
 *
 * @packageDocumentation
 */

// Types
export * from './types/index.js';

// BBS+ Signature Operations
export {
  generateKeyPair,
  serializeKeyPair,
  deserializeKeyPair,
  signCredential,
  verifySignature,
  calculateCredentialHash,
  credentialToMessages,
  getIssuerDid,
  getHolderDid,
} from './bbs/signer.js';

export {
  verifyCredential,
  verifyPresentation,
  verifyHolder,
  verifyTrustedIssuer,
} from './bbs/verifier.js';

export {
  createSelectiveDisclosure,
  verifySelectiveDisclosure,
  getDisclosableAttributes,
} from './bbs/selectiveDisclosure.js';

// DID Operations
export {
  initializeResolver,
  resolveDid,
  resolveMultipleDids,
  clearCache,
  getCacheStats,
  extractAddressFromDid,
  createDidFromAddress,
  getNetworkFromDid,
  isValidDid,
  getController,
  getVerificationMethods,
} from './did/resolver.js';

export type { ResolverConfig } from './did/resolver.js';

export {
  createDIDDocument,
  addVerificationMethod,
  removeVerificationMethod,
  addService,
  removeService,
  createBBSVerificationMethod,
  createCredentialService,
  createLinkedDomainsService,
  getVerificationMethod,
  getBBSVerificationMethods,
  validateDIDDocument,
  serializeDIDDocument,
  deserializeDIDDocument,
} from './did/document.js';

export type { CreateDocumentOptions } from './did/document.js';

// Credential Operations
export { CredentialIssuer, CredentialClaims } from './credential/issuer.js';

export { CredentialHolder, createPresentationRequest } from './credential/holder.js';

export { CredentialVerifier, createChallenge, extractClaims } from './credential/verifier.js';
