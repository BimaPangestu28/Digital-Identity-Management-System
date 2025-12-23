import { useState, useEffect } from 'react';
import { useWallet } from '../hooks/useWallet';
import { useContracts } from '../hooks/useContracts';
import { CredentialRevocation } from '@/components/credentials/CredentialRevocation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  CheckCircle,
  Shield,
  AlertTriangle,
  Wallet,
  Loader2,
  Building2,
} from 'lucide-react';

type CredentialType = 'UniversityDegree' | 'EmploymentCredential' | 'GovernmentID';

interface IssuedCredential {
  hash: string;
  holder: string;
  type: string;
  issuedAt: Date;
  txHash: string;
}

export default function Issuer() {
  const { isConnected, address, did, connect, isConnecting } = useWallet();
  const { isIssuer, canIssue, getIssuerRecord, registerCredential, hashCredential, getIssuerCredentials, hasContractAddresses } = useContracts();

  const [credentialType, setCredentialType] = useState<CredentialType>('UniversityDegree');
  const [holderDid, setHolderDid] = useState('');
  const [claims, setClaims] = useState<Record<string, string>>({});
  const [expirationDays, setExpirationDays] = useState(365);
  const [isIssuing, setIsIssuing] = useState(false);
  const [userIsIssuer, setUserIsIssuer] = useState(false);
  const [issuerName, setIssuerName] = useState('');
  const [issuedCredentials, setIssuedCredentials] = useState<IssuedCredential[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const credentialFields: Record<CredentialType, { name: string; label: string; type: string }[]> = {
    UniversityDegree: [
      { name: 'degreeName', label: 'Degree Name', type: 'text' },
      { name: 'degreeType', label: 'Degree Type', type: 'select' },
      { name: 'fieldOfStudy', label: 'Field of Study', type: 'text' },
      { name: 'university', label: 'University Name', type: 'text' },
      { name: 'graduationDate', label: 'Graduation Date', type: 'date' },
    ],
    EmploymentCredential: [
      { name: 'employer', label: 'Employer Name', type: 'text' },
      { name: 'jobTitle', label: 'Job Title', type: 'text' },
      { name: 'department', label: 'Department', type: 'text' },
      { name: 'startDate', label: 'Start Date', type: 'date' },
      { name: 'endDate', label: 'End Date (optional)', type: 'date' },
    ],
    GovernmentID: [
      { name: 'idType', label: 'ID Type', type: 'text' },
      { name: 'idNumber', label: 'ID Number', type: 'text' },
      { name: 'fullName', label: 'Full Name', type: 'text' },
      { name: 'dateOfBirth', label: 'Date of Birth', type: 'date' },
      { name: 'nationality', label: 'Nationality', type: 'text' },
    ],
  };

  // Check if user is an issuer
  useEffect(() => {
    async function checkIssuerStatus() {
      if (!isConnected || !address) return;

      try {
        const status = await isIssuer(address);
        setUserIsIssuer(status);

        if (status) {
          const record = await getIssuerRecord(address);
          setIssuerName(record.name);

          // Get issued credentials
          const credHashes = await getIssuerCredentials(address);
          const issued: IssuedCredential[] = credHashes.map((hash: string) => ({
            hash,
            holder: 'Unknown',
            type: 'Unknown',
            issuedAt: new Date(),
            txHash: '',
          }));
          setIssuedCredentials(issued);
        }
      } catch (err) {
        console.error('Failed to check issuer status:', err);
      }
    }

    checkIssuerStatus();
  }, [isConnected, address, isIssuer, getIssuerRecord, getIssuerCredentials]);

  // Check if issuer can issue selected credential type
  useEffect(() => {
    async function checkCanIssue() {
      if (!userIsIssuer || !address) return;

      try {
        const canIssueType = await canIssue(address, credentialType);
        if (!canIssueType) {
          setError(`You are not authorized to issue ${credentialType} credentials`);
        } else {
          setError(null);
        }
      } catch (err) {
        console.error('Failed to check credential type authorization:', err);
      }
    }

    checkCanIssue();
  }, [userIsIssuer, address, credentialType, canIssue]);

  const extractHolderAddress = (holderDid: string): string => {
    // Extract address from did:ethr:polygon:0x... or did:ethr:0x...
    const match = holderDid.match(/0x[a-fA-F0-9]{40}/);
    if (!match) {
      throw new Error('Invalid holder DID format. Expected did:ethr:polygon:0x...');
    }
    return match[0];
  };

  const handleIssue = async () => {
    if (!holderDid || !isConnected || !address) return;

    setIsIssuing(true);
    setError(null);
    setSuccess(null);

    try {
      // Extract holder address from DID
      const holderAddress = extractHolderAddress(holderDid);

      // Create W3C Verifiable Credential
      const credential = {
        '@context': [
          'https://www.w3.org/2018/credentials/v1',
          'https://w3id.org/security/bbs/v1',
        ],
        id: `urn:uuid:${crypto.randomUUID()}`,
        type: ['VerifiableCredential', credentialType],
        issuer: {
          id: did,
          name: issuerName,
        },
        issuanceDate: new Date().toISOString(),
        expirationDate: expirationDays > 0
          ? new Date(Date.now() + expirationDays * 24 * 60 * 60 * 1000).toISOString()
          : undefined,
        credentialSubject: {
          id: holderDid,
          ...claims,
        },
      };

      // Hash the credential
      const credentialHash = hashCredential(credential);

      // Calculate expiration timestamp (0 for no expiration)
      const expiresAt = expirationDays > 0
        ? Math.floor(Date.now() / 1000) + expirationDays * 24 * 60 * 60
        : 0;

      // Register credential on-chain
      const tx = await registerCredential(credentialHash, holderAddress, expiresAt);
      await tx.wait();

      // Success - show credential for holder to copy
      setSuccess(JSON.stringify(credential, null, 2));

      // Add to issued credentials list
      setIssuedCredentials((prev) => [
        {
          hash: credentialHash,
          holder: holderAddress,
          type: credentialType,
          issuedAt: new Date(),
          txHash: tx.hash,
        },
        ...prev,
      ]);

      // Reset form
      setHolderDid('');
      setClaims({});
    } catch (err) {
      console.error('Failed to issue credential:', err);
      setError(err instanceof Error ? err.message : 'Failed to issue credential');
    } finally {
      setIsIssuing(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto text-center py-16">
        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
          <Building2 className="w-10 h-10 text-primary" />
        </div>
        <h2 className="text-xl font-semibold mb-2">Issuer Portal</h2>
        <p className="text-muted-foreground mb-6">
          Connect your wallet to issue verifiable credentials
        </p>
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

  // Show different message based on whether contracts are configured
  if (!userIsIssuer) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center">
          <div className="flex items-center justify-center gap-3 mb-2">
            <Building2 className="h-8 w-8 text-primary" />
            <h1 className="text-2xl font-bold">Issuer Portal</h1>
          </div>
        </div>

        {!hasContractAddresses ? (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Development Mode</AlertTitle>
            <AlertDescription>
              Smart contracts are not configured. To become an issuer, deploy the contracts first
              and configure the environment variables.
            </AlertDescription>
          </Alert>
        ) : null}

        <Card className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-yellow-100 dark:bg-yellow-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-yellow-600 dark:text-yellow-400" />
            </div>
            <h2 className="text-xl font-semibold text-yellow-900 dark:text-yellow-100 mb-2">
              Not a Registered Issuer
            </h2>
            <p className="text-yellow-800 dark:text-yellow-200 mb-4">
              Your address is not registered as a trusted issuer.
            </p>
            <p className="text-sm text-yellow-700 dark:text-yellow-300 font-mono">
              {address}
            </p>
            <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-4">
              {hasContractAddresses
                ? 'Contact the system administrator to register as an issuer.'
                : 'Deploy contracts and register your address as an issuer to get started.'}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-muted/50">
          <CardHeader>
            <CardTitle className="text-base">How to Become an Issuer</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-3">
                <span className="flex items-center justify-center h-5 w-5 rounded-full bg-primary/10 text-primary text-xs font-medium shrink-0">1</span>
                <span>Deploy the IssuerRegistry smart contract to Polygon</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex items-center justify-center h-5 w-5 rounded-full bg-primary/10 text-primary text-xs font-medium shrink-0">2</span>
                <span>Configure contract addresses in environment variables</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex items-center justify-center h-5 w-5 rounded-full bg-primary/10 text-primary text-xs font-medium shrink-0">3</span>
                <span>Call addIssuer() with your address, name, and credential types</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex items-center justify-center h-5 w-5 rounded-full bg-primary/10 text-primary text-xs font-medium shrink-0">4</span>
                <span>Refresh this page to start issuing credentials</span>
              </li>
            </ol>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="text-center">
        <div className="flex items-center justify-center gap-3 mb-2">
          <Shield className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold">Issuer Portal</h1>
        </div>
        <p className="text-muted-foreground">
          Issue verifiable credentials to holders. Issuing as:{' '}
          <span className="font-semibold text-foreground">{issuerName}</span>
        </p>
        <div className="flex justify-center gap-2 mt-4">
          <Badge variant="success" className="gap-1">
            <CheckCircle className="h-3 w-3" />
            Registered Issuer
          </Badge>
          <CredentialRevocation issuerAddress={address!} />
        </div>
      </div>

      {/* Success Message */}
      {success && (
        <div className="card bg-green-50 border-green-200">
          <h3 className="font-semibold text-green-900 mb-2">Credential Issued Successfully!</h3>
          <p className="text-sm text-green-800 mb-2">
            Share this credential with the holder. They should import it into their wallet.
          </p>
          <pre className="bg-green-100 p-3 rounded-lg text-xs overflow-auto max-h-48">
            {success}
          </pre>
          <button
            onClick={() => {
              navigator.clipboard.writeText(success);
              alert('Copied to clipboard!');
            }}
            className="btn-primary text-sm mt-2"
          >
            Copy Credential
          </button>
          <button
            onClick={() => setSuccess(null)}
            className="btn-secondary text-sm mt-2 ml-2"
          >
            Close
          </button>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="card bg-red-50 border-red-200">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      <div className="card">
        {/* Credential Type Selection */}
        <div className="mb-6">
          <label className="label">Credential Type</label>
          <div className="grid grid-cols-3 gap-2">
            {(['UniversityDegree', 'EmploymentCredential', 'GovernmentID'] as CredentialType[]).map(
              (type) => (
                <button
                  key={type}
                  onClick={() => {
                    setCredentialType(type);
                    setClaims({});
                  }}
                  className={`p-3 rounded-lg border text-sm font-medium transition-colors ${
                    credentialType === type
                      ? 'border-primary-500 bg-primary-50 text-primary-700'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {type.replace(/([A-Z])/g, ' $1').trim()}
                </button>
              )
            )}
          </div>
        </div>

        {/* Holder DID */}
        <div className="mb-6">
          <label className="label">Holder DID</label>
          <input
            type="text"
            value={holderDid}
            onChange={(e) => setHolderDid(e.target.value)}
            placeholder="did:ethr:polygon:0x..."
            className="input font-mono text-sm"
          />
        </div>

        {/* Expiration */}
        <div className="mb-6">
          <label className="label">Expiration (days)</label>
          <input
            type="number"
            value={expirationDays}
            onChange={(e) => setExpirationDays(parseInt(e.target.value) || 0)}
            placeholder="365 (0 for no expiration)"
            className="input"
            min={0}
          />
          <p className="text-xs text-gray-500 mt-1">Set to 0 for no expiration</p>
        </div>

        {/* Dynamic Claim Fields */}
        <div className="space-y-4 mb-6">
          <h3 className="font-medium text-gray-900">Credential Claims</h3>
          {credentialFields[credentialType].map((field) => (
            <div key={field.name}>
              <label className="label">{field.label}</label>
              {field.type === 'select' ? (
                <select
                  value={claims[field.name] || ''}
                  onChange={(e) => setClaims({ ...claims, [field.name]: e.target.value })}
                  className="input"
                >
                  <option value="">Select...</option>
                  <option value="Bachelor">Bachelor</option>
                  <option value="Master">Master</option>
                  <option value="Doctorate">Doctorate</option>
                </select>
              ) : (
                <input
                  type={field.type}
                  value={claims[field.name] || ''}
                  onChange={(e) => setClaims({ ...claims, [field.name]: e.target.value })}
                  className="input"
                />
              )}
            </div>
          ))}
        </div>

        {/* Issue Button */}
        <button
          onClick={handleIssue}
          disabled={!holderDid || isIssuing || !!error}
          className="btn-primary w-full"
        >
          {isIssuing ? 'Issuing...' : 'Issue Credential'}
        </button>
      </div>

      {/* Issued Credentials */}
      {issuedCredentials.length > 0 && (
        <div className="card">
          <h3 className="font-medium text-gray-900 mb-4">Recently Issued ({issuedCredentials.length})</h3>
          <div className="space-y-2">
            {issuedCredentials.slice(0, 5).map((cred, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div>
                  <p className="text-sm font-medium">{cred.type}</p>
                  <p className="text-xs text-gray-500 font-mono">{cred.hash.slice(0, 16)}...</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-500">{cred.issuedAt.toLocaleDateString()}</p>
                  {cred.txHash && (
                    <p className="text-xs text-blue-600 font-mono">{cred.txHash.slice(0, 10)}...</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Info Card */}
      <div className="card bg-blue-50 border-blue-100">
        <h3 className="font-medium text-blue-900 mb-2">About Credential Issuance</h3>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>Credential hashes are anchored on Polygon for verification</li>
          <li>Full credentials are given to holders off-chain</li>
          <li>You can revoke credentials at any time</li>
          <li>Holders can create selective disclosure presentations</li>
        </ul>
      </div>
    </div>
  );
}
