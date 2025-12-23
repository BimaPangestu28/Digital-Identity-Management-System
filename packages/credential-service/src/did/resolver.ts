/**
 * DID Resolution Module
 *
 * Resolves Decentralized Identifiers (DIDs) to DID Documents
 * using the ethr-did-resolver for Ethereum/Polygon DIDs.
 */

import { Resolver } from 'did-resolver';
import { getResolver as getEthrResolver } from 'ethr-did-resolver';
import type { DIDDocument, DIDString, NetworkConfig, JSONWebKey } from '../types/index.js';
import { POLYGON_MAINNET, POLYGON_AMOY } from '../types/index.js';

// Cache for resolved DID documents
const didCache = new Map<string, { document: DIDDocument; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Singleton resolver instance
let resolverInstance: Resolver | null = null;

/**
 * Configuration for the DID resolver
 */
export interface ResolverConfig {
  networks: NetworkConfig[];
  infuraProjectId?: string;
  rpcUrls?: Record<string, string>;
}

/**
 * Initializes the DID resolver with network configurations
 *
 * @param config - Resolver configuration
 * @returns Configured Resolver instance
 */
export function initializeResolver(config: ResolverConfig): Resolver {
  const networks: Record<string, unknown>[] = [];

  for (const network of config.networks) {
    networks.push({
      name: network.name.toLowerCase().replace(' ', '_'),
      chainId: network.chainId,
      rpcUrl: config.rpcUrls?.[network.name] ?? network.rpcUrl,
      registry: network.contracts.didRegistry || undefined,
    });
  }

  const ethrResolver = getEthrResolver({
    networks,
    infuraProjectId: config.infuraProjectId,
  });

  resolverInstance = new Resolver({
    ...ethrResolver,
  });

  return resolverInstance;
}

/**
 * Gets the resolver instance, initializing with defaults if necessary
 */
function getResolver(): Resolver {
  if (!resolverInstance) {
    // Initialize with default Polygon networks
    initializeResolver({
      networks: [POLYGON_MAINNET, POLYGON_AMOY],
    });
  }

  return resolverInstance!;
}

/**
 * Resolves a DID to its DID Document
 *
 * @param did - The DID to resolve
 * @param options - Resolution options
 * @returns The resolved DID Document or null if not found
 */
export async function resolveDid(
  did: DIDString,
  options?: {
    noCache?: boolean;
  }
): Promise<DIDDocument | null> {
  // Check cache first
  if (!options?.noCache) {
    const cached = didCache.get(did);

    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.document;
    }
  }

  try {
    const resolver = getResolver();
    const result = await resolver.resolve(did);

    if (result.didResolutionMetadata.error) {
      console.error(`DID resolution error: ${result.didResolutionMetadata.error}`);
      return null;
    }

    if (!result.didDocument) {
      return null;
    }

    const document = result.didDocument as DIDDocument;

    // Cache the result
    didCache.set(did, {
      document,
      timestamp: Date.now(),
    });

    return document;
  } catch (error) {
    console.error(`Failed to resolve DID ${did}:`, error);
    return null;
  }
}

/**
 * Resolves multiple DIDs in parallel
 *
 * @param dids - Array of DIDs to resolve
 * @returns Map of DID to DID Document
 */
export async function resolveMultipleDids(dids: DIDString[]): Promise<Map<DIDString, DIDDocument | null>> {
  const results = new Map<DIDString, DIDDocument | null>();

  const resolutions = await Promise.all(dids.map(async (did) => ({ did, document: await resolveDid(did) })));

  for (const { did, document } of resolutions) {
    results.set(did, document);
  }

  return results;
}

/**
 * Clears the DID document cache
 */
export function clearCache(): void {
  didCache.clear();
}

/**
 * Gets cache statistics
 */
export function getCacheStats(): { size: number; entries: string[] } {
  return {
    size: didCache.size,
    entries: Array.from(didCache.keys()),
  };
}

/**
 * Extracts the Ethereum address from a DID
 *
 * @param did - The DID string (e.g., did:ethr:polygon:0x1234...)
 * @returns The Ethereum address
 */
export function extractAddressFromDid(did: DIDString): string {
  const parts = did.split(':');

  // did:ethr:0x1234... (mainnet)
  if (parts.length === 3 && parts[2]?.startsWith('0x')) {
    return parts[2];
  }

  // did:ethr:polygon:0x1234... (network-specific)
  if (parts.length === 4 && parts[3]?.startsWith('0x')) {
    return parts[3];
  }

  throw new Error(`Invalid DID format: ${did}`);
}

/**
 * Creates a DID from an Ethereum address
 *
 * @param address - The Ethereum address
 * @param network - The network name (e.g., 'polygon', 'polygon_amoy')
 * @returns The formatted DID
 */
export function createDidFromAddress(address: string, network: string = 'polygon'): DIDString {
  if (!address.startsWith('0x') || address.length !== 42) {
    throw new Error('Invalid Ethereum address');
  }

  return `did:ethr:${network}:${address.toLowerCase()}` as DIDString;
}

/**
 * Gets the network from a DID
 *
 * @param did - The DID string
 * @returns The network name or 'mainnet' if not specified
 */
export function getNetworkFromDid(did: DIDString): string {
  const parts = did.split(':');

  // did:ethr:0x1234... (mainnet)
  if (parts.length === 3) {
    return 'mainnet';
  }

  // did:ethr:polygon:0x1234... (network-specific)
  if (parts.length === 4) {
    return parts[2] ?? 'mainnet';
  }

  return 'mainnet';
}

/**
 * Validates a DID string format
 *
 * @param did - The string to validate
 * @returns True if the string is a valid DID format
 */
export function isValidDid(did: string): did is DIDString {
  // Basic format: did:method:identifier
  const didRegex = /^did:[a-z]+:[a-zA-Z0-9:._-]+$/;

  if (!didRegex.test(did)) {
    return false;
  }

  // For ethr method, validate the address
  if (did.startsWith('did:ethr:')) {
    try {
      extractAddressFromDid(did as DIDString);
      return true;
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Gets the controller of a DID
 *
 * @param did - The DID to check
 * @returns The controller DID or the DID itself if self-controlled
 */
export async function getController(did: DIDString): Promise<DIDString | null> {
  const document = await resolveDid(did);

  if (!document) {
    return null;
  }

  if (!document.controller) {
    return did; // Self-controlled
  }

  if (Array.isArray(document.controller)) {
    return document.controller[0] ?? did;
  }

  return document.controller;
}

/**
 * Gets verification methods from a DID Document
 *
 * @param did - The DID to resolve
 * @param purpose - Optional purpose filter (e.g., 'authentication', 'assertionMethod')
 * @returns Array of verification methods
 */
export async function getVerificationMethods(
  did: DIDString,
  purpose?: 'authentication' | 'assertionMethod' | 'keyAgreement' | 'capabilityInvocation' | 'capabilityDelegation'
): Promise<
  Array<{
    id: string;
    type: string;
    controller: string;
    publicKeyMultibase?: string;
    publicKeyJwk?: JSONWebKey;
    blockchainAccountId?: string;
  }>
> {
  const document = await resolveDid(did);

  if (!document) {
    return [];
  }

  let methods = document.verificationMethod ?? [];

  if (purpose && document[purpose]) {
    const purposeRefs = document[purpose];
    const referencedIds = (purposeRefs as Array<string | { id: string }>)
      .map((ref) => (typeof ref === 'string' ? ref : ref.id))
      .filter(Boolean);

    methods = methods.filter((m) => referencedIds.includes(m.id));
  }

  return methods;
}
