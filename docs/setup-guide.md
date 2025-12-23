# Step-by-Step Setup Guide

Complete guide to set up and run the Digital Identity Management System.

## Prerequisites

Before starting, ensure you have:

- [ ] Node.js >= 22.0.0 installed
- [ ] npm or yarn package manager
- [ ] Git installed
- [ ] MetaMask browser extension
- [ ] Some MATIC for gas fees (get testnet MATIC from [Polygon Faucet](https://faucet.polygon.technology/))

---

## Step 1: Install Foundry

Foundry is the development framework for smart contracts.

```bash
# Install Foundry
curl -L https://foundry.paradigm.xyz | bash

# Reload your shell or run
source ~/.bashrc  # or ~/.zshrc for zsh

# Install Foundry tools
foundryup
```

Verify installation:
```bash
forge --version
cast --version
anvil --version
```

---

## Step 2: Build Smart Contracts

```bash
# Navigate to contracts directory
cd contracts

# Install dependencies (OpenZeppelin)
forge install

# Build contracts
forge build

# Run tests to verify everything works
forge test -vvv
```

Expected output: All 67 tests should pass.

---

## Step 3: Deploy to Local Network (Development)

### Terminal 1 - Start Local Blockchain

```bash
cd contracts
anvil
```

Keep this terminal running. Anvil provides 10 test accounts with 10000 ETH each.

### Terminal 2 - Deploy Contracts

```bash
cd contracts

# Deploy to local anvil
forge script script/Deploy.s.sol:DeployLocal --rpc-url http://localhost:8545 --broadcast
```

Save the deployed contract addresses from the output:
- DIDRegistry: `0x...`
- IssuerRegistry: `0x...`
- CredentialRegistry: `0x...`

---

## Step 4: Setup Credential Service

```bash
# Navigate to credential service
cd packages/credential-service

# Install dependencies
npm install

# Build TypeScript
npm run build
```

### Configure Environment

Create `.env` file:
```bash
cp .env.example .env  # if exists, otherwise create manually
```

Edit `.env`:
```env
POLYGON_RPC_URL=http://localhost:8545
DID_REGISTRY_ADDRESS=0x... # from Step 3
ISSUER_REGISTRY_ADDRESS=0x... # from Step 3
CREDENTIAL_REGISTRY_ADDRESS=0x... # from Step 3
```

---

## Step 5: Setup Frontend

```bash
# Navigate to frontend
cd packages/frontend

# Install dependencies
npm install
```

### Configure Environment

Create `.env.local` file:
```env
VITE_POLYGON_RPC_URL=http://localhost:8545
VITE_DID_REGISTRY_ADDRESS=0x... # from Step 3
VITE_ISSUER_REGISTRY_ADDRESS=0x... # from Step 3
VITE_CREDENTIAL_REGISTRY_ADDRESS=0x... # from Step 3
```

### Start Development Server

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

---

## Step 6: Connect MetaMask to Local Network

1. Open MetaMask
2. Click network dropdown → "Add Network"
3. Add custom network:
   - Network Name: `Anvil Local`
   - RPC URL: `http://localhost:8545`
   - Chain ID: `31337`
   - Currency Symbol: `ETH`
4. Import test account:
   - Click account icon → "Import Account"
   - Paste private key from Anvil output (first account)

---

## Step 7: Test the Application

### 7.1 Create Identity

1. Open frontend (http://localhost:5173)
2. Click "Connect Wallet"
3. Your DID is automatically created from your address
4. View your DID in the Wallet page

### 7.2 Issue a Credential (Issuer Flow)

First, register yourself as a trusted issuer using cast:

```bash
cd contracts

# Get the deployer address (first Anvil account)
DEPLOYER=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266

# Register as issuer (using Anvil's first private key)
cast send $ISSUER_REGISTRY_ADDRESS \
  "addIssuer(address,string,string,string[])" \
  $DEPLOYER \
  "Test University" \
  "did:ethr:polygon:$DEPLOYER" \
  "[UniversityDegree]" \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --rpc-url http://localhost:8545
```

Then in the frontend:
1. Navigate to "Issuer" page
2. Select credential type (e.g., University Degree)
3. Enter holder's DID
4. Fill in credential claims
5. Click "Issue Credential"

### 7.3 Verify a Credential (Verifier Flow)

1. Navigate to "Verifier" page
2. Paste the Verifiable Presentation JSON
3. Click "Verify Presentation"
4. View verification results

---

## Deploy to Polygon Amoy Testnet

When ready to deploy to testnet:

### Step 1: Get Testnet MATIC

1. Go to [Polygon Faucet](https://faucet.polygon.technology/)
2. Select "Amoy" network
3. Enter your wallet address
4. Request test MATIC

### Step 2: Configure Environment

Create `contracts/.env`:
```env
PRIVATE_KEY=your_private_key_without_0x_prefix
POLYGON_AMOY_RPC_URL=https://rpc-amoy.polygon.technology
POLYGONSCAN_API_KEY=your_polygonscan_api_key  # optional, for verification
```

### Step 3: Deploy

```bash
cd contracts

# Load environment variables
source .env

# Deploy to Amoy testnet
forge script script/Deploy.s.sol \
  --rpc-url $POLYGON_AMOY_RPC_URL \
  --broadcast \
  --verify  # optional
```

### Step 4: Update Frontend & Service

Update the contract addresses in:
- `packages/frontend/.env.local`
- `packages/credential-service/.env`

Change RPC URL to:
```
VITE_POLYGON_RPC_URL=https://rpc-amoy.polygon.technology
```

---

## Deploy to Polygon Mainnet

For production deployment:

### Step 1: Ensure Sufficient MATIC

You'll need real MATIC for gas fees. Estimate ~0.1-0.5 MATIC for deployment.

### Step 2: Configure Environment

```env
PRIVATE_KEY=your_production_private_key
POLYGON_RPC_URL=https://polygon-rpc.com
POLYGONSCAN_API_KEY=your_api_key
```

### Step 3: Deploy with Extra Caution

```bash
# Dry run first
forge script script/Deploy.s.sol --rpc-url $POLYGON_RPC_URL

# If everything looks good, broadcast
forge script script/Deploy.s.sol \
  --rpc-url $POLYGON_RPC_URL \
  --broadcast \
  --verify
```

---

## Troubleshooting

### "Stack too deep" Error

This is already fixed with `via_ir = true` in `foundry.toml`.

### Tests Failing

Ensure you've run `forge install` to get dependencies.

### MetaMask Not Connecting

1. Ensure you're on the correct network
2. Try disconnecting and reconnecting
3. Clear MetaMask activity data

### Transaction Failing

1. Check you have enough gas (MATIC)
2. Verify contract addresses are correct
3. Check if you have the right permissions (issuer role, etc.)

### BBS+ Signature Errors

The BBS+ implementation uses mock signatures in development. For production:
1. Install actual BBS+ libraries
2. Generate real key pairs
3. Update signing/verification logic

---

## Next Steps After Setup

1. **Add Real BBS+ Signatures**: Replace mock implementation with `@mattrglobal/bbs-signatures`
2. **Add Credential Storage**: Implement IPFS or local storage for credentials
3. **Add More Credential Types**: Extend the system with additional credential types
4. **Implement Revocation UI**: Add UI for issuers to revoke credentials
5. **Add Tests**: Write frontend tests and E2E tests with Cypress
6. **Security Audit**: Conduct security review before mainnet deployment

---

## Commands Reference

### Smart Contracts
```bash
forge build          # Compile contracts
forge test           # Run tests
forge test -vvv      # Run tests with verbose output
forge fmt            # Format Solidity code
anvil                # Start local blockchain
```

### Credential Service
```bash
npm run build        # Build TypeScript
npm run dev          # Watch mode
npm test             # Run tests
```

### Frontend
```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run preview      # Preview production build
npm run typecheck    # Type checking
```
