import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Check, Loader2, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Pricing() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();

  const createCheckoutMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/create-checkout-session", {});
      return response.json() as Promise<{ url: string }>;
    },
    onSuccess: (data) => {
      window.location.href = data.url;
    },
    onError: (error: Error) => {
      toast({
        title: "Checkout Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubscribe = () => {
    if (!isAuthenticated) {
      window.location.href = "/api/login";
      return;
    }
    createCheckoutMutation.mutate();
  };

  const now = new Date();
  const hasActiveAccess = user && (
    user.subscriptionStatus === "active" ||
    (user.subscriptionStatus === "past_due" && user.subscriptionEndsAt && new Date(user.subscriptionEndsAt) > now) ||
    (user.subscriptionStatus === "trial" && user.trialEndsAt && new Date(user.trialEndsAt) > now)
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/5 py-20 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-black mb-4 bg-gradient-to-r from-foreground via-primary to-primary bg-clip-text text-transparent">
            Simple, Transparent Pricing
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Unlimited AI-powered tattoo designs. Start your free trial today.
          </p>
        </div>

        <Card className="border-primary/20 shadow-2xl shadow-primary/10">
          <CardHeader className="text-center pb-8">
            <div className="mx-auto mb-4 flex items-center justify-center">
              <Sparkles className="h-12 w-12 text-primary" />
            </div>
            <CardTitle className="text-3xl mb-2">Pro Membership</CardTitle>
            <CardDescription className="text-lg">
              Everything you need to design your perfect tattoo
            </CardDescription>
            <div className="mt-6">
              <div className="flex items-baseline justify-center gap-2">
                <span className="text-5xl font-black text-foreground">$19.99</span>
                <span className="text-muted-foreground text-lg">/month</span>
              </div>
              <p className="text-sm text-primary font-semibold mt-2">
                7-day free trial included
              </p>
            </div>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {[
                "Unlimited tattoo design generations",
                "3 on-skin variations per design",
                "Print-ready artwork downloads",
                "Professional stencil templates",
                "Reference image analysis",
                "AI-powered prompt enhancement",
                "High-resolution outputs (1024x1024)",
                "Free Gemini AI (via Replit credits)",
              ].map((feature) => (
                <div key={feature} className="flex items-start gap-3">
                  <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" data-testid={`icon-check-${feature.toLowerCase().replace(/\s+/g, '-')}`} />
                  <span className="text-foreground" data-testid={`text-feature-${feature.toLowerCase().replace(/\s+/g, '-')}`}>{feature}</span>
                </div>
              ))}
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-4 pt-6">
            {isLoading ? (
              <Button size="lg" className="w-full" disabled data-testid="button-loading">
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
                Loading...
              </Button>
            ) : hasActiveAccess ? (
              <div className="text-center w-full">
                <p className="text-sm text-muted-foreground mb-4" data-testid="text-subscription-status">
                  You already have {user?.subscriptionStatus === "trial" ? "an active free trial" : "an active subscription"}
                </p>
                <Button 
                  size="lg" 
                  className="w-full" 
                  onClick={() => window.location.href = "/"}
                  data-testid="button-go-to-app"
                >
                  Go to App
                </Button>
              </div>
            ) : (
              <Button 
                size="lg" 
                className="w-full" 
                onClick={handleSubscribe}
                disabled={createCheckoutMutation.isPending}
                data-testid="button-start-trial"
              >
                {createCheckoutMutation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    Redirecting...
                  </>
                ) : !isAuthenticated ? (
                  "Sign Up & Start Free Trial"
                ) : (
                  "Start Free Trial"
                )}
              </Button>
            )}
            
            <p className="text-xs text-center text-muted-foreground" data-testid="text-trial-info">
              Your free trial starts today. You won't be charged until day 8.
              Cancel anytime before then at no cost.
            </p>
          </CardFooter>
        </Card>

        <div className="mt-12 text-center text-sm text-muted-foreground">
          <p data-testid="text-faq-payment">
            Secure payment processing by Stripe
          </p>
          <p className="mt-2" data-testid="text-faq-cancel">
            Cancel your subscription anytime from your account page
          </p>
        </div>
      </div>
    </div>
  );
}
