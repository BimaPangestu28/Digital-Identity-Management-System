/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_POLYGON_RPC_URL: string;
  readonly VITE_DID_REGISTRY_ADDRESS: string;
  readonly VITE_ISSUER_REGISTRY_ADDRESS: string;
  readonly VITE_CREDENTIAL_REGISTRY_ADDRESS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
