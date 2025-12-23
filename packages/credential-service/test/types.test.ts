import { describe, it, expect } from 'vitest';
import {
  CredentialType,
  CredentialStatus,
  CONTEXTS,
  POLYGON_MAINNET,
  POLYGON_AMOY,
} from '../src/types/index.js';

describe('Types', () => {
  describe('CredentialType enum', () => {
    it('should have expected credential types', () => {
      expect(CredentialType.UniversityDegree).toBe('UniversityDegree');
      expect(CredentialType.EmploymentCredential).toBe('EmploymentCredential');
      expect(CredentialType.GovernmentID).toBe('GovernmentID');
      expect(CredentialType.ProfessionalLicense).toBe('ProfessionalLicense');
      expect(CredentialType.AgeVerification).toBe('AgeVerification');
    });
  });

  describe('CredentialStatus', () => {
    it('should have expected status values', () => {
      expect(CredentialStatus.NotFound).toBe(0);
      expect(CredentialStatus.Active).toBe(1);
      expect(CredentialStatus.Revoked).toBe(2);
      expect(CredentialStatus.Expired).toBe(3);
    });
  });

  describe('CONTEXTS', () => {
    it('should have valid W3C credential context URLs', () => {
      expect(CONTEXTS.CREDENTIALS_V1).toBe('https://www.w3.org/2018/credentials/v1');
      expect(CONTEXTS.BBS_V1).toBe('https://w3id.org/security/bbs/v1');
      expect(CONTEXTS.DID_V1).toBe('https://www.w3.org/ns/did/v1');
    });
  });

  describe('Network configurations', () => {
    it('should have valid Polygon mainnet config', () => {
      expect(POLYGON_MAINNET.chainId).toBe(137);
      expect(POLYGON_MAINNET.name).toBe('Polygon Mainnet');
      expect(POLYGON_MAINNET.rpcUrl).toBe('https://polygon-rpc.com');
    });

    it('should have valid Polygon Amoy testnet config', () => {
      expect(POLYGON_AMOY.chainId).toBe(80002);
      expect(POLYGON_AMOY.name).toBe('Polygon Amoy Testnet');
      expect(POLYGON_AMOY.rpcUrl).toBe('https://rpc-amoy.polygon.technology');
    });
  });
});
