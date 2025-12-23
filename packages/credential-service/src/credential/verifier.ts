/**
 * Credential Verifier Module
 *
 * Handles verification of credentials and presentations from the verifier's perspective
 */

import { ethers } from 'ethers';
import type {
  VerifiableCredential,
  VerifiablePresentation,
  DIDString,
  VerificationResult,
  CredentialStatus,
} from '../types/index.js';
import { CredentialStatus as CredentialStatusValues } from '../types/index.js';
import { verifyCredential, verifyPresentation, verifyTrustedIssuer } from '../bbs/verifier.js';
import { verifySelectiveDisclosure } from '../bbs/selectiveDisclosure.js';
import { resolveDid, extractAddressFromDid } from '../did/resolver.js';
import { calculateCredentialHash, getIssuerDid } from '../bbs/signer.js';

// Contract ABIs
const CREDENTIAL_REGISTRY_ABI = [
  'function getCredentialStatus(bytes32 credentialHash) view returns (uint8)',
  'function getCredentialRecord(bytes32 credentialHash) view returns (tuple(address issuer, address holder, uint256 issuedAt, uint256 expiresAt, bool revoked, uint256 revokedAt))',
  'function isCredentialValid(bytes32 credentialHash) view returns (bool)',
  'function verifyCredential(bytes32 credentialHash, address expectedIssuer, address expectedHolder) view returns (bool)',
];

const ISSUER_REGISTRY_ABI = [
  'function isIssuer(address issuer) view returns (bool)',
  'function canIssue(address issuer, string credentialType) view returns (bool)',
  'function getIssuerStatus(address issuer) view returns (uint8)',
];

/**
 * Credential Verifier class
 *
 * Performs comprehensive verification of credentials and presentations
 */
export class CredentialVerifier {
  private provider: ethers.JsonRpcProvider;
  private credentialRegistry?: ethers.Contract;
  private issuerRegistry?: ethers.Contract;
  private trustedIssuers: DIDString[];

  /**
   * Creates a new CredentialVerifier instance
   *
   * @param providerUrl - Ethereum/Polygon RPC URL
   * @param contracts - Contract addresses
   * @param trustedIssuers - Optional list of trusted issuer DIDs
   */
  constructor(
    providerUrl: string,
    contracts?: {
      credentialRegistry?: string;
      issuerRegistry?: string;
    },
    trustedIssuers?: DIDString[]
  ) {
    this.provider = new ethers.JsonRpcProvider(providerUrl);
    this.trustedIssuers = trustedIssuers ?? [];

    if (contracts?.credentialRegistry) {
      this.credentialRegistry = new ethers.Contract(
        contracts.credentialRegistry,
        CREDENTIAL_REGISTRY_ABI,
        this.provider
      );
    }

    if (contracts?.issuerRegistry) {
      this.issuerRegistry = new ethers.Contract(contracts.issuerRegistry, ISSUER_REGISTRY_ABI, this.provider);
    }
  }

  /**
   * Verifies a verifiable credential
   *
   * @param credential - The credential to verify
   * @param options - Verification options
   * @returns Verification result
   */
  async verify(
    credential: VerifiableCredential,
    options?: {
      checkOnChain?: boolean;
      checkTrustedIssuer?: boolean;
      requiredCredentialType?: string;
    }
  ): Promise<VerificationResult> {
    const errors: string[] = [];

    // 1. Check credential type if required
    if (options?.requiredCredentialType && !credential.type.includes(options.requiredCredentialType)) {
      errors.push(`Credential does not have required type: ${options.requiredCredentialType}`);
      return { verified: false, errors };
    }

    // 2. Check trusted issuer if required
    if (options?.checkTrustedIssuer && this.trustedIssuers.length > 0) {
      if (!verifyTrustedIssuer(credential, this.trustedIssuers)) {
        errors.push('Issuer is not in the trusted list');
        return { verified: false, errors };
      }
    }

    // 3. Verify cryptographic signature
    const signatureResult = await verifyCredential(credential);

    if (!signatureResult.verified) {
      return signatureResult;
    }

    // 4. Check on-chain status if requested
    let onChainStatus: CredentialStatus | undefined;

    if (options?.checkOnChain && this.credentialRegistry) {
      try {
        onChainStatus = await this.checkOnChainStatus(credential);

        if (onChainStatus !== CredentialStatusValues.Active) {
          const statusName = getStatusName(onChainStatus);
          errors.push(`Credential is not active on-chain (status: ${statusName})`);
          return { verified: false, errors, onChainStatus };
        }
      } catch (error) {
        errors.push(`Failed to check on-chain status: ${error}`);
      }
    }

    // 5. Check if issuer is registered on-chain
    if (options?.checkOnChain && this.issuerRegistry) {
      try {
        const issuerValid = await this.checkIssuerOnChain(credential);

        if (!issuerValid) {
          errors.push('Issuer is not registered or not authorized for this credential type');
          return { verified: false, errors };
        }
      } catch (error) {
        errors.push(`Failed to check issuer status: ${error}`);
      }
    }

    return {
      verified: true,
      credentialId: credential.id,
      issuer: getIssuerDid(credential),
      holder: credential.credentialSubject.id,
      onChainStatus,
    };
  }

