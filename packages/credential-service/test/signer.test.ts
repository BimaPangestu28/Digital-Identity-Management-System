/**
 * Tests for BBS+ Signer Module
 */
import { describe, it, expect, beforeAll } from 'vitest';
import {
  generateKeyPair,
  serializeKeyPair,
  deserializeKeyPair,
  signCredential,
  verifySignature,
  credentialToMessages,
  calculateCredentialHash,
  getIssuerDid,
  getHolderDid,
} from '../src/bbs/signer.js';
import type { BBSKeyPair, VerifiableCredential } from '../src/types/index.js';

describe('BBS+ Signer Module', () => {
  let keyPair: BBSKeyPair;

  beforeAll(async () => {
    keyPair = await generateKeyPair();
  });

  describe('generateKeyPair', () => {
    it('should generate a valid BBS+ key pair', async () => {
      const keys = await generateKeyPair();

      expect(keys.publicKey).toBeDefined();
      expect(keys.secretKey).toBeDefined();
      expect(keys.publicKey).toBeInstanceOf(Uint8Array);
      expect(keys.secretKey).toBeInstanceOf(Uint8Array);
      expect(keys.publicKey.length).toBeGreaterThan(0);
      expect(keys.secretKey!.length).toBeGreaterThan(0);
    });

    it('should generate unique key pairs', async () => {
      const keys1 = await generateKeyPair();
      const keys2 = await generateKeyPair();

      expect(Buffer.from(keys1.publicKey).toString('base64')).not.toEqual(
        Buffer.from(keys2.publicKey).toString('base64')
      );
    });
  });

  describe('serializeKeyPair / deserializeKeyPair', () => {
    it('should serialize and deserialize key pair correctly', async () => {
      const serialized = serializeKeyPair(keyPair);

      expect(typeof serialized.publicKey).toBe('string');
      expect(typeof serialized.secretKey).toBe('string');

      const deserialized = deserializeKeyPair(serialized);

      expect(Buffer.from(deserialized.publicKey).toString('base64')).toEqual(
        Buffer.from(keyPair.publicKey).toString('base64')
      );
      expect(Buffer.from(deserialized.secretKey!).toString('base64')).toEqual(
        Buffer.from(keyPair.secretKey!).toString('base64')
      );
    });

    it('should handle key pair without secret key', () => {
      const publicOnlyKeyPair: BBSKeyPair = {
        publicKey: keyPair.publicKey,
      };

      const serialized = serializeKeyPair(publicOnlyKeyPair);

      expect(serialized.publicKey).toBeDefined();
      expect(serialized.secretKey).toBeUndefined();

      const deserialized = deserializeKeyPair(serialized);
      expect(deserialized.secretKey).toBeUndefined();
    });
  });

  describe('signCredential', () => {
    const baseCredential = {
      '@context': ['https://www.w3.org/2018/credentials/v1'],
      type: ['VerifiableCredential', 'UniversityDegree'],
      issuer: {
        id: 'did:ethr:polygon:0x1234567890123456789012345678901234567890',
        name: 'Test University',
      },
      issuanceDate: '2024-01-01T00:00:00Z',
      credentialSubject: {
        id: 'did:ethr:polygon:0x0987654321098765432109876543210987654321',
        degree: 'Bachelor of Science',
        field: 'Computer Science',
      },
    };

    it('should sign a credential successfully', async () => {
      const verificationMethod = 'did:ethr:polygon:0x1234567890123456789012345678901234567890#bbs-1';

      const signedCredential = await signCredential(baseCredential, keyPair, verificationMethod);

      expect(signedCredential.proof).toBeDefined();
      expect(signedCredential.proof!.type).toBe('BbsBlsSignature2020');
      expect(signedCredential.proof!.verificationMethod).toBe(verificationMethod);
      expect(signedCredential.proof!.proofPurpose).toBe('assertionMethod');
      expect(signedCredential.proof!.proofValue).toBeDefined();
      expect(signedCredential.proof!.created).toBeDefined();
    });

    it('should include BBS context if not present', async () => {
      const signedCredential = await signCredential(
        baseCredential,
        keyPair,
        'did:ethr:polygon:0x123#bbs-1'
      );

      const contexts = signedCredential['@context'];
      expect(contexts).toContain('https://w3id.org/security/bbs/v1');
    });

    it('should generate credential ID if not provided', async () => {
      const signedCredential = await signCredential(
        baseCredential,
        keyPair,
        'did:ethr:polygon:0x123#bbs-1'
      );

      expect(signedCredential.id).toBeDefined();
      expect(signedCredential.id).toMatch(/^urn:uuid:/);
    });

    it('should throw error when secret key is missing', async () => {
      const publicOnlyKeyPair: BBSKeyPair = {
        publicKey: keyPair.publicKey,
      };

      await expect(
        signCredential(baseCredential, publicOnlyKeyPair, 'did:ethr:polygon:0x123#bbs-1')
      ).rejects.toThrow('Secret key is required for signing');
    });
  });

  describe('verifySignature', () => {
    it('should verify a valid signature', async () => {
      const credential = {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential', 'TestCredential'],
        issuer: 'did:ethr:polygon:0x1234567890123456789012345678901234567890',
        issuanceDate: '2024-01-01T00:00:00Z',
        credentialSubject: {
          id: 'did:ethr:polygon:0x0987654321098765432109876543210987654321',
          name: 'Test',
        },
      };

      const signedCredential = await signCredential(
        credential,
        keyPair,
        'did:ethr:polygon:0x1234567890123456789012345678901234567890#bbs-1'
      );

      const isValid = await verifySignature(signedCredential, keyPair.publicKey);

      expect(isValid).toBe(true);
    });

    it('should reject invalid signature', async () => {
      const credential = {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential', 'TestCredential'],
        issuer: 'did:ethr:polygon:0x1234567890123456789012345678901234567890',
        issuanceDate: '2024-01-01T00:00:00Z',
        credentialSubject: {
          id: 'did:ethr:polygon:0x0987654321098765432109876543210987654321',
          name: 'Test',
        },
      };

      const signedCredential = await signCredential(
        credential,
        keyPair,
        'did:ethr:polygon:0x1234567890123456789012345678901234567890#bbs-1'
      );

      // Generate a different key pair
      const differentKeyPair = await generateKeyPair();

      const isValid = await verifySignature(signedCredential, differentKeyPair.publicKey);

      expect(isValid).toBe(false);
    });

    it('should return false for credential without proof', async () => {
      const credential: VerifiableCredential = {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential'],
        issuer: 'did:ethr:polygon:0x123',
        issuanceDate: '2024-01-01T00:00:00Z',
        credentialSubject: { id: 'did:ethr:polygon:0x456' },
      };

      const isValid = await verifySignature(credential, keyPair.publicKey);

      expect(isValid).toBe(false);
    });
  });

  describe('credentialToMessages', () => {
    it('should convert credential to messages array', () => {
      const credential = {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential', 'TestCredential'],
        issuer: 'did:ethr:polygon:0x123',
        issuanceDate: '2024-01-01T00:00:00Z',
        credentialSubject: {
          id: 'did:ethr:polygon:0x456',
          name: 'Test',
        },
      };

      const messages = credentialToMessages(credential);

      expect(Array.isArray(messages)).toBe(true);
      expect(messages.length).toBeGreaterThan(0);
      expect(messages[0]).toBeInstanceOf(Uint8Array);
    });
  });

  describe('calculateCredentialHash', () => {
    it('should calculate a valid keccak256 hash', async () => {
      const credential = await signCredential(
        {
          '@context': ['https://www.w3.org/2018/credentials/v1'],
          type: ['VerifiableCredential'],
          issuer: 'did:ethr:polygon:0x123',
          issuanceDate: '2024-01-01T00:00:00Z',
          credentialSubject: { id: 'did:ethr:polygon:0x456' },
        },
        keyPair,
        'did:ethr:polygon:0x123#bbs-1'
      );

      const hash = calculateCredentialHash(credential);

      expect(hash).toBeDefined();
      expect(hash).toMatch(/^0x[a-fA-F0-9]{64}$/);
    });

    it('should produce consistent hashes for same credential', async () => {
      const credential = await signCredential(
        {
          '@context': ['https://www.w3.org/2018/credentials/v1'],
          type: ['VerifiableCredential'],
          issuer: 'did:ethr:polygon:0x123',
          issuanceDate: '2024-01-01T00:00:00Z',
          credentialSubject: { id: 'did:ethr:polygon:0x456' },
        },
        keyPair,
        'did:ethr:polygon:0x123#bbs-1'
      );

      const hash1 = calculateCredentialHash(credential);
      const hash2 = calculateCredentialHash(credential);

      expect(hash1).toBe(hash2);
    });
  });

  describe('getIssuerDid', () => {
    it('should extract issuer DID from string issuer', () => {
      const credential: VerifiableCredential = {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential'],
        issuer: 'did:ethr:polygon:0x1234567890123456789012345678901234567890',
        issuanceDate: '2024-01-01T00:00:00Z',
        credentialSubject: { id: 'did:ethr:polygon:0x456' },
      };

      const issuerDid = getIssuerDid(credential);

      expect(issuerDid).toBe('did:ethr:polygon:0x1234567890123456789012345678901234567890');
    });

    it('should extract issuer DID from object issuer', () => {
      const credential: VerifiableCredential = {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential'],
        issuer: {
          id: 'did:ethr:polygon:0x1234567890123456789012345678901234567890',
          name: 'Test Issuer',
        },
        issuanceDate: '2024-01-01T00:00:00Z',
        credentialSubject: { id: 'did:ethr:polygon:0x456' },
      };

      const issuerDid = getIssuerDid(credential);

      expect(issuerDid).toBe('did:ethr:polygon:0x1234567890123456789012345678901234567890');
    });
  });

  describe('getHolderDid', () => {
    it('should extract holder DID from credential subject', () => {
      const credential: VerifiableCredential = {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential'],
        issuer: 'did:ethr:polygon:0x123',
        issuanceDate: '2024-01-01T00:00:00Z',
        credentialSubject: {
          id: 'did:ethr:polygon:0x0987654321098765432109876543210987654321',
        },
      };

      const holderDid = getHolderDid(credential);

      expect(holderDid).toBe('did:ethr:polygon:0x0987654321098765432109876543210987654321');
    });

    it('should return undefined if holder ID is not present', () => {
      const credential: VerifiableCredential = {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential'],
        issuer: 'did:ethr:polygon:0x123',
        issuanceDate: '2024-01-01T00:00:00Z',
        credentialSubject: {
          name: 'Test',
        },
      };

      const holderDid = getHolderDid(credential);

      expect(holderDid).toBeUndefined();
    });
  });
});
