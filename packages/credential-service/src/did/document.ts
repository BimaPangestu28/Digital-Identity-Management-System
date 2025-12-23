/**
 * DID Document Builder Module
 *
 * Utilities for creating and manipulating DID Documents
 */

import type { DIDDocument, DIDString, VerificationMethod, ServiceEndpoint, BBSKeyPair } from '../types/index.js';
import { CONTEXTS } from '../types/index.js';
import { createDidFromAddress } from './resolver.js';

/**
 * Options for creating a DID Document
 */
export interface CreateDocumentOptions {
  address: string;
  network?: string;
  publicKey?: Uint8Array;
  bbsPublicKey?: Uint8Array;
  services?: ServiceEndpoint[];
  controller?: DIDString;
}

/**
 * Creates a new DID Document
 *
 * @param options - Options for creating the document
 * @returns A new DID Document
 */
export function createDIDDocument(options: CreateDocumentOptions): DIDDocument {
  const did = createDidFromAddress(options.address, options.network);

  const document: DIDDocument = {
    '@context': [CONTEXTS.DID_V1, CONTEXTS.BBS_V1],
    id: did,
  };

  // Add controller if specified
  if (options.controller) {
    document.controller = options.controller;
  }

  // Add verification methods
  const verificationMethods: VerificationMethod[] = [];

  // Add Ethereum account as verification method
  verificationMethods.push({
    id: `${did}#controller`,
    type: 'EcdsaSecp256k1RecoveryMethod2020',
    controller: did,
    blockchainAccountId: `eip155:${options.network === 'polygon' ? '137' : '80002'}:${options.address}`,
  });

  // Add public key if provided
  if (options.publicKey) {
    verificationMethods.push({
      id: `${did}#keys-1`,
      type: 'EcdsaSecp256k1VerificationKey2019',
      controller: did,
      publicKeyMultibase: `z${Buffer.from(options.publicKey).toString('base64')}`,
    });
  }

  // Add BBS+ public key if provided
  if (options.bbsPublicKey) {
    verificationMethods.push({
      id: `${did}#bbs-1`,
      type: 'Bls12381G2Key2020',
      controller: did,
      publicKeyMultibase: `z${Buffer.from(options.bbsPublicKey).toString('base64')}`,
    });
  }

  document.verificationMethod = verificationMethods;

  // Add authentication methods
  document.authentication = verificationMethods.map((vm) => vm.id);

  // Add assertion methods (for signing credentials)
  document.assertionMethod = verificationMethods.filter((vm) => vm.type.includes('Bls12381')).map((vm) => vm.id);

  // Add services if provided
  if (options.services && options.services.length > 0) {
    document.service = options.services;
  }

  return document;
}

/**
 * Adds a verification method to a DID Document
 *
 * @param document - The DID Document to modify
 * @param method - The verification method to add
 * @returns Updated DID Document
 */
export function addVerificationMethod(document: DIDDocument, method: VerificationMethod): DIDDocument {
  const verificationMethods = [...(document.verificationMethod ?? [])];

  // Check for duplicate
  if (verificationMethods.some((vm) => vm.id === method.id)) {
    throw new Error(`Verification method ${method.id} already exists`);
  }

  verificationMethods.push(method);

  return {
    ...document,
    verificationMethod: verificationMethods,
  };
}

/**
 * Removes a verification method from a DID Document
 *
 * @param document - The DID Document to modify
 * @param methodId - The ID of the verification method to remove
 * @returns Updated DID Document
 */
export function removeVerificationMethod(document: DIDDocument, methodId: string): DIDDocument {
  const verificationMethods = (document.verificationMethod ?? []).filter((vm) => vm.id !== methodId);

  // Also remove from purpose arrays
  const removeFromArray = (arr: (string | VerificationMethod)[] | undefined) =>
    arr?.filter((item) => (typeof item === 'string' ? item !== methodId : item.id !== methodId));

  return {
    ...document,
    verificationMethod: verificationMethods,
    authentication: removeFromArray(document.authentication),
    assertionMethod: removeFromArray(document.assertionMethod),
    keyAgreement: removeFromArray(document.keyAgreement),
    capabilityInvocation: removeFromArray(document.capabilityInvocation),
    capabilityDelegation: removeFromArray(document.capabilityDelegation),
  };
}

/**
 * Adds a service endpoint to a DID Document
 *
 * @param document - The DID Document to modify
 * @param service - The service endpoint to add
 * @returns Updated DID Document
 */
export function addService(document: DIDDocument, service: ServiceEndpoint): DIDDocument {
  const services = [...(document.service ?? [])];

  // Check for duplicate
  if (services.some((s) => s.id === service.id)) {
    throw new Error(`Service ${service.id} already exists`);
  }

  services.push(service);

  return {
    ...document,
    service: services,
  };
}

