/**
 * Contract configuration and ABIs for the Digital Identity Management System
 */

export const CONTRACT_ADDRESSES = {
  DIDRegistry: import.meta.env.VITE_DID_REGISTRY_ADDRESS || '',
  IssuerRegistry: import.meta.env.VITE_ISSUER_REGISTRY_ADDRESS || '',
  CredentialRegistry: import.meta.env.VITE_CREDENTIAL_REGISTRY_ADDRESS || '',
};

export const DID_REGISTRY_ABI = [
  {
    type: 'function',
    name: 'identityOwner',
    inputs: [{ name: 'identity', type: 'address' }],
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'changeOwner',
    inputs: [
      { name: 'identity', type: 'address' },
      { name: 'newOwner', type: 'address' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'addDelegate',
    inputs: [
      { name: 'identity', type: 'address' },
      { name: 'delegateType', type: 'bytes32' },
      { name: 'delegate', type: 'address' },
      { name: 'validity', type: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'revokeDelegate',
    inputs: [
      { name: 'identity', type: 'address' },
      { name: 'delegateType', type: 'bytes32' },
      { name: 'delegate', type: 'address' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'validDelegate',
    inputs: [
      { name: 'identity', type: 'address' },
      { name: 'delegateType', type: 'bytes32' },
      { name: 'delegate', type: 'address' },
    ],
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'setAttribute',
    inputs: [
      { name: 'identity', type: 'address' },
      { name: 'name', type: 'bytes32' },
      { name: 'value', type: 'bytes' },
      { name: 'validity', type: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'revokeAttribute',
    inputs: [
      { name: 'identity', type: 'address' },
      { name: 'name', type: 'bytes32' },
      { name: 'value', type: 'bytes' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'changed',
    inputs: [{ name: '', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'nonce',
    inputs: [{ name: '', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'event',
    name: 'DIDOwnerChanged',
    inputs: [
      { name: 'identity', type: 'address', indexed: true },
      { name: 'owner', type: 'address', indexed: false },
      { name: 'previousChange', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'DIDDelegateChanged',
    inputs: [
      { name: 'identity', type: 'address', indexed: true },
      { name: 'delegateType', type: 'bytes32', indexed: false },
      { name: 'delegate', type: 'address', indexed: false },
      { name: 'validTo', type: 'uint256', indexed: false },
      { name: 'previousChange', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'DIDAttributeChanged',
    inputs: [
      { name: 'identity', type: 'address', indexed: true },
      { name: 'name', type: 'bytes32', indexed: false },
      { name: 'value', type: 'bytes', indexed: false },
      { name: 'validTo', type: 'uint256', indexed: false },
      { name: 'previousChange', type: 'uint256', indexed: false },
    ],
  },
] as const;

export const ISSUER_REGISTRY_ABI = [
  {
    type: 'function',
    name: 'isIssuer',
    inputs: [{ name: 'issuer', type: 'address' }],
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'canIssue',
    inputs: [
      { name: 'issuer', type: 'address' },
      { name: 'credentialType', type: 'string' },
    ],
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getIssuerRecord',
    inputs: [{ name: 'issuer', type: 'address' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'status', type: 'uint8' },
          { name: 'name', type: 'string' },
          { name: 'did', type: 'string' },
          { name: 'registeredAt', type: 'uint256' },
          { name: 'updatedAt', type: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getCredentialTypes',
    inputs: [{ name: 'issuer', type: 'address' }],
    outputs: [{ name: '', type: 'string[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getIssuerStatus',
    inputs: [{ name: 'issuer', type: 'address' }],
    outputs: [{ name: '', type: 'uint8' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getAllIssuers',
    inputs: [],
    outputs: [{ name: '', type: 'address[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getActiveIssuers',
    inputs: [],
    outputs: [{ name: '', type: 'address[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getIssuerCount',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'addIssuer',
    inputs: [
      { name: 'issuer', type: 'address' },
      { name: 'name', type: 'string' },
      { name: 'did', type: 'string' },
      { name: 'credentialTypes', type: 'string[]' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'removeIssuer',
    inputs: [{ name: 'issuer', type: 'address' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'suspendIssuer',
    inputs: [{ name: 'issuer', type: 'address' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'reactivateIssuer',
    inputs: [{ name: 'issuer', type: 'address' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'event',
    name: 'IssuerAdded',
    inputs: [
      { name: 'issuer', type: 'address', indexed: true },
      { name: 'name', type: 'string', indexed: false },
      { name: 'did', type: 'string', indexed: false },
      { name: 'credentialTypes', type: 'string[]', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'IssuerRemoved',
    inputs: [{ name: 'issuer', type: 'address', indexed: true }],
  },
  {
    type: 'event',
    name: 'IssuerSuspended',
    inputs: [{ name: 'issuer', type: 'address', indexed: true }],
  },
  {
    type: 'event',
    name: 'IssuerReactivated',
    inputs: [{ name: 'issuer', type: 'address', indexed: true }],
  },
] as const;

export const CREDENTIAL_REGISTRY_ABI = [
  {
    type: 'function',
    name: 'registerCredential',
    inputs: [
      { name: 'credentialHash', type: 'bytes32' },
      { name: 'holder', type: 'address' },
      { name: 'expiresAt', type: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'revokeCredential',
    inputs: [{ name: 'credentialHash', type: 'bytes32' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    name: 'isCredentialValid',
    inputs: [{ name: 'credentialHash', type: 'bytes32' }],
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getCredentialStatus',
    inputs: [{ name: 'credentialHash', type: 'bytes32' }],
    outputs: [{ name: '', type: 'uint8' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getCredentialRecord',
    inputs: [{ name: 'credentialHash', type: 'bytes32' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'issuer', type: 'address' },
          { name: 'holder', type: 'address' },
          { name: 'issuedAt', type: 'uint256' },
          { name: 'expiresAt', type: 'uint256' },
          { name: 'revoked', type: 'bool' },
          { name: 'revokedAt', type: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getIssuer',
    inputs: [{ name: 'credentialHash', type: 'bytes32' }],
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getHolder',
    inputs: [{ name: 'credentialHash', type: 'bytes32' }],
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'verifyCredential',
    inputs: [
      { name: 'credentialHash', type: 'bytes32' },
      { name: 'expectedIssuer', type: 'address' },
      { name: 'expectedHolder', type: 'address' },
    ],
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getIssuerCredentials',
    inputs: [{ name: 'issuer', type: 'address' }],
    outputs: [{ name: '', type: 'bytes32[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'getHolderCredentials',
    inputs: [{ name: 'holder', type: 'address' }],
    outputs: [{ name: '', type: 'bytes32[]' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    name: 'totalCredentials',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'event',
    name: 'CredentialRegistered',
    inputs: [
      { name: 'credentialHash', type: 'bytes32', indexed: true },
      { name: 'issuer', type: 'address', indexed: true },
      { name: 'holder', type: 'address', indexed: true },
      { name: 'issuedAt', type: 'uint256', indexed: false },
      { name: 'expiresAt', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'CredentialRevoked',
    inputs: [
      { name: 'credentialHash', type: 'bytes32', indexed: true },
      { name: 'issuer', type: 'address', indexed: true },
      { name: 'revokedAt', type: 'uint256', indexed: false },
    ],
  },
] as const;

export const CREDENTIAL_STATUS = {
  NotFound: 0,
  Active: 1,
  Revoked: 2,
  Expired: 3,
} as const;

export const ISSUER_STATUS = {
  NotRegistered: 0,
  Active: 1,
  Suspended: 2,
  Revoked: 3,
} as const;
