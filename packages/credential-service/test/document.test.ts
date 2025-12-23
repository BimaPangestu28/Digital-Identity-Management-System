/**
 * Tests for DID Document Module
 */
import { describe, it, expect } from 'vitest';
import {
  createDIDDocument,
  addVerificationMethod,
  removeVerificationMethod,
  addService,
  removeService,
  createCredentialService,
  createLinkedDomainsService,
  getVerificationMethod,
  getBBSVerificationMethods,
  validateDIDDocument,
  serializeDIDDocument,
  deserializeDIDDocument,
} from '../src/did/document.js';
import type { DIDDocument, VerificationMethod, ServiceEndpoint } from '../src/types/index.js';

describe('DID Document Module', () => {
  const testAddress = '0x1234567890123456789012345678901234567890';
  const testDid = `did:ethr:polygon:${testAddress}`;

  describe('createDIDDocument', () => {
    it('should create a basic DID Document', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });

      expect(doc.id).toBe(testDid);
      expect(doc['@context']).toBeDefined();
      expect(Array.isArray(doc['@context'])).toBe(true);
    });

    it('should include controller verification method', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });

      expect(doc.verificationMethod).toBeDefined();
      expect(doc.verificationMethod!.length).toBeGreaterThan(0);

      const controllerMethod = doc.verificationMethod!.find((vm) =>
        vm.id.endsWith('#controller')
      );
      expect(controllerMethod).toBeDefined();
      expect(controllerMethod!.type).toBe('EcdsaSecp256k1RecoveryMethod2020');
    });

    it('should add BBS+ verification method when bbsPublicKey is provided', () => {
      const bbsPublicKey = new Uint8Array(96).fill(1);

      const doc = createDIDDocument({
        address: testAddress,
        network: 'polygon',
        bbsPublicKey,
      });

      const bbsMethod = doc.verificationMethod!.find((vm) =>
        vm.type === 'Bls12381G2Key2020'
      );
      expect(bbsMethod).toBeDefined();
      expect(bbsMethod!.publicKeyMultibase).toBeDefined();
    });

    it('should add services when provided', () => {
      const services: ServiceEndpoint[] = [
        {
          id: `${testDid}#credential-service`,
          type: 'CredentialService',
          serviceEndpoint: 'https://example.com/credentials',
        },
      ];

      const doc = createDIDDocument({
        address: testAddress,
        network: 'polygon',
        services,
      });

      expect(doc.service).toBeDefined();
      expect(doc.service!.length).toBe(1);
      expect(doc.service![0].type).toBe('CredentialService');
    });

    it('should set controller when provided', () => {
      const controller = 'did:ethr:polygon:0x0987654321098765432109876543210987654321';

      const doc = createDIDDocument({
        address: testAddress,
        network: 'polygon',
        controller,
      });

      expect(doc.controller).toBe(controller);
    });
  });

  describe('addVerificationMethod', () => {
    it('should add a new verification method', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });
      const initialCount = doc.verificationMethod!.length;

      const newMethod: VerificationMethod = {
        id: `${testDid}#new-key`,
        type: 'Ed25519VerificationKey2020',
        controller: testDid,
        publicKeyMultibase: 'z6Mkf5rGMoatrSj1f4CyvuHBeXJELe9RPdzo2PKGNCKVtZxP',
      };

      const updatedDoc = addVerificationMethod(doc, newMethod);

      expect(updatedDoc.verificationMethod!.length).toBe(initialCount + 1);
      expect(updatedDoc.verificationMethod!.find((vm) => vm.id === newMethod.id)).toBeDefined();
    });

    it('should throw error for duplicate verification method', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });

      const duplicateMethod: VerificationMethod = {
        id: `${testDid}#controller`,
        type: 'Ed25519VerificationKey2020',
        controller: testDid,
      };

      expect(() => addVerificationMethod(doc, duplicateMethod)).toThrow(
        'already exists'
      );
    });
  });

  describe('removeVerificationMethod', () => {
    it('should remove a verification method', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });
      const initialCount = doc.verificationMethod!.length;

      const methodToRemove = doc.verificationMethod![0].id;
      const updatedDoc = removeVerificationMethod(doc, methodToRemove);

      expect(updatedDoc.verificationMethod!.length).toBe(initialCount - 1);
      expect(
        updatedDoc.verificationMethod!.find((vm) => vm.id === methodToRemove)
      ).toBeUndefined();
    });

    it('should also remove method from authentication array', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });
      const methodToRemove = doc.verificationMethod![0].id;

      const updatedDoc = removeVerificationMethod(doc, methodToRemove);

      expect(updatedDoc.authentication).not.toContain(methodToRemove);
    });
  });

  describe('addService / removeService', () => {
    it('should add a service endpoint', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });

      const service: ServiceEndpoint = {
        id: `${testDid}#api`,
        type: 'API',
        serviceEndpoint: 'https://api.example.com',
      };

      const updatedDoc = addService(doc, service);

      expect(updatedDoc.service).toBeDefined();
      expect(updatedDoc.service!.find((s) => s.id === service.id)).toBeDefined();
    });

    it('should throw error for duplicate service', () => {
      const doc = createDIDDocument({
        address: testAddress,
        network: 'polygon',
        services: [
          {
            id: `${testDid}#api`,
            type: 'API',
            serviceEndpoint: 'https://api.example.com',
          },
        ],
      });

      const duplicateService: ServiceEndpoint = {
        id: `${testDid}#api`,
        type: 'API',
        serviceEndpoint: 'https://other.example.com',
      };

      expect(() => addService(doc, duplicateService)).toThrow('already exists');
    });

    it('should remove a service endpoint', () => {
      const doc = createDIDDocument({
        address: testAddress,
        network: 'polygon',
        services: [
          {
            id: `${testDid}#api`,
            type: 'API',
            serviceEndpoint: 'https://api.example.com',
          },
        ],
      });

      const updatedDoc = removeService(doc, `${testDid}#api`);

      expect(updatedDoc.service).toBeUndefined();
    });
  });

  describe('createCredentialService', () => {
    it('should create a credential service endpoint', () => {
      const service = createCredentialService(
        testDid,
        'credentials',
        'https://credentials.example.com'
      );

      expect(service.id).toBe(`${testDid}#credentials`);
      expect(service.type).toBe('CredentialService');
      expect(service.serviceEndpoint).toBe('https://credentials.example.com');
    });
  });

  describe('createLinkedDomainsService', () => {
    it('should create a linked domains service with single domain', () => {
      const service = createLinkedDomainsService(testDid, ['https://example.com']);

      expect(service.id).toBe(`${testDid}#linked-domains`);
      expect(service.type).toBe('LinkedDomains');
      expect(service.serviceEndpoint).toBe('https://example.com');
    });

    it('should create a linked domains service with multiple domains', () => {
      const domains = ['https://example.com', 'https://example.org'];
      const service = createLinkedDomainsService(testDid, domains);

      expect(service.serviceEndpoint).toEqual(domains);
    });
  });

  describe('getVerificationMethod', () => {
    it('should find a verification method by ID', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });
      const methodId = `${testDid}#controller`;

      const method = getVerificationMethod(doc, methodId);

      expect(method).toBeDefined();
      expect(method!.id).toBe(methodId);
    });

    it('should return undefined for non-existent method', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });

      const method = getVerificationMethod(doc, `${testDid}#nonexistent`);

      expect(method).toBeUndefined();
    });
  });

  describe('getBBSVerificationMethods', () => {
    it('should return BBS+ verification methods', () => {
      const bbsPublicKey = new Uint8Array(96).fill(1);
      const doc = createDIDDocument({
        address: testAddress,
        network: 'polygon',
        bbsPublicKey,
      });

      const bbsMethods = getBBSVerificationMethods(doc);

      expect(bbsMethods.length).toBeGreaterThan(0);
      expect(bbsMethods[0].type).toBe('Bls12381G2Key2020');
    });

    it('should return empty array when no BBS+ methods exist', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });

      const bbsMethods = getBBSVerificationMethods(doc);

      expect(bbsMethods.length).toBe(0);
    });
  });

  describe('validateDIDDocument', () => {
    it('should validate a correct DID Document', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });

      const result = validateDIDDocument(doc);

      expect(result.valid).toBe(true);
      expect(result.errors.length).toBe(0);
    });

    it('should fail validation for missing @context', () => {
      const invalidDoc = {
        id: testDid,
      } as DIDDocument;

      const result = validateDIDDocument(invalidDoc);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Missing @context');
    });

    it('should fail validation for missing id', () => {
      const invalidDoc = {
        '@context': ['https://www.w3.org/ns/did/v1'],
      } as DIDDocument;

      const result = validateDIDDocument(invalidDoc);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Missing id');
    });

    it('should fail validation for invalid id format', () => {
      const invalidDoc = {
        '@context': ['https://www.w3.org/ns/did/v1'],
        id: 'invalid-id-format',
      } as DIDDocument;

      const result = validateDIDDocument(invalidDoc);

      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('Invalid id format'))).toBe(true);
    });
  });

  describe('serializeDIDDocument / deserializeDIDDocument', () => {
    it('should serialize and deserialize a DID Document', () => {
      const doc = createDIDDocument({ address: testAddress, network: 'polygon' });

      const serialized = serializeDIDDocument(doc);
      expect(typeof serialized).toBe('string');

      const deserialized = deserializeDIDDocument(serialized);
      expect(deserialized.id).toBe(doc.id);
      expect(deserialized.verificationMethod!.length).toBe(
        doc.verificationMethod!.length
      );
    });

    it('should throw error for invalid JSON when deserializing', () => {
      expect(() => deserializeDIDDocument('invalid json')).toThrow();
    });

    it('should throw error for invalid DID Document when deserializing', () => {
      const invalidJson = JSON.stringify({ foo: 'bar' });

      expect(() => deserializeDIDDocument(invalidJson)).toThrow('Invalid DID Document');
    });
  });
});
