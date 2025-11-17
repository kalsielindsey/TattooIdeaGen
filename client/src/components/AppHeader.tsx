import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { User, Loader2 } from "lucide-react";

export function AppHeader() {
  const { user, isLoading, isAuthenticated } = useAuth();

  return (
    <header className="border-b border-border/40 sticky top-0 bg-background/95 backdrop-blur-sm z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <Link href="/">
          <a className="text-2xl font-bold tracking-tight hover:text-primary transition-colors" data-testid="link-home">
            AI Tattoo Generator
          </a>
        </Link>
        
        <nav className="flex items-center gap-4">
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" data-testid="loading-auth" />
          ) : isAuthenticated && user ? (
            <>
              <Link href="/account">
                <a className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-account">
                  Account
                </a>
              </Link>
              <Link href="/account">
                <Button 
                  variant="outline" 
                  size="sm" 
                  data-testid="button-profile"
                >
                  <User className="h-4 w-4 mr-2" />
                  {user.firstName || user.email}
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Link href="/pricing">
                <a className="text-sm text-muted-foreground hover:text-foreground transition-colors" data-testid="link-pricing">
                  Pricing
                </a>
              </Link>
              <Button size="sm" onClick={() => window.location.href = "/api/login"} data-testid="button-login">
                Log In
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