  /**
   * Verifies a verifiable presentation
   *
   * @param presentation - The presentation to verify
   * @param options - Verification options
   * @returns Verification result
   */
  async verifyPresentation(
    presentation: VerifiablePresentation,
    options?: {
      challenge?: string;
      domain?: string;
      checkOnChain?: boolean;
      checkTrustedIssuers?: boolean;
    }
  ): Promise<VerificationResult> {
    // Verify the presentation structure and proof
    const result = await verifyPresentation(presentation, {
      challenge: options?.challenge,
      domain: options?.domain,
    });

    if (!result.verified) {
      return result;
    }

    // Verify each credential in the presentation
    for (const credential of presentation.verifiableCredential) {
      const credResult = await this.verify(credential, {
        checkOnChain: options?.checkOnChain,
        checkTrustedIssuer: options?.checkTrustedIssuers,
      });

      if (!credResult.verified) {
        return credResult;
      }
    }

    return {
      verified: true,
      holder: presentation.holder,
    };
  }

  /**
   * Verifies a presentation with selective disclosure
   *
   * @param presentation - The presentation with derived proofs
   * @param issuerPublicKey - The issuer's BBS+ public key
   * @param options - Verification options
   * @returns True if verified
   */
  async verifySelectiveDisclosurePresentation(
    presentation: VerifiablePresentation,
    issuerPublicKey: Uint8Array,
    options?: {
      challenge?: string;
      domain?: string;
    }
  ): Promise<boolean> {
    return verifySelectiveDisclosure(presentation, issuerPublicKey, options);
  }

  /**
   * Adds a trusted issuer
   *
   * @param issuerDid - The issuer's DID
   */
  addTrustedIssuer(issuerDid: DIDString): void {
    if (!this.trustedIssuers.includes(issuerDid)) {
      this.trustedIssuers.push(issuerDid);
    }
  }

  /**
   * Removes a trusted issuer
   *
   * @param issuerDid - The issuer's DID
   */
  removeTrustedIssuer(issuerDid: DIDString): void {
    this.trustedIssuers = this.trustedIssuers.filter((did) => did !== issuerDid);
  }

  /**
   * Gets the list of trusted issuers
   */
  getTrustedIssuers(): DIDString[] {
    return [...this.trustedIssuers];
  }

  /**
   * Checks the on-chain status of a credential
   */
  private async checkOnChainStatus(credential: VerifiableCredential): Promise<CredentialStatus> {
    if (!this.credentialRegistry) {
      throw new Error('Credential registry not configured');
    }

    const hash = calculateCredentialHash(credential);
    const getCredentialStatusFn = this.credentialRegistry['getCredentialStatus'] as (hash: string) => Promise<number>;
    const status = await getCredentialStatusFn(hash);

    return Number(status) as CredentialStatus;
  }

  /**
   * Checks if the issuer is valid on-chain
   */
  private async checkIssuerOnChain(credential: VerifiableCredential): Promise<boolean> {
    if (!this.issuerRegistry) {
      return true; // Skip check if registry not configured
    }

    const issuerDid = getIssuerDid(credential);
    const issuerAddress = extractAddressFromDid(issuerDid);

    // Check if issuer is registered
    const isIssuerFn = this.issuerRegistry['isIssuer'] as (address: string) => Promise<boolean>;
    const isRegistered = await isIssuerFn(issuerAddress);

    if (!isRegistered) {
      return false;
    }

    // Check if issuer can issue this credential type
    const credentialType = credential.type.find((t) => t !== 'VerifiableCredential');

    if (credentialType) {
      const canIssueFn = this.issuerRegistry['canIssue'] as (address: string, type: string) => Promise<boolean>;
      return canIssueFn(issuerAddress, credentialType);
    }

    return true;
  }
}

/**
 * Creates a verification challenge for presentations
 *
 * @returns Random challenge string
 */
export function createChallenge(): string {
  return ethers.hexlify(ethers.randomBytes(32));
}

/**
 * Extracts specific claims from a credential
 *
 * @param credential - The credential
 * @param claimPaths - Paths to the claims to extract
 * @returns Object with extracted claims
 */
export function extractClaims(
  credential: VerifiableCredential,
  claimPaths: string[]
): Record<string, unknown> {
  const claims: Record<string, unknown> = {};

  for (const path of claimPaths) {
    const value = getNestedValue(credential.credentialSubject, path);

    if (value !== undefined) {
      claims[path] = value;
    }
  }

  return claims;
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
 * Gets a human-readable status name
 */
function getStatusName(status: CredentialStatus): string {
  switch (status) {
    case CredentialStatusValues.NotFound:
      return 'NotFound';
    case CredentialStatusValues.Active:
      return 'Active';
    case CredentialStatusValues.Revoked:
      return 'Revoked';
    case CredentialStatusValues.Expired:
      return 'Expired';
    default:
      return 'Unknown';
  }
}
