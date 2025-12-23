import { useState, useEffect } from 'react';
import { useWallet } from '../hooks/useWallet';
import { useContracts } from '../hooks/useContracts';
import { useCredentialStorage, StoredCredential } from '../hooks/useCredentialStorage';
import { SelectiveDisclosure } from '@/components/disclosure/SelectiveDisclosure';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDate, copyToClipboard, isCredentialExpired, formatAddress } from '@/lib/utils';
import {
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Trash2,
  Wallet,
  Loader2,
  AlertTriangle,
  Download,
  Upload,
  FileText,
  Shield,
  User,
  Building2,
  Link,
  RefreshCw,
} from 'lucide-react';

const SUPPORTED_NETWORKS = [137, 80002, 31337]; // Polygon Mainnet, Amoy, Anvil

export default function WalletPage() {
  const { isConnected, connect, address, did, chainId, switchNetwork, isConnecting, error: walletError } = useWallet();
  const { isIssuer, getIdentityOwner, contracts, hasContractAddresses } = useContracts();
  const { credentials, isLoading, removeCredential, exportCredentials, importCredentials } = useCredentialStorage();

  const [identityOwner, setIdentityOwner] = useState<string | null>(null);
  const [userIsIssuer, setUserIsIssuer] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const isOnSupportedNetwork = chainId ? SUPPORTED_NETWORKS.includes(chainId) : false;
  const hasContracts = contracts !== null;
  const canQueryOnChain = isOnSupportedNetwork && hasContracts && hasContractAddresses;

  useEffect(() => {
    async function checkStatus() {
      if (!isConnected || !address) return;

      // If contracts aren't configured or not on supported network, use default values silently
      if (!canQueryOnChain) {
        // In ERC-1056, identity owner defaults to the address itself
        setIdentityOwner(address);
        setUserIsIssuer(false);
        setStatusError(null);
        return;
      }

      setIsCheckingStatus(true);
      setStatusError(null);

      try {
        const owner = await getIdentityOwner(address);
        setIdentityOwner(owner);

        const issuerStatus = await isIssuer(address);
        setUserIsIssuer(issuerStatus);
      } catch (error) {
        console.error('Failed to check status:', error);
        // Fall back to default values
        setIdentityOwner(address);
        setUserIsIssuer(false);
        setStatusError('Failed to fetch on-chain status. Using default values.');
      } finally {
        setIsCheckingStatus(false);
      }
    }

    checkStatus();
  }, [isConnected, address, canQueryOnChain, getIdentityOwner, isIssuer]);

  const handleExport = () => {
    const json = exportCredentials();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `credentials-${address?.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    try {
      const count = importCredentials(importJson);
      alert(`Imported ${count} credentials`);
      setShowImport(false);
      setImportJson('');
    } catch {
      alert('Failed to import: Invalid format');
    }
  };

  const getNetworkName = (id: number | null) => {
    if (!id) return 'Unknown';
    switch (id) {
      case 1: return 'Ethereum Mainnet';
      case 137: return 'Polygon Mainnet';
      case 80002: return 'Polygon Amoy';
      case 31337: return 'Local (Anvil)';
      default: return `Chain ${id}`;
    }
  };

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto text-center py-16">
        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
          <Wallet className="w-10 h-10 text-primary" />
        </div>
        <h2 className="text-xl font-semibold mb-2">Connect Your Wallet</h2>
        <p className="text-muted-foreground mb-6">
          Connect your wallet to view and manage your credentials
        </p>
        {walletError && (
          <Alert variant="destructive" className="mb-4 text-left">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{walletError}</AlertDescription>
          </Alert>
        )}
        <Button onClick={connect} disabled={isConnecting} size="lg">
          {isConnecting ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Connecting...
            </>
          ) : (
            <>
              <Wallet className="mr-2 h-5 w-5" />
              Connect Wallet
            </>
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Contracts Not Configured Notice */}
      {!hasContractAddresses && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Development Mode</AlertTitle>
          <AlertDescription>
            Smart contracts are not configured. The app is running in demo mode with default values.
            To enable full on-chain functionality, deploy contracts and configure environment variables.
          </AlertDescription>
        </Alert>
      )}

      {/* Network Warning - only show if contracts are configured */}
      {hasContractAddresses && !isOnSupportedNetwork && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Wrong Network</AlertTitle>
          <AlertDescription className="flex items-center justify-between">
            <span>
              You're on {getNetworkName(chainId)}. Switch to Polygon for full functionality.
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => switchNetwork(80002)}>
                Switch to Amoy
              </Button>
              <Button variant="outline" size="sm" onClick={() => switchNetwork(137)}>
                Switch to Polygon
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Status Error */}
      {statusError && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{statusError}</AlertDescription>
        </Alert>
      )}

      {/* Identity Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Shield className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle>Your Identity</CardTitle>
                <CardDescription>Decentralized Identifier (DID)</CardDescription>
              </div>
            </div>
            <Badge variant="success" className="gap-1">
              <div className="w-2 h-2 bg-green-500 rounded-full" />
              Connected
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* DID */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">DID</Label>
            <div className="font-mono text-sm bg-muted p-3 rounded-lg break-all">{did}</div>
          </div>

          {/* Address & Network */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Address</Label>
              <div className="font-mono text-sm bg-muted p-3 rounded-lg">
                {formatAddress(address || '')}
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Network</Label>
              <div className="flex items-center gap-2">
                <div className={`flex-1 font-mono text-sm p-3 rounded-lg ${isOnSupportedNetwork ? 'bg-muted' : 'bg-destructive/10 text-destructive'}`}>
                  {getNetworkName(chainId)}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => switchNetwork(chainId === 137 ? 80002 : 137)}
                >
                  <RefreshCw className="h-4 w-4 mr-1" />
                  Switch
                </Button>
              </div>
            </div>
          </div>

          <Separator />

          {/* Identity Status */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <User className="h-3 w-3" />
                Identity Owner
              </Label>
              <div className="font-mono text-sm bg-muted p-3 rounded-lg">
                {isCheckingStatus ? (
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking...
                  </span>
                ) : identityOwner === address ? (
                  <span className="text-green-600 dark:text-green-400">You (Self-owned)</span>
                ) : (
                  formatAddress(identityOwner || '')
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                <Building2 className="h-3 w-3" />
                Issuer Status
              </Label>
              <div className={`text-sm p-3 rounded-lg ${userIsIssuer ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-muted text-muted-foreground'}`}>
                {isCheckingStatus ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking...
                  </span>
                ) : userIsIssuer ? (
                  'Registered Issuer'
                ) : (
                  'Not an Issuer'
                )}
              </div>
            </div>
          </div>

          {(!isOnSupportedNetwork || !hasContractAddresses) && (
            <p className="text-xs text-muted-foreground">
              <Link className="h-3 w-3 inline mr-1" />
              {!hasContractAddresses
                ? 'Smart contracts not configured. Deploy contracts and set environment variables for full functionality.'
                : 'On-chain status not available. Switch to Polygon network to view.'}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Credentials */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle>Your Credentials</CardTitle>
                <CardDescription>{credentials.length} credentials stored locally</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleExport} disabled={credentials.length === 0}>
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowImport(!showImport)}>
                <Upload className="h-4 w-4 mr-2" />
                Import
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Import Section */}
          {showImport && (
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-4 space-y-3">
                <Label>Import Credentials (JSON)</Label>
                <Textarea
                  value={importJson}
                  onChange={(e) => setImportJson(e.target.value)}
                  placeholder="Paste JSON here..."
                  className="font-mono text-sm"
                  rows={4}
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleImport}>
                    Import
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => { setShowImport(false); setImportJson(''); }}>
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Credentials List */}
          {isLoading ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
              <p className="text-muted-foreground mt-2">Loading credentials...</p>
            </div>
          ) : credentials.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-medium mb-1">No Credentials Yet</h3>
              <p className="text-muted-foreground">
                You haven't received any credentials yet. Request credentials from trusted issuers.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {credentials.map((credential) => (
                <CredentialCard
                  key={credential.id}
                  credential={credential}
                  onRemove={() => removeCredential(credential.id)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CredentialCard({ credential, onRemove }: { credential: StoredCredential; onRemove: () => void }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showPresentation, setShowPresentation] = useState(false);
  const [copied, setCopied] = useState(false);

  const isExpired = isCredentialExpired(credential.expirationDate);

  const createPresentation = () => {
    const presentation = {
      '@context': ['https://www.w3.org/2018/credentials/v1'],
      type: ['VerifiablePresentation'],
      holder: credential.holder,
      verifiableCredential: [credential.rawCredential],
    };
    return JSON.stringify(presentation, null, 2);
  };

  const handleCopy = async () => {
    const success = await copyToClipboard(createPresentation());
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Card className={isExpired ? 'border-destructive/50 bg-destructive/5' : ''}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
              <CredentialTypeIcon type={credential.type} />
            </div>
            <div>
              <CardTitle className="text-lg">
                {credential.type.replace(/([A-Z])/g, ' $1').trim()}
              </CardTitle>
              <CardDescription>
                Issued by {credential.issuer.name}
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isExpired ? (
              <Badge variant="destructive">Expired</Badge>
            ) : (
              <Badge variant="success">Valid</Badge>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </CardHeader>

      {isExpanded && (
        <CardContent className="pt-0">
          <Separator className="mb-4" />

          <div className="grid md:grid-cols-2 gap-4 text-sm mb-4">
            <div>
              <span className="text-muted-foreground">Issued:</span>
              <span className="ml-2">{formatDate(credential.issuanceDate)}</span>
            </div>
            {credential.expirationDate && (
              <div>
                <span className="text-muted-foreground">Expires:</span>
                <span className={`ml-2 ${isExpired ? 'text-destructive font-medium' : ''}`}>
                  {formatDate(credential.expirationDate)}
                </span>
              </div>
            )}
            <div>
              <span className="text-muted-foreground">Hash:</span>
              <span className="ml-2 font-mono text-xs">{credential.hash.slice(0, 16)}...</span>
            </div>
            <div>
              <span className="text-muted-foreground">Issuer DID:</span>
              <span className="ml-2 font-mono text-xs">{credential.issuer.did.slice(0, 20)}...</span>
            </div>
          </div>

          <div className="mb-4">
            <h4 className="text-sm font-medium mb-2">Claims</h4>
            <pre className="bg-muted p-3 rounded-lg text-xs overflow-auto max-h-32">
              {JSON.stringify(credential.claims, null, 2)}
            </pre>
          </div>

          {showPresentation && (
            <div className="mb-4">
              <h4 className="text-sm font-medium mb-2">Full Verifiable Presentation</h4>
              <pre className="bg-primary/5 p-3 rounded-lg text-xs overflow-auto max-h-48 border border-primary/20">
                {createPresentation()}
              </pre>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopy}
                className="mt-2 gap-2"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy to Clipboard
                  </>
                )}
              </Button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <SelectiveDisclosure credential={credential} />

            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPresentation(!showPresentation)}
            >
              {showPresentation ? 'Hide Full Presentation' : 'Show Full Presentation'}
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="text-destructive hover:bg-destructive/10">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Remove
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove Credential</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to remove this credential from your wallet?
                    This will only remove it locally - the credential still exists on-chain.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={onRemove}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Remove
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function CredentialTypeIcon({ type }: { type: string }) {
  if (type.includes('Degree') || type.includes('Education') || type.includes('University')) {
    return (
      <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path d="M12 14l9-5-9-5-9 5 9 5z" />
        <path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
      </svg>
    );
  }

  if (type.includes('Employment')) {
    return (
      <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
        />
      </svg>
    );
  }

  return (
    <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z"
      />
    </svg>
  );
}
