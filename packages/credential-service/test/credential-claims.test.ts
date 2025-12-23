import { describe, it, expect } from 'vitest';
import { CredentialClaims } from '../src/credential/issuer.js';

describe('CredentialClaims', () => {
  describe('universityDegree', () => {
    it('should create university degree claims', () => {
      const claims = CredentialClaims.universityDegree({
        degreeName: 'Bachelor of Science in Computer Science',
        degreeType: 'Bachelor',
        fieldOfStudy: 'Computer Science',
        university: 'MIT',
        graduationDate: '2024-05-15',
      });

      expect(claims).toEqual({
        degree: {
          name: 'Bachelor of Science in Computer Science',
          type: 'Bachelor',
          fieldOfStudy: 'Computer Science',
        },
        institution: {
          name: 'MIT',
        },
        graduationDate: '2024-05-15',
      });
    });

    it('should include optional GPA', () => {
      const claims = CredentialClaims.universityDegree({
        degreeName: 'Master of Science',
        degreeType: 'Master',
        fieldOfStudy: 'Data Science',
        university: 'Stanford',
        graduationDate: '2024-05-15',
        gpa: 3.9,
      });

      expect(claims.gpa).toBe(3.9);
    });
  });

  describe('employment', () => {
    it('should create employment claims', () => {
      const claims = CredentialClaims.employment({
        employer: 'Anthropic',
        jobTitle: 'Software Engineer',
        startDate: '2023-01-15',
      });

      expect(claims).toEqual({
        employer: {
          name: 'Anthropic',
        },
        jobTitle: 'Software Engineer',
        startDate: '2023-01-15',
      });
    });

    it('should include optional fields', () => {
      const claims = CredentialClaims.employment({
        employer: 'Anthropic',
        jobTitle: 'Software Engineer',
        startDate: '2023-01-15',
        endDate: '2024-01-15',
        department: 'Engineering',
      });

      expect(claims.endDate).toBe('2024-01-15');
      expect(claims.department).toBe('Engineering');
    });
  });

  describe('governmentId', () => {
    it('should create government ID claims', () => {
      const claims = CredentialClaims.governmentId({
        idType: 'Passport',
        idNumber: 'AB123456',
        fullName: 'John Doe',
        dateOfBirth: '1990-01-01',
        nationality: 'Indonesian',
        issueDate: '2020-01-01',
        expiryDate: '2030-01-01',
      });

      expect(claims).toEqual({
        idType: 'Passport',
        idNumber: 'AB123456',
        fullName: 'John Doe',
        dateOfBirth: '1990-01-01',
        nationality: 'Indonesian',
        issueDate: '2020-01-01',
        expiryDate: '2030-01-01',
      });
    });
  });

  describe('ageVerification', () => {
    it('should create age verification claims', () => {
      const claims = CredentialClaims.ageVerification({
        dateOfBirth: '1990-01-01',
        isOver18: true,
      });

      expect(claims).toEqual({
        dateOfBirth: '1990-01-01',
        isOver18: true,
      });
    });

    it('should include optional isOver21', () => {
      const claims = CredentialClaims.ageVerification({
        dateOfBirth: '1990-01-01',
        isOver18: true,
        isOver21: true,
      });

      expect(claims.isOver21).toBe(true);
    });

    it('should include isOver21 when false', () => {
      const claims = CredentialClaims.ageVerification({
        dateOfBirth: '2005-01-01',
        isOver18: true,
        isOver21: false,
      });

      expect(claims.isOver21).toBe(false);
    });
  });
});
