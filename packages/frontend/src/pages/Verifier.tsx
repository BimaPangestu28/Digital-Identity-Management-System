import { useState } from 'react';
import { useWallet } from '../hooks/useWallet';
import { useContracts } from '../hooks/useContracts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatDate, formatDID } from '@/lib/utils';
import {
  ShieldCheck,
  ShieldX,
  ShieldAlert,
  Loader2,
  XCircle,
  AlertTriangle,
  User,
  Building2,
  FileText,
  Clock,
  Link,
  Copy,
  Check,
} from 'lucide-react';

interface VerificationResult {
  verified: boolean;
  credentialType?: string;
  issuer?: {
    address: string;
    name?: string;
    did?: string;
  };
  holder?: string;
  claims?: Record<string, unknown>;
  onChainStatus?: {
    valid: boolean;
    status: string;
    issuedAt?: Date;
    expiresAt?: Date;
  };
  errors?: string[];
}

export default function Verifier() {
  const { isConnected, isConnecting, error: walletError, connect } = useWallet();
  const {
    getCredentialStatus,
    getCredentialRecord,
    hashCredential,
    isIssuer,
    getIssuerRecord,
    CREDENTIAL_STATUS,
  } = useContracts();

  const [presentationJson, setPresentationJson] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [copied, setCopied] = useState(false);

  const getStatusText = (status: number): string => {
    switch (status) {
      case CREDENTIAL_STATUS.NotFound:
        return 'Not Found';
      case CREDENTIAL_STATUS.Active:
        return 'Active';
      case CREDENTIAL_STATUS.Revoked:
        return 'Revoked';
      case CREDENTIAL_STATUS.Expired:
        return 'Expired';
      default:
        return 'Unknown';
    }
  };

  const extractAddress = (did: string): string | null => {
    const match = did.match(/0x[a-fA-F0-9]{40}/);
    return match ? match[0] : null;
  };

  const handleVerify = async () => {
    if (!presentationJson) return;

    setIsVerifying(true);
    setResult(null);

    const errors: string[] = [];

    try {
      const presentation = JSON.parse(presentationJson);

      if (!presentation.verifiableCredential || !Array.isArray(presentation.verifiableCredential)) {
        throw new Error('Invalid presentation: missing verifiableCredential array');
      }

      const credential = presentation.verifiableCredential[0];
      if (!credential) {
        throw new Error('No credentials in presentation');
      }

      const credentialType = credential.type?.find((t: string) => t !== 'VerifiableCredential') || 'Unknown';
      const issuerId = typeof credential.issuer === 'string' ? credential.issuer : credential.issuer?.id;
      const issuerName = typeof credential.issuer === 'object' ? credential.issuer?.name : undefined;
      const holderId = credential.credentialSubject?.id || presentation.holder;

      const issuerAddress = extractAddress(issuerId);
      const holderAddress = extractAddress(holderId);

      if (!issuerAddress) {
        errors.push('Could not extract issuer address from DID');
      }

      if (!holderAddress) {
        errors.push('Could not extract holder address from DID');
      }

      const credentialHash = hashCredential(credential);

      let onChainStatus = {
        valid: false,
        status: 'Not Checked',
        issuedAt: undefined as Date | undefined,
        expiresAt: undefined as Date | undefined,
      };

      let issuerInfo = {
        address: issuerAddress || '',
        name: issuerName,
        did: issuerId,
      };

      if (isConnected && issuerAddress && holderAddress) {
        try {
          const status = await getCredentialStatus(credentialHash);
          onChainStatus.status = getStatusText(status);
          onChainStatus.valid = status === CREDENTIAL_STATUS.Active;

          if (status === CREDENTIAL_STATUS.NotFound) {
            errors.push('Credential not found on-chain. It may not have been registered.');
          } else if (status === CREDENTIAL_STATUS.Revoked) {
            errors.push('Credential has been revoked by the issuer.');
          } else if (status === CREDENTIAL_STATUS.Expired) {
            errors.push('Credential has expired.');
          }

          if (status !== CREDENTIAL_STATUS.NotFound) {
            const record = await getCredentialRecord(credentialHash);
            onChainStatus.issuedAt = new Date(Number(record.issuedAt) * 1000);
            if (record.expiresAt > 0n) {
              onChainStatus.expiresAt = new Date(Number(record.expiresAt) * 1000);
            }

            if (record.issuer.toLowerCase() !== issuerAddress.toLowerCase()) {
              errors.push('On-chain issuer does not match credential issuer');
              onChainStatus.valid = false;
            }

            if (record.holder.toLowerCase() !== holderAddress.toLowerCase()) {
              errors.push('On-chain holder does not match credential holder');
              onChainStatus.valid = false;
            }
          }

          const issuerTrusted = await isIssuer(issuerAddress);
          if (!issuerTrusted) {
            errors.push('Issuer is not a trusted issuer in the registry');
            onChainStatus.valid = false;
          } else {
            const issuerRecord = await getIssuerRecord(issuerAddress);
            issuerInfo.name = issuerRecord.name;
          }
        } catch (err) {
          console.error('On-chain verification error:', err);
          errors.push('Failed to verify on-chain: ' + (err instanceof Error ? err.message : 'Unknown error'));
        }
      } else if (!isConnected) {
        errors.push('Wallet not connected - on-chain verification skipped');
      }

      const verified = errors.length === 0 && onChainStatus.valid;

      setResult({
        verified,
        credentialType,
        issuer: issuerInfo,
        holder: holderId,
        claims: credential.credentialSubject,
        onChainStatus,
        errors: errors.length > 0 ? errors : undefined,
      });
    } catch (error) {
      setResult({
        verified: false,
        errors: [error instanceof Error ? error.message : 'Invalid presentation format'],
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handlePasteSample = () => {
    const samplePresentation = {
      '@context': ['https://www.w3.org/2018/credentials/v1'],
      type: ['VerifiablePresentation'],
      holder: 'did:ethr:polygon:0x0987654321098765432109876543210987654321',
      verifiableCredential: [
        {
          '@context': ['https://www.w3.org/2018/credentials/v1'],
          type: ['VerifiableCredential', 'UniversityDegree'],
          issuer: {
            id: 'did:ethr:polygon:0x1234567890123456789012345678901234567890',
            name: 'Test University',
          },
          issuanceDate: '2024-01-01T00:00:00Z',
          credentialSubject: {
            id: 'did:ethr:polygon:0x0987654321098765432109876543210987654321',
            degreeName: 'Bachelor of Science',
            fieldOfStudy: 'Computer Science',
            graduationDate: '2024-06-15',
          },
        },
      ],
    };
    setPresentationJson(JSON.stringify(samplePresentation, null, 2));
  };

  const handleCopy = async () => {
    if (result) {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClear = () => {
    setPresentationJson('');
    setResult(null);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center gap-3">
          <ShieldCheck className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold">Credential Verifier</h1>
        </div>
        <p className="text-muted-foreground">
          Verify the authenticity of verifiable presentations and credentials
        </p>
      </div>

      {/* Wallet Error */}
      {walletError && (
        <Alert variant="destructive">
          <XCircle className="h-4 w-4" />
          <AlertTitle>Wallet Error</AlertTitle>
          <AlertDescription>{walletError}</AlertDescription>
        </Alert>
      )}

      {/* Connection Warning */}
      {!isConnected && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Wallet Not Connected</AlertTitle>
          <AlertDescription className="flex items-center justify-between">
            <span>Connect your wallet for full on-chain verification</span>
            <Button
              variant="outline"
              size="sm"
              onClick={connect}
              disabled={isConnecting}
            >
              {isConnecting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Connecting...
                </>
              ) : (
                'Connect Wallet'
              )}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Input Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Verifiable Presentation
          </CardTitle>
          <CardDescription>
            Paste a JSON verifiable presentation from a credential holder
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="presentation">Presentation JSON</Label>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={handlePasteSample}>
                  Paste Sample
                </Button>
                {presentationJson && (
                  <Button variant="ghost" size="sm" onClick={handleClear}>
                    Clear
                  </Button>
                )}
              </div>
            </div>
            <Textarea
              id="presentation"
              value={presentationJson}
              onChange={(e) => setPresentationJson(e.target.value)}
              placeholder='{"@context": [...], "type": ["VerifiablePresentation"], ...}'
              className="font-mono text-sm min-h-[200px]"
            />
          </div>

          <Button
            onClick={handleVerify}
            disabled={!presentationJson || isVerifying}
            className="w-full gap-2"
            size="lg"
          >
            {isVerifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying...
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Verify Presentation
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Result Card */}
      {result && (
        <Card className={result.verified ? 'border-green-500/50' : 'border-destructive/50'}>
          <CardHeader className={result.verified ? 'bg-green-50 dark:bg-green-950/20' : 'bg-destructive/10'}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {result.verified ? (
                  <div className="h-12 w-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <ShieldCheck className="h-6 w-6 text-green-600 dark:text-green-400" />
                  </div>
                ) : (
                  <div className="h-12 w-12 rounded-full bg-destructive/20 flex items-center justify-center">
                    <ShieldX className="h-6 w-6 text-destructive" />
                  </div>
                )}
                <div>
                  <CardTitle className={result.verified ? 'text-green-700 dark:text-green-400' : 'text-destructive'}>
                    {result.verified ? 'Verification Successful' : 'Verification Failed'}
                  </CardTitle>
                  <CardDescription>
                    {result.verified
                      ? 'The credential is valid and verified on-chain'
                      : 'The credential could not be verified'}
                  </CardDescription>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={handleCopy} className="gap-2">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </CardHeader>

          <CardContent className="pt-6 space-y-6">
            {/* Credential Info */}
            {(result.credentialType || result.issuer || result.holder) && (
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Credential Type */}
                {result.credentialType && (
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <FileText className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Credential Type</p>
                      <p className="font-medium">{result.credentialType.replace(/([A-Z])/g, ' $1').trim()}</p>
                    </div>
                  </div>
                )}

                {/* On-Chain Status */}
                {result.onChainStatus && (
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <Link className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">On-Chain Status</p>
                      <Badge
                        variant={
                          result.onChainStatus.valid
                            ? 'success'
                            : result.onChainStatus.status === 'Not Checked'
                              ? 'secondary'
                              : 'destructive'
                        }
                      >
                        {result.onChainStatus.status}
                      </Badge>
                    </div>
                  </div>
                )}

                {/* Issuer */}
                {result.issuer && (
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <Building2 className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm text-muted-foreground">Issuer</p>
                      {result.issuer.name && <p className="font-medium">{result.issuer.name}</p>}
                      <p className="text-xs font-mono text-muted-foreground truncate">
                        {result.issuer.did ? formatDID(result.issuer.did) : result.issuer.address}
                      </p>
                    </div>
                  </div>
                )}

                {/* Holder */}
                {result.holder && (
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <User className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm text-muted-foreground">Holder</p>
                      <p className="text-xs font-mono text-muted-foreground truncate">
                        {formatDID(result.holder)}
                      </p>
                    </div>
                  </div>
                )}

                {/* Dates */}
                {result.onChainStatus?.issuedAt && (
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Issued At</p>
                      <p className="font-medium">{formatDate(result.onChainStatus.issuedAt)}</p>
                    </div>
                  </div>
                )}

                {result.onChainStatus?.expiresAt && (
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Expires At</p>
                      <p className="font-medium">{formatDate(result.onChainStatus.expiresAt)}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Claims */}
            {result.claims && Object.keys(result.claims).length > 0 && (
              <Accordion type="single" collapsible>
                <AccordionItem value="claims" className="border rounded-lg">
                  <AccordionTrigger className="px-4 hover:no-underline">
                    <span className="flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Revealed Claims ({Object.keys(result.claims).length - 1} attributes)
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pb-4">
                    <ScrollArea className="h-[200px]">
                      <div className="space-y-2">
                        {Object.entries(result.claims)
                          .filter(([key]) => key !== 'id')
                          .map(([key, value]) => (
                            <div key={key} className="flex justify-between py-2 border-b last:border-0">
                              <span className="text-muted-foreground">
                                {key.replace(/([A-Z])/g, ' $1').trim()}
                              </span>
                              <span className="font-medium text-right">
                                {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                              </span>
                            </div>
                          ))}
                      </div>
                    </ScrollArea>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}

            {/* Errors/Warnings */}
            {result.errors && result.errors.length > 0 && (
              <>
                <Separator />
                <div className="space-y-2">
                  <h4 className="font-medium flex items-center gap-2">
                    {result.verified ? (
                      <AlertTriangle className="h-4 w-4 text-yellow-600" />
                    ) : (
                      <XCircle className="h-4 w-4 text-destructive" />
                    )}
                    {result.verified ? 'Warnings' : 'Errors'}
                  </h4>
                  <ul className="space-y-1">
                    {result.errors.map((error, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="text-destructive mt-0.5">•</span>
                        <span>{error}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Info Card */}
      <Card className="bg-muted/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-primary" />
            Verification Process
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2 text-sm text-muted-foreground">
            {[
              'Parse and validate the presentation structure',
              'Extract credential hash and lookup on-chain',
              'Verify credential status (not revoked, not expired)',
              'Verify issuer is trusted in the registry',
              'Verify issuer and holder addresses match on-chain record',
            ].map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex items-center justify-center h-5 w-5 rounded-full bg-primary/10 text-primary text-xs font-medium shrink-0">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
