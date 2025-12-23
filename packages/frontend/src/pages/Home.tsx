import { Link } from 'react-router-dom';
import { useWallet } from '../hooks/useWallet';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Shield,
  BadgeCheck,
  Eye,
  Wallet,
  UserPlus,
  FileCheck,
  Share2,
  Loader2,
  AlertTriangle,
  CheckCircle,
  ArrowRight,
  Fingerprint,
  Lock,
  Globe,
} from 'lucide-react';

export default function Home() {
  const { isConnected, isConnecting, error, connect, address } = useWallet();

  return (
    <div className="space-y-16 pb-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/10 -z-10" />

        <div className="text-center py-16 px-4">
          {/* Logo */}
          <div className="flex justify-center mb-8">
            <div className="relative">
              <div className="h-24 w-24 rounded-3xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-lg shadow-primary/25">
                <Shield className="h-12 w-12 text-primary-foreground" />
              </div>
              <div className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full bg-green-500 flex items-center justify-center border-4 border-background">
                <CheckCircle className="h-4 w-4 text-white" />
              </div>
            </div>
          </div>

          {/* Title */}
          <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
            Self-Sovereign Identity
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8 leading-relaxed">
            Take control of your digital identity on the blockchain. Store, manage, and share
            verifiable credentials with <span className="text-primary font-medium">privacy-preserving</span> selective disclosure.
          </p>

          {/* Tech badges */}
          <div className="flex flex-wrap justify-center gap-2 mb-8">
            <Badge variant="secondary" className="gap-1">
              <Globe className="h-3 w-3" />
              Polygon
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <Fingerprint className="h-3 w-3" />
              ERC-1056 DID
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <Lock className="h-3 w-3" />
              BBS+ Signatures
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <BadgeCheck className="h-3 w-3" />
              W3C VC
            </Badge>
          </div>

          {/* Wallet Error */}
          {error && (
            <Alert variant="destructive" className="max-w-md mx-auto mb-6">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            {!isConnected ? (
              <Button
                onClick={connect}
                disabled={isConnecting}
                size="lg"
                className="text-lg px-8 h-12 shadow-lg shadow-primary/25"
              >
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
            ) : (
              <>
                <Button asChild size="lg" className="text-lg px-8 h-12 shadow-lg shadow-primary/25">
                  <Link to="/wallet">
                    <Wallet className="mr-2 h-5 w-5" />
                    Go to Wallet
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Link>
                </Button>
                <p className="text-sm text-muted-foreground">
                  Connected: <span className="font-mono">{address?.slice(0, 6)}...{address?.slice(-4)}</span>
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="px-4">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">Core Features</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Built on open standards for interoperable, privacy-preserving digital identity
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          <Card className="relative overflow-hidden group hover:shadow-lg transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:bg-primary/10 transition-colors" />
            <CardHeader className="relative">
              <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                <Shield className="h-7 w-7 text-primary" />
              </div>
              <CardTitle className="text-xl">Decentralized Identity</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-base leading-relaxed">
                Create your DID (Decentralized Identifier) based on ERC-1056 standard.
                You fully own and control your identity - no central authority required.
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden group hover:shadow-lg transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:bg-primary/10 transition-colors" />
            <CardHeader className="relative">
              <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                <BadgeCheck className="h-7 w-7 text-primary" />
              </div>
              <CardTitle className="text-xl">Verifiable Credentials</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-base leading-relaxed">
                Receive W3C-compliant credentials from trusted issuers. Credentials are
                cryptographically signed and anchored on-chain for tamper-proof verification.
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden group hover:shadow-lg transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:bg-primary/10 transition-colors" />
            <CardHeader className="relative">
              <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                <Eye className="h-7 w-7 text-primary" />
              </div>
              <CardTitle className="text-xl">Selective Disclosure</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-base leading-relaxed">
                Using BBS+ signatures, reveal only specific claims. Prove you're over 18
                without sharing your birthdate - true privacy-preserving verification.
              </CardDescription>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="px-4 py-12 bg-muted/30 -mx-4 md:-mx-8">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-bold mb-3">How It Works</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Get started in four simple steps
            </p>
          </div>

          <div className="grid md:grid-cols-4 gap-8">
            <StepCard
              number={1}
              icon={<Wallet className="h-5 w-5" />}
              title="Connect Wallet"
              description="Connect your MetaMask or any Web3 wallet to get started"
            />
            <StepCard
              number={2}
              icon={<UserPlus className="h-5 w-5" />}
              title="Get Your DID"
              description="Your wallet address automatically becomes your decentralized identity"
            />
            <StepCard
              number={3}
              icon={<FileCheck className="h-5 w-5" />}
              title="Receive Credentials"
              description="Get verified credentials from trusted issuers and store them securely"
            />
            <StepCard
              number={4}
              icon={<Share2 className="h-5 w-5" />}
              title="Share Selectively"
              description="Create presentations with only the claims you want to reveal"
            />
          </div>
        </div>
      </section>

      {/* Use Cases Section */}
      <section className="px-4">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">Use Cases</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Real-world applications for self-sovereign identity
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-4 max-w-4xl mx-auto">
          <UseCaseCard
            title="KYC Verification"
            description="Banks and financial institutions can verify your identity without storing sensitive documents."
          />
          <UseCaseCard
            title="Age Verification"
            description="Prove you're over 18 or 21 without revealing your exact birthdate or other personal info."
          />
          <UseCaseCard
            title="Employment History"
            description="Instantly verify past employment with cryptographic proof from previous employers."
          />
          <UseCaseCard
            title="Education Credentials"
            description="Share verified degrees, certificates, and academic achievements with prospective employers."
          />
        </div>
      </section>

      {/* Tech Stack Section */}
      <section className="px-4">
        <Separator className="mb-12" />
        <div className="text-center">
          <p className="text-sm text-muted-foreground mb-4">Built with</p>
          <div className="flex flex-wrap justify-center gap-6 text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded bg-muted flex items-center justify-center">
                <span className="text-xs font-bold">P</span>
              </div>
              <span className="text-sm">Polygon</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded bg-muted flex items-center justify-center">
                <span className="text-xs font-bold">S</span>
              </div>
              <span className="text-sm">Solidity</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded bg-muted flex items-center justify-center">
                <span className="text-xs font-bold">R</span>
              </div>
              <span className="text-sm">React</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded bg-muted flex items-center justify-center">
                <span className="text-xs font-bold">E</span>
              </div>
              <span className="text-sm">ethers.js</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function StepCard({
  number,
  icon,
  title,
  description,
}: {
  number: number;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="relative text-center">
      {/* Connector line */}
      {number < 4 && (
        <div className="hidden md:block absolute top-6 left-[60%] w-[80%] h-[2px] bg-gradient-to-r from-primary/50 to-primary/10" />
      )}

      <div className="relative z-10">
        <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center mx-auto mb-4 text-primary-foreground font-bold text-lg shadow-lg shadow-primary/25">
          {number}
        </div>
        <div className="flex items-center justify-center gap-2 mb-2">
          <span className="text-primary">{icon}</span>
          <h4 className="font-semibold">{title}</h4>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

function UseCaseCard({ title, description }: { title: string; description: string }) {
  return (
    <Card className="group hover:shadow-md transition-shadow">
      <CardContent className="flex gap-4 p-5">
        <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-lg flex-shrink-0 flex items-center justify-center group-hover:bg-green-200 dark:group-hover:bg-green-900/50 transition-colors">
          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
        </div>
        <div>
          <h4 className="font-semibold mb-1">{title}</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        </div>
      </CardContent>
    </Card>
  );
}