/**
 * Removes a service from a DID Document
 *
 * @param document - The DID Document to modify
 * @param serviceId - The ID of the service to remove
 * @returns Updated DID Document
 */
export function removeService(document: DIDDocument, serviceId: string): DIDDocument {
  const services = (document.service ?? []).filter((s) => s.id !== serviceId);

  return {
    ...document,
    service: services.length > 0 ? services : undefined,
  };
}

/**
 * Creates a BBS+ verification method
 *
 * @param did - The DID that controls this key
 * @param keyId - The key identifier (e.g., 'bbs-1')
 * @param bbsKeyPair - The BBS+ key pair
 * @returns Verification method for BBS+ signatures
 */
export function createBBSVerificationMethod(
  did: DIDString,
  keyId: string,
  bbsKeyPair: BBSKeyPair
): VerificationMethod {
  return {
    id: `${did}#${keyId}`,
    type: 'Bls12381G2Key2020',
    controller: did,
    publicKeyMultibase: bbsKeyPair.publicKeyBase58 ? `z${bbsKeyPair.publicKeyBase58}` : undefined,
  };
}

/**
 * Creates a service endpoint for credential verification
 *
 * @param did - The DID that owns this service
 * @param serviceId - The service identifier
 * @param endpoint - The service endpoint URL
 * @returns Service endpoint configuration
 */
export function createCredentialService(
  did: DIDString,
  serviceId: string,
  endpoint: string
): ServiceEndpoint {
  return {
    id: `${did}#${serviceId}`,
    type: 'CredentialService',
    serviceEndpoint: endpoint,
  };
}

/**
 * Creates a linked domains service endpoint
 *
 * @param did - The DID that owns this service
 * @param domains - Array of linked domain URLs
 * @returns Service endpoint configuration
 */
export function createLinkedDomainsService(did: DIDString, domains: string[]): ServiceEndpoint {
  return {
    id: `${did}#linked-domains`,
    type: 'LinkedDomains',
    serviceEndpoint: domains.length === 1 ? domains[0]! : domains,
  };
}

/**
 * Gets a specific verification method from a DID Document
 *
 * @param document - The DID Document
 * @param methodId - The ID of the verification method
 * @returns The verification method or undefined
 */
export function getVerificationMethod(document: DIDDocument, methodId: string): VerificationMethod | undefined {
  return document.verificationMethod?.find((vm) => vm.id === methodId);
}

/**
 * Gets all BBS+ verification methods from a DID Document
 *
 * @param document - The DID Document
 * @returns Array of BBS+ verification methods
 */
export function getBBSVerificationMethods(document: DIDDocument): VerificationMethod[] {
  return (document.verificationMethod ?? []).filter((vm) => vm.type === 'Bls12381G2Key2020');
}

/**
 * Validates a DID Document structure
 *
 * @param document - The document to validate
 * @returns Validation result with any errors
 */
export function validateDIDDocument(document: DIDDocument): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Check required fields
  if (!document['@context']) {
    errors.push('Missing @context');
  }

  if (!document.id) {
    errors.push('Missing id');
  }

  // Validate id format
  if (document.id && !document.id.startsWith('did:')) {
    errors.push('Invalid id format - must start with "did:"');
  }

  // Validate verification methods
  if (document.verificationMethod) {
    for (const vm of document.verificationMethod) {
      if (!vm.id) {
        errors.push('Verification method missing id');
      }
      if (!vm.type) {
        errors.push(`Verification method ${vm.id} missing type`);
      }
      if (!vm.controller) {
        errors.push(`Verification method ${vm.id} missing controller`);
      }
    }
  }

  // Validate services
  if (document.service) {
    for (const service of document.service) {
      if (!service.id) {
        errors.push('Service missing id');
      }
      if (!service.type) {
        errors.push(`Service ${service.id} missing type`);
      }
      if (!service.serviceEndpoint) {
        errors.push(`Service ${service.id} missing serviceEndpoint`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Serializes a DID Document to JSON
 *
 * @param document - The DID Document
 * @returns JSON string
 */
export function serializeDIDDocument(document: DIDDocument): string {
  return JSON.stringify(document, null, 2);
}

/**
 * Deserializes a JSON string to a DID Document
 *
 * @param json - The JSON string
 * @returns Parsed DID Document
 */
export function deserializeDIDDocument(json: string): DIDDocument {
  const document = JSON.parse(json) as DIDDocument;

  const validation = validateDIDDocument(document);
  if (!validation.valid) {
    throw new Error(`Invalid DID Document: ${validation.errors.join(', ')}`);
  }

  return document;
}
