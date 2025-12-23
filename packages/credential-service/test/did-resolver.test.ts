import { describe, it, expect } from 'vitest';
import {
  extractAddressFromDid,
  createDidFromAddress,
  getNetworkFromDid,
  isValidDid,
} from '../src/did/resolver.js';
import type { DIDString } from '../src/types/index.js';

describe('DID Resolver Utilities', () => {
  describe('extractAddressFromDid', () => {
    it('should extract address from network-specific DID', () => {
      const did = 'did:ethr:polygon:0x1234567890abcdef1234567890abcdef12345678' as DIDString;
      const address = extractAddressFromDid(did);

      expect(address).toBe('0x1234567890abcdef1234567890abcdef12345678');
    });

    it('should extract address from mainnet DID', () => {
      const did = 'did:ethr:0x1234567890abcdef1234567890abcdef12345678' as DIDString;
      const address = extractAddressFromDid(did);

      expect(address).toBe('0x1234567890abcdef1234567890abcdef12345678');
    });

    it('should throw for invalid DID format', () => {
      const invalidDid = 'did:ethr:invalid' as DIDString;

      expect(() => extractAddressFromDid(invalidDid)).toThrow('Invalid DID format');
    });
  });

  describe('createDidFromAddress', () => {
    it('should create a DID from an Ethereum address', () => {
      const address = '0x1234567890abcdef1234567890abcdef12345678';
      const did = createDidFromAddress(address);

      expect(did).toBe('did:ethr:polygon:0x1234567890abcdef1234567890abcdef12345678');
    });

    it('should create a DID with custom network', () => {
      const address = '0x1234567890abcdef1234567890abcdef12345678';
      const did = createDidFromAddress(address, 'polygon_amoy');

      expect(did).toBe('did:ethr:polygon_amoy:0x1234567890abcdef1234567890abcdef12345678');
    });

    it('should lowercase the address', () => {
      const address = '0x1234567890ABCDEF1234567890ABCDEF12345678';
      const did = createDidFromAddress(address);

      expect(did).toBe('did:ethr:polygon:0x1234567890abcdef1234567890abcdef12345678');
    });

    it('should throw for invalid address', () => {
      expect(() => createDidFromAddress('invalid')).toThrow('Invalid Ethereum address');
      expect(() => createDidFromAddress('0x123')).toThrow('Invalid Ethereum address');
    });
  });

  describe('getNetworkFromDid', () => {
    it('should return network from network-specific DID', () => {
      const did = 'did:ethr:polygon:0x1234567890abcdef1234567890abcdef12345678' as DIDString;
      const network = getNetworkFromDid(did);

      expect(network).toBe('polygon');
    });

    it('should return mainnet for DIDs without network', () => {
      const did = 'did:ethr:0x1234567890abcdef1234567890abcdef12345678' as DIDString;
      const network = getNetworkFromDid(did);

      expect(network).toBe('mainnet');
    });
  });

  describe('isValidDid', () => {
    it('should validate correct ethr DIDs', () => {
      expect(isValidDid('did:ethr:polygon:0x1234567890abcdef1234567890abcdef12345678')).toBe(true);
      expect(isValidDid('did:ethr:0x1234567890abcdef1234567890abcdef12345678')).toBe(true);
    });

    it('should reject invalid DID formats', () => {
      expect(isValidDid('not-a-did')).toBe(false);
      expect(isValidDid('did:ethr:')).toBe(false);
      expect(isValidDid('')).toBe(false);
    });

    it('should validate other DID methods', () => {
      expect(isValidDid('did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK')).toBe(true);
      expect(isValidDid('did:web:example.com')).toBe(true);
    });
  });
});
