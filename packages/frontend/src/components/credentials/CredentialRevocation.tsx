import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useContracts, CredentialRecord } from "@/hooks/useContracts";
import { formatAddress, formatDate } from "@/lib/utils";
import {
  Ban,
  Search,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  RefreshCw,
} from "lucide-react";

interface IssuedCredentialInfo {
  hash: string;
  record: CredentialRecord | null;
  status: "valid" | "revoked" | "expired" | "unknown";
  isLoading: boolean;
}

interface CredentialRevocationProps {
  issuerAddress: string;
}

/**
 * Get status badge variant based on credential status
 */
function getStatusBadge(status: string): {
  variant: "default" | "destructive" | "warning" | "success" | "secondary";
  label: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case "valid":
      return {
        variant: "success",
        label: "Valid",
        icon: <CheckCircle className="h-3 w-3" />,
      };
    case "revoked":
      return {
        variant: "destructive",
        label: "Revoked",
        icon: <XCircle className="h-3 w-3" />,
      };
    case "expired":
      return {
        variant: "warning",
        label: "Expired",
        icon: <Clock className="h-3 w-3" />,
      };
    default:
      return {
        variant: "secondary",
        label: "Unknown",
        icon: <AlertTriangle className="h-3 w-3" />,
      };
  }
}

