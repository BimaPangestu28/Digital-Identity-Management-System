# Digital Identity Management System - Implementation Plan

## Project Overview
Self-Sovereign Identity (SSI) system on Polygon blockchain using ERC-1056 DID standard with BBS+ signatures for zero-knowledge selective disclosure.

## Technology Choices
- **Blockchain**: Polygon (low gas fees, EVM compatible)
- **Development Framework**: Foundry (forge, cast, anvil)
- **DID Standard**: ERC-1056 (ethr-did-registry)
- **Selective Disclosure**: BBS+ Signatures (off-chain with on-chain anchoring)
- **Frontend**: React.js + Vite + ethers.js
- **Cryptography**: @mattrglobal/jsonld-signatures-bbs (BBS+ for VC)

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React)                         │
│  - Identity Wallet UI                                           │
│  - Credential Management                                        │
│  - Selective Disclosure UI                                      │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     OFF-CHAIN SERVICES                          │
│  - BBS+ Signature Generation/Verification                       │
│  - Selective Disclosure Proof Creation                          │
│  - DID Document Resolution                                      │
│  - Credential Storage (Local/IPFS)                              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    ON-CHAIN (Polygon)                           │
│  - DIDRegistry (ERC-1056 based)                                 │
│  - CredentialRegistry (hashes + revocation)                     │
│  - IssuerRegistry (trusted issuers)                             │
└─────────────────────────────────────────────────────────────────┘
```

**Important**: BBS+ signatures are computed off-chain (expensive pairing operations). On-chain only stores:
- DID ownership/delegation
- Credential hashes (for anchoring)
- Revocation status
- Trusted issuer list

---

## Phase 1: Project Setup & Smart Contracts

### 1.1 Directory Structure
```
contracts/
├── src/
│   ├── DIDRegistry.sol         # ERC-1056 based identity registry
│   ├── CredentialRegistry.sol  # Credential hash & revocation registry
│   ├── IssuerRegistry.sol      # Trusted issuer management
│   └── interfaces/
│       ├── IDIDRegistry.sol
│       ├── ICredentialRegistry.sol
│       └── IIssuerRegistry.sol
├── test/
│   ├── DIDRegistry.t.sol
│   ├── CredentialRegistry.t.sol
│   └── IssuerRegistry.t.sol
├── script/
│   └── Deploy.s.sol
├── foundry.toml
└── remappings.txt
```

### 1.2 Smart Contract Specifications

**DIDRegistry.sol** (ERC-1056 based)
- `createDID(address identity)` - Register new DID
- `changeOwner(address identity, address newOwner)` - Transfer ownership
- `addDelegate(address identity, bytes32 delegateType, address delegate, uint validity)` - Add delegate
- `revokeDelegate(address identity, bytes32 delegateType, address delegate)` - Revoke delegate
- `setAttribute(address identity, bytes32 name, bytes value, uint validity)` - Set attribute
- `revokeAttribute(address identity, bytes32 name, bytes value)` - Revoke attribute
- Events: `DIDCreated`, `DIDOwnerChanged`, `DIDDelegateChanged`, `DIDAttributeChanged`

**CredentialRegistry.sol**
- `registerCredential(bytes32 credentialHash, address holder, uint expiresAt)` - Anchor credential
- `revokeCredential(bytes32 credentialHash)` - Revoke credential (issuer only)
- `isCredentialValid(bytes32 credentialHash)` - Check validity
- `getCredentialStatus(bytes32 credentialHash)` - Get full status
- Events: `CredentialRegistered`, `CredentialRevoked`

**IssuerRegistry.sol**
- `addIssuer(address issuer, string[] credentialTypes)` - Add trusted issuer
- `removeIssuer(address issuer)` - Remove issuer
- `isIssuer(address issuer)` - Check if trusted
- `canIssue(address issuer, string credentialType)` - Check permission
- Events: `IssuerAdded`, `IssuerRemoved`, `IssuerUpdated`

---

## Phase 2: Off-Chain Credential Services

### 2.1 Directory Structure
```
packages/
├── credential-service/
│   ├── src/
│   │   ├── bbs/
│   │   │   ├── signer.ts           # BBS+ signing
│   │   │   ├── verifier.ts         # BBS+ verification
│   │   │   └── selectiveDisclosure.ts  # Derive proofs
│   │   ├── did/
│   │   │   ├── resolver.ts         # DID resolution
│   │   │   └── document.ts         # DID document builder
│   │   ├── credential/
│   │   │   ├── issuer.ts           # Credential issuance
│   │   │   ├── holder.ts           # Credential management
│   │   │   └── verifier.ts         # Credential verification
│   │   └── types/
│   │       └── index.ts            # TypeScript types
│   ├── package.json
│   └── tsconfig.json
```

### 2.2 BBS+ Implementation
- Use `@mattrglobal/jsonld-signatures-bbs` for BBS+ signatures
- Use `@mattrglobal/bbs-signatures` for low-level BBS operations
- Credential format: W3C Verifiable Credentials JSON-LD

### 2.3 Credential Flow
1. **Issuance**: Issuer signs credential with BBS+ → stores hash on-chain
2. **Storage**: Holder stores full credential locally (or IPFS)
3. **Presentation**: Holder creates selective disclosure proof → verifier checks proof + on-chain status
4. **Revocation**: Issuer marks credential revoked on-chain

---

## Phase 3: React Frontend

### 3.1 Directory Structure
```
packages/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── wallet/
│   │   │   │   ├── WalletConnect.tsx
│   │   │   │   └── IdentityCard.tsx
│   │   │   ├── credentials/
│   │   │   │   ├── CredentialList.tsx
│   │   │   │   ├── CredentialDetail.tsx
│   │   │   │   └── IssueCredential.tsx
│   │   │   ├── disclosure/
│   │   │   │   ├── SelectiveDisclosure.tsx
│   │   │   │   └── VerifyCredential.tsx
│   │   │   └── common/
│   │   │       └── ...
│   │   ├── hooks/
│   │   │   ├── useWallet.ts
│   │   │   ├── useDID.ts
│   │   │   └── useCredentials.ts
│   │   ├── services/
│   │   │   ├── ethereum.ts
│   │   │   └── storage.ts
│   │   ├── stores/
│   │   │   └── ...
│   │   ├── pages/
│   │   │   ├── Home.tsx
│   │   │   ├── Wallet.tsx
│   │   │   ├── Issuer.tsx
│   │   │   └── Verifier.tsx
│   │   └── App.tsx
│   ├── package.json
│   └── vite.config.ts
```

### 3.2 Key Features
1. **Wallet**: Create/import DID, manage keys
2. **Holder Dashboard**: View credentials, create presentations
3. **Issuer Portal**: Issue credentials to DIDs
4. **Verifier Portal**: Verify credential presentations

---

## Phase 4: Testing & Deployment

### 4.1 Testing Strategy
- **Smart Contracts**: Foundry tests (unit, integration, fuzz)
- **Credential Service**: Jest/Vitest unit tests
- **Frontend**: React Testing Library + Cypress E2E

### 4.2 Deployment
1. Deploy contracts to Polygon Mumbai (testnet)
2. Deploy contracts to Polygon Mainnet
3. Deploy frontend to Vercel/Netlify

---

## Implementation Order

### Phase 1: Smart Contracts
1. Initialize Foundry project
2. Implement DIDRegistry.sol (ERC-1056)
3. Implement CredentialRegistry.sol
4. Implement IssuerRegistry.sol
5. Write comprehensive tests
6. Deploy to Mumbai testnet

### Phase 2: Credential Service
1. Setup TypeScript project
2. Implement BBS+ signing/verification
3. Implement selective disclosure
4. Implement DID resolution
5. Write unit tests

### Phase 3: Frontend
1. Setup Vite + React project
2. Implement wallet connection
3. Implement DID creation/management
4. Implement credential issuance UI
5. Implement selective disclosure UI
6. Implement verification UI

### Phase 4: Integration & Testing
1. End-to-end testing
2. Security review
3. Deploy to mainnet

---

## Dependencies

### Smart Contracts
- OpenZeppelin Contracts (access control, utilities)
- forge-std (testing)

### Credential Service
```json
{
  "@mattrglobal/jsonld-signatures-bbs": "^1.0.0",
  "@mattrglobal/bbs-signatures": "^1.0.0",
  "ethers": "^6.x",
  "did-resolver": "^4.x",
  "ethr-did-resolver": "^8.x"
}
```

### Frontend
```json
{
  "react": "^18.x",
  "ethers": "^6.x",
  "vite": "^5.x",
  "@tanstack/react-query": "^5.x"
}
```

---

## Research Sources
- [W3C DID Spec](https://www.w3.org/TR/did-1.0/)
- [ERC-1056](https://eips.ethereum.org/EIPS/eip-1056)
- [ethr-did-registry](https://github.com/uport-project/ethr-did-registry)
- [W3C VC Data Model](https://www.w3.org/TR/vc-data-model-2.0/)
- [BBS+ Data Integrity](https://www.w3.org/TR/vc-di-bbs/)
- [MATTR BBS Signatures](https://github.com/mattrglobal/bbs-signatures)
