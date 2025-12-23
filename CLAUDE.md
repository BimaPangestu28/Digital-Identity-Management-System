# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Self-Sovereign Identity (SSI) system on Polygon blockchain using ERC-1056 DID standard with BBS+ signatures for zero-knowledge selective disclosure.

## Technology Stack

- **Blockchain:** Polygon (EVM compatible, low gas fees)
- **Smart Contracts:** Solidity 0.8.24 with Foundry
- **Identity Standard:** ERC-1056 (ethr-did-registry)
- **Credential Standard:** W3C Verifiable Credentials with BBS+ signatures
- **Off-chain Service:** TypeScript with @mattrglobal/bbs-signatures
- **Frontend:** React 18 + Vite + ethers.js + TailwindCSS

## Project Structure

```
.
├── contracts/                    # Solidity smart contracts (Foundry)
│   ├── src/
│   │   ├── DIDRegistry.sol       # ERC-1056 based identity registry
│   │   ├── CredentialRegistry.sol # Credential hash & revocation
│   │   ├── IssuerRegistry.sol    # Trusted issuer management
│   │   └── interfaces/           # Contract interfaces
│   ├── test/                     # Foundry tests
│   └── script/                   # Deployment scripts
├── packages/
│   ├── credential-service/       # Off-chain BBS+ credential service
│   │   └── src/
│   │       ├── bbs/              # BBS+ signing, verification, selective disclosure
│   │       ├── did/              # DID resolution and document management
│   │       └── credential/       # Issuer, holder, verifier modules
│   └── frontend/                 # React application
│       └── src/
│           ├── components/       # UI components
│           ├── hooks/            # React hooks (useWallet, etc.)
│           └── pages/            # Page components
└── docs/                         # Documentation
```

## Commands

### Smart Contracts (Foundry)

```bash
# Navigate to contracts directory
cd contracts

# Build contracts
forge build

# Run tests
forge test

# Run tests with verbosity
forge test -vvv

# Run specific test
forge test --match-test test_ChangeOwner

# Deploy to local anvil
anvil  # In one terminal
forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast

# Deploy to Polygon Amoy testnet
forge script script/Deploy.s.sol --rpc-url $POLYGON_AMOY_RPC_URL --broadcast --verify
```

### Credential Service

```bash
cd packages/credential-service

# Install dependencies
npm install

# Build
npm run build

# Run tests
npm test
```

### Frontend

```bash
cd packages/frontend

# Install dependencies
npm install

# Development server
npm run dev

# Build for production
npm run build

# Type checking
npm run typecheck
```

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React)                         │
│  - Wallet connection (MetaMask)                                 │
│  - Credential management UI                                     │
│  - Selective disclosure interface                               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     OFF-CHAIN SERVICES                          │
│  - BBS+ signature creation/verification                         │
│  - Selective disclosure proof generation                        │
│  - DID document resolution                                      │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    ON-CHAIN (Polygon)                           │
│  - DIDRegistry: DID ownership and delegation                    │
│  - IssuerRegistry: Trusted issuer management                    │
│  - CredentialRegistry: Credential anchoring and revocation      │
└─────────────────────────────────────────────────────────────────┘
```

**Important:** BBS+ signatures are computed off-chain (expensive pairing operations). On-chain only stores:
- DID ownership/delegation
- Credential hashes (for anchoring)
- Revocation status
- Trusted issuer list

## Smart Contract APIs

### DIDRegistry (ERC-1056)
- `identityOwner(address)` - Get DID owner
- `changeOwner(identity, newOwner)` - Transfer DID ownership
- `addDelegate(identity, delegateType, delegate, validity)` - Add delegate
- `revokeDelegate(identity, delegateType, delegate)` - Revoke delegate
- `setAttribute(identity, name, value, validity)` - Set DID attribute

### CredentialRegistry
- `registerCredential(hash, holder, expiresAt)` - Anchor credential on-chain
- `revokeCredential(hash)` - Revoke a credential
- `getCredentialStatus(hash)` - Check credential status
- `isCredentialValid(hash)` - Quick validity check

### IssuerRegistry
- `addIssuer(address, name, did, credentialTypes)` - Register trusted issuer
- `isIssuer(address)` - Check if address is active issuer
- `canIssue(address, credentialType)` - Check issuing permission

## Environment Variables

Create `.env` files with:

```bash
# contracts/.env
PRIVATE_KEY=your_private_key
POLYGON_RPC_URL=https://polygon-rpc.com
POLYGON_AMOY_RPC_URL=https://rpc-amoy.polygon.technology
POLYGONSCAN_API_KEY=your_api_key

# packages/frontend/.env
VITE_POLYGON_RPC_URL=https://polygon-rpc.com
VITE_DID_REGISTRY_ADDRESS=0x...
VITE_ISSUER_REGISTRY_ADDRESS=0x...
VITE_CREDENTIAL_REGISTRY_ADDRESS=0x...
```