export function CredentialRevocation({
  issuerAddress,
}: CredentialRevocationProps) {
  const {
    getIssuerCredentials,
    getCredentialRecord,
    getCredentialStatus,
    revokeCredential,
    CREDENTIAL_STATUS,
  } = useContracts();

  const [isOpen, setIsOpen] = useState(false);
  const [credentials, setCredentials] = useState<IssuedCredentialInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchHash, setSearchHash] = useState("");
  const [selectedCredential, setSelectedCredential] =
    useState<IssuedCredentialInfo | null>(null);
  const [showRevokeConfirm, setShowRevokeConfirm] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load issuer's credentials when dialog opens
  const loadCredentials = async () => {
    if (!issuerAddress) return;

    setIsLoading(true);
    setError(null);

    try {
      const hashes = await getIssuerCredentials(issuerAddress);

      const credentialInfos: IssuedCredentialInfo[] = await Promise.all(
        hashes.map(async (hash: string) => {
          try {
            const record = await getCredentialRecord(hash);
            const statusCode = await getCredentialStatus(hash);

            let status: "valid" | "revoked" | "expired" | "unknown" = "unknown";
            if (record.revoked) {
              status = "revoked";
            } else if (
              record.expiresAt > 0n &&
              record.expiresAt < BigInt(Math.floor(Date.now() / 1000))
            ) {
              status = "expired";
            } else if (statusCode === CREDENTIAL_STATUS.Active) {
              status = "valid";
            }

            return {
              hash,
              record,
              status,
              isLoading: false,
            };
          } catch {
            return {
              hash,
              record: null,
              status: "unknown" as const,
              isLoading: false,
            };
          }
        })
      );

      setCredentials(credentialInfos);
    } catch (err) {
      console.error("Failed to load credentials:", err);
      setError("Failed to load credentials from blockchain");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadCredentials();
    }
  }, [isOpen, issuerAddress]);

  // Filter credentials based on search
  const filteredCredentials = credentials.filter((cred) =>
    cred.hash.toLowerCase().includes(searchHash.toLowerCase())
  );

  // Handle revocation
  const handleRevoke = async () => {
    if (!selectedCredential) return;

    setIsRevoking(true);
    setError(null);
    setSuccess(null);

    try {
      const tx = await revokeCredential(selectedCredential.hash);
      await tx.wait();

      setSuccess(`Credential ${selectedCredential.hash.slice(0, 16)}... has been revoked`);

      // Update the credential status in the list
      setCredentials((prev) =>
        prev.map((cred) =>
          cred.hash === selectedCredential.hash
            ? { ...cred, status: "revoked" as const }
            : cred
        )
      );

      setShowRevokeConfirm(false);
      setSelectedCredential(null);
    } catch (err) {
      console.error("Failed to revoke credential:", err);
      setError(
        err instanceof Error ? err.message : "Failed to revoke credential"
      );
    } finally {
      setIsRevoking(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setSearchHash("");
      setSelectedCredential(null);
      setError(null);
      setSuccess(null);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>
          <Button variant="outline" className="gap-2">
            <Ban className="h-4 w-4" />
            Manage Revocations
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-3xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-destructive" />
              Credential Revocation
            </DialogTitle>
            <DialogDescription>
              View and revoke credentials you have issued. Revocation is
              permanent and recorded on-chain.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Success Message */}
            {success && (
              <Alert variant="success">
                <CheckCircle className="h-4 w-4" />
                <AlertTitle>Success</AlertTitle>
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}

            {/* Error Message */}
            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {/* Search and Refresh */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by credential hash..."
                  value={searchHash}
                  onChange={(e) => setSearchHash(e.target.value)}
                  className="pl-9 font-mono text-sm"
                />
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={loadCredentials}
                disabled={isLoading}
              >
                <RefreshCw
                  className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
                />
              </Button>
            </div>

            {/* Credentials List */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-sm font-medium">
                  Issued Credentials ({filteredCredentials.length})
                </Label>
                <div className="flex gap-2 text-xs">
                  <Badge variant="success" className="gap-1">
                    <CheckCircle className="h-3 w-3" />
                    {credentials.filter((c) => c.status === "valid").length} Valid
                  </Badge>
                  <Badge variant="destructive" className="gap-1">
                    <XCircle className="h-3 w-3" />
                    {credentials.filter((c) => c.status === "revoked").length}{" "}
                    Revoked
                  </Badge>
                </div>
              </div>

              <ScrollArea className="h-[300px] rounded-md border">
                {isLoading ? (
                  <div className="flex items-center justify-center h-full py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-muted-foreground">
                      Loading credentials...
                    </span>
                  </div>
                ) : filteredCredentials.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full py-8 text-muted-foreground">
                    <Ban className="h-8 w-8 mb-2" />
                    <p>No credentials found</p>
                  </div>
                ) : (
                  <div className="p-4 space-y-2">
                    {filteredCredentials.map((cred) => {
                      const statusInfo = getStatusBadge(cred.status);
                      return (
                        <Card
                          key={cred.hash}
                          className={`cursor-pointer transition-colors hover:bg-muted/50 ${
                            selectedCredential?.hash === cred.hash
                              ? "ring-2 ring-primary"
                              : ""
                          }`}
                          onClick={() => setSelectedCredential(cred)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between">
                              <div className="space-y-1">
                                <p className="font-mono text-sm">
                                  {cred.hash.slice(0, 24)}...
                                </p>
                                {cred.record && (
                                  <div className="flex gap-4 text-xs text-muted-foreground">
                                    <span>
                                      Holder: {formatAddress(cred.record.holder)}
                                    </span>
                                    <span>
                                      Issued:{" "}
                                      {formatDate(
                                        Number(cred.record.issuedAt) * 1000
                                      )}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <Badge
                                variant={statusInfo.variant as "default" | "destructive" | "secondary" | "outline"}
                                className="gap-1"
                              >
                                {statusInfo.icon}
                                {statusInfo.label}
                              </Badge>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Selected Credential Details */}
            {selectedCredential && selectedCredential.record && (
              <Card>
                <CardHeader className="py-3">
                  <CardTitle className="text-base">Credential Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        Hash
                      </Label>
                      <p className="font-mono text-xs break-all">
                        {selectedCredential.hash}
                      </p>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        Status
                      </Label>
                      <div className="mt-1">
                        {(() => {
                          const statusInfo = getStatusBadge(
                            selectedCredential.status
                          );
                          return (
                            <Badge
                              variant={statusInfo.variant as "default" | "destructive" | "secondary" | "outline"}
                              className="gap-1"
                            >
                              {statusInfo.icon}
                              {statusInfo.label}
                            </Badge>
                          );
                        })()}
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        Holder
                      </Label>
                      <p className="font-mono text-xs">
                        {selectedCredential.record.holder}
                      </p>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        Issued At
                      </Label>
                      <p className="text-xs">
                        {formatDate(
                          Number(selectedCredential.record.issuedAt) * 1000
                        )}
                      </p>
                    </div>
                    {selectedCredential.record.expiresAt > 0n && (
                      <div>
                        <Label className="text-xs text-muted-foreground">
                          Expires At
                        </Label>
                        <p className="text-xs">
                          {formatDate(
                            Number(selectedCredential.record.expiresAt) * 1000
                          )}
                        </p>
                      </div>
                    )}
                    {selectedCredential.record.revoked && (
                      <div>
                        <Label className="text-xs text-muted-foreground">
                          Revoked At
                        </Label>
                        <p className="text-xs">
                          {formatDate(
                            Number(selectedCredential.record.revokedAt) * 1000
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Warning */}
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Credential revocation is permanent and cannot be undone. The
                revocation will be recorded on the Polygon blockchain.
              </AlertDescription>
            </Alert>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Close
            </Button>
            <Button
              variant="destructive"
              onClick={() => setShowRevokeConfirm(true)}
              disabled={
                !selectedCredential || selectedCredential.status === "revoked"
              }
              className="gap-2"
            >
              <Ban className="h-4 w-4" />
              Revoke Selected
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation Dialog */}
      <AlertDialog open={showRevokeConfirm} onOpenChange={setShowRevokeConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Confirm Revocation
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to revoke this credential? This action
              cannot be undone.
              <div className="mt-4 p-3 bg-muted rounded-md">
                <p className="font-mono text-xs break-all">
                  {selectedCredential?.hash}
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRevoking}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevoke}
              disabled={isRevoking}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isRevoking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Revoking...
                </>
              ) : (
                "Revoke Credential"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default CredentialRevocation;
