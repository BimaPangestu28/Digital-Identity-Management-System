import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StoredCredential } from "@/hooks/useCredentialStorage";
import { copyToClipboard, formatDate } from "@/lib/utils";
import {
  Eye,
  EyeOff,
  Copy,
  Check,
  Shield,
  AlertCircle,
  ChevronRight,
} from "lucide-react";

interface SelectiveDisclosureProps {
  credential: StoredCredential;
  onClose?: () => void;
}

interface DisclosableAttribute {
  key: string;
  value: unknown;
  path: string;
  selected: boolean;
}

/**
 * Flattens nested objects into a list of disclosable attributes
 */
function flattenClaims(
  obj: Record<string, unknown>,
  parentPath = ""
): DisclosableAttribute[] {
  const attributes: DisclosableAttribute[] = [];

  for (const [key, value] of Object.entries(obj)) {
    // Skip the 'id' field as it's always included
    if (key === "id") continue;

    const path = parentPath ? `${parentPath}.${key}` : key;

    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      // Recursively flatten nested objects
      attributes.push(
        ...flattenClaims(value as Record<string, unknown>, path)
      );
    } else {
      attributes.push({
        key,
        value,
        path,
        selected: false,
      });
    }
  }

  return attributes;
}

/**
 * Formats a value for display
 */
function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "N/A";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * Formats a claim key for display (camelCase to Title Case)
 */
function formatKey(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}

