import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ethers } from 'ethers';

interface WalletState {
  address: string | null;
  chainId: number | null;
  isConnected: boolean;
  isConnecting: boolean;
  did: string | null;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchNetwork: (chainId: number) => Promise<void>;
}

// Polygon network configurations
const POLYGON_MAINNET = {
  chainId: '0x89', // 137
  chainName: 'Polygon Mainnet',
  nativeCurrency: { name: 'MATIC', symbol: 'MATIC', decimals: 18 },
  rpcUrls: ['https://polygon-rpc.com'],
  blockExplorerUrls: ['https://polygonscan.com'],
};

const POLYGON_AMOY = {
  chainId: '0x13882', // 80002
  chainName: 'Polygon Amoy Testnet',
  nativeCurrency: { name: 'MATIC', symbol: 'MATIC', decimals: 18 },
  rpcUrls: ['https://rpc-amoy.polygon.technology'],
  blockExplorerUrls: ['https://amoy.polygonscan.com'],
};

export const useWallet = create<WalletState>()(
  persist(
    (set, get) => ({
      address: null,
      chainId: null,
      isConnected: false,
      isConnecting: false,
      did: null,
      error: null,

      connect: async () => {
        if (typeof window.ethereum === 'undefined') {
          set({ error: 'Please install MetaMask or another Web3 wallet' });
          return;
        }

        set({ isConnecting: true, error: null });

        try {
          const provider = new ethers.BrowserProvider(window.ethereum);
          const accounts = await provider.send('eth_requestAccounts', []);
          const address = accounts[0];
          const network = await provider.getNetwork();
          const chainId = Number(network.chainId);

          // Create DID from address
          const did = `did:ethr:polygon:${address}`;

          set({
            address,
            chainId,
            isConnected: true,
            isConnecting: false,
            did,
          });

          // Listen for account changes
          window.ethereum.on('accountsChanged', (args: unknown) => {
            const accounts = args as string[];
            if (accounts.length === 0) {
              get().disconnect();
            } else {
              const newAddress = accounts[0];
              set({
                address: newAddress,
                did: `did:ethr:polygon:${newAddress}`,
              });
            }
          });

          // Listen for chain changes
          window.ethereum.on('chainChanged', (args: unknown) => {
            const chainIdHex = args as string;
            set({ chainId: parseInt(chainIdHex, 16) });
          });
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to connect',
            isConnecting: false,
          });
        }
      },

      disconnect: () => {
        set({
          address: null,
          chainId: null,
          isConnected: false,
          did: null,
          error: null,
        });
      },

      switchNetwork: async (targetChainId: number) => {
        if (typeof window.ethereum === 'undefined') {
          set({ error: 'Wallet not connected' });
          return;
        }

        const chainConfig = targetChainId === 137 ? POLYGON_MAINNET : POLYGON_AMOY;

        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: chainConfig.chainId }],
          });
        } catch (switchError: unknown) {
          // Chain not added, try to add it
          if ((switchError as { code?: number }).code === 4902) {
            try {
              await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [chainConfig],
              });
            } catch (addError) {
              set({
                error: addError instanceof Error ? addError.message : 'Failed to add network',
              });
            }
          } else {
            set({
              error:
                switchError instanceof Error ? switchError.message : 'Failed to switch network',
            });
          }
        }
      },
    }),
    {
      name: 'wallet-storage',
      partialize: (state) => ({
        address: state.address,
        chainId: state.chainId,
        isConnected: state.isConnected,
        did: state.did,
      }),
      onRehydrateStorage: () => (state) => {
        // Re-attach event listeners if wallet was previously connected
        if (state?.isConnected && state?.address && typeof window.ethereum !== 'undefined') {
          // Re-attach account change listener
          window.ethereum.on('accountsChanged', (args: unknown) => {
            const accounts = args as string[];
            if (accounts.length === 0) {
              state.disconnect();
            } else {
              const newAddress = accounts[0];
              useWallet.setState({
                address: newAddress,
                did: `did:ethr:polygon:${newAddress}`,
              });
            }
          });

          // Re-attach chain change listener
          window.ethereum.on('chainChanged', (args: unknown) => {
            const chainIdHex = args as string;
            useWallet.setState({ chainId: parseInt(chainIdHex, 16) });
          });
        }
      },
    }
  )
);

// Type declarations for window.ethereum
declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      on: (event: string, callback: (...args: unknown[]) => void) => void;
      removeListener: (event: string, callback: (...args: unknown[]) => void) => void;
    };
  }
}