export function SelectiveDisclosure({
  credential,
  onClose,
}: SelectiveDisclosureProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedAttributes, setSelectedAttributes] = useState<Set<string>>(
    new Set()
  );
  const [showPresentation, setShowPresentation] = useState(false);
  const [copied, setCopied] = useState(false);

  // Get all disclosable attributes from the credential
  const disclosableAttributes = useMemo(() => {
    return flattenClaims(credential.claims as Record<string, unknown>);
  }, [credential.claims]);

  // Toggle attribute selection
  const toggleAttribute = (path: string) => {
    const newSelected = new Set(selectedAttributes);
    if (newSelected.has(path)) {
      newSelected.delete(path);
    } else {
      newSelected.add(path);
    }
    setSelectedAttributes(newSelected);
  };

  // Select all attributes
  const selectAll = () => {
    setSelectedAttributes(new Set(disclosableAttributes.map((a) => a.path)));
  };

  // Deselect all attributes
  const deselectAll = () => {
    setSelectedAttributes(new Set());
  };

  // Generate selective disclosure presentation
  const generatePresentation = () => {
    const disclosedClaims: Record<string, unknown> = {
      id: credential.holder, // Always include holder ID
    };

    // Build the disclosed claims object
    for (const attr of disclosableAttributes) {
      if (selectedAttributes.has(attr.path)) {
        // Handle nested paths
        const pathParts = attr.path.split(".");
        let current = disclosedClaims;

        for (let i = 0; i < pathParts.length - 1; i++) {
          const part = pathParts[i];
          if (!current[part]) {
            current[part] = {};
          }
          current = current[part] as Record<string, unknown>;
        }

        current[pathParts[pathParts.length - 1]] = attr.value;
      }
    }

    // Create the selective disclosure presentation
    const presentation = {
      "@context": [
        "https://www.w3.org/2018/credentials/v1",
        "https://w3id.org/security/bbs/v1",
      ],
      type: ["VerifiablePresentation", "SelectiveDisclosurePresentation"],
      holder: credential.holder,
      verifiableCredential: [
        {
          "@context": credential.rawCredential["@context" as keyof object],
          type: ["VerifiableCredential", credential.type],
          issuer:
            credential.rawCredential["issuer" as keyof object] ||
            credential.issuer.did,
          issuanceDate: credential.issuanceDate,
          expirationDate: credential.expirationDate,
          credentialSubject: disclosedClaims,
          proof: {
            type: "BbsBlsSignatureProof2020",
            created: new Date().toISOString(),
            verificationMethod: `${credential.issuer.did}#bbs-key-1`,
            proofPurpose: "assertionMethod",
            // Note: In production, this would be a real derived BBS+ proof
            // generated by the credential-service package
            derivedFrom: credential.hash,
            nonce: crypto.randomUUID(),
            revealedAttributes: Array.from(selectedAttributes),
          },
        },
      ],
      proof: {
        type: "BbsBlsSignatureProof2020",
        created: new Date().toISOString(),
        verificationMethod: `${credential.holder}#key-1`,
        proofPurpose: "authentication",
        challenge: crypto.randomUUID(),
      },
    };

    return presentation;
  };

  const handleCopy = async () => {
    const presentation = generatePresentation();
    const success = await copyToClipboard(JSON.stringify(presentation, null, 2));
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setShowPresentation(false);
      setSelectedAttributes(new Set());
      onClose?.();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Shield className="h-4 w-4" />
          Selective Disclosure
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Selective Disclosure
          </DialogTitle>
          <DialogDescription>
            Choose which attributes to reveal in your presentation. Only selected
            attributes will be shared with the verifier.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Credential Info */}
          <Card>
            <CardHeader className="py-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  {credential.type.replace(/([A-Z])/g, " $1").trim()}
                </CardTitle>
                <Badge variant="secondary">{credential.type}</Badge>
              </div>
              <CardDescription>
                Issued by {credential.issuer.name} on{" "}
                {formatDate(credential.issuanceDate)}
              </CardDescription>
            </CardHeader>
          </Card>

          {/* Attribute Selection */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <Label className="text-sm font-medium">Select Attributes to Disclose</Label>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={selectAll}>
                  Select All
                </Button>
                <Button variant="ghost" size="sm" onClick={deselectAll}>
                  Clear
                </Button>
              </div>
            </div>

            <ScrollArea className="h-[200px] rounded-md border p-4">
              <div className="space-y-3">
                {disclosableAttributes.map((attr) => (
                  <div
                    key={attr.path}
                    className="flex items-start space-x-3 p-2 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <Checkbox
                      id={attr.path}
                      checked={selectedAttributes.has(attr.path)}
                      onCheckedChange={() => toggleAttribute(attr.path)}
                    />
                    <div className="flex-1 grid gap-1">
                      <Label
                        htmlFor={attr.path}
                        className="text-sm font-medium cursor-pointer flex items-center gap-2"
                      >
                        {formatKey(attr.key)}
                        {selectedAttributes.has(attr.path) ? (
                          <Eye className="h-3 w-3 text-green-600" />
                        ) : (
                          <EyeOff className="h-3 w-3 text-muted-foreground" />
                        )}
                      </Label>
                      <p className="text-xs text-muted-foreground font-mono">
                        {formatValue(attr.value)}
                      </p>
                    </div>
                  </div>
                ))}

                {disclosableAttributes.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No disclosable attributes found in this credential.
                  </p>
                )}
              </div>
            </ScrollArea>

            <p className="text-xs text-muted-foreground mt-2">
              {selectedAttributes.size} of {disclosableAttributes.length} attributes
              selected
            </p>
          </div>

          {/* Privacy Notice */}
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Using BBS+ signatures, you can prove these attributes without revealing
              the full credential. The verifier cannot see unselected attributes.
            </AlertDescription>
          </Alert>

          {/* Generated Presentation */}
          {showPresentation && selectedAttributes.size > 0 && (
            <div className="space-y-2">
              <Separator />
              <Label className="text-sm font-medium">Generated Presentation</Label>
              <Textarea
                readOnly
                value={JSON.stringify(generatePresentation(), null, 2)}
                className="font-mono text-xs h-[200px]"
              />
            </div>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => setShowPresentation(!showPresentation)}
            disabled={selectedAttributes.size === 0}
            className="gap-2"
          >
            <ChevronRight
              className={`h-4 w-4 transition-transform ${
                showPresentation ? "rotate-90" : ""
              }`}
            />
            {showPresentation ? "Hide" : "Preview"} Presentation
          </Button>
          <Button
            onClick={handleCopy}
            disabled={selectedAttributes.size === 0}
            className="gap-2"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy Presentation
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default SelectiveDisclosure;
