import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2, Sparkles, Zap, Infinity } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Tier = 'basic' | 'pro' | 'unlimited';

export default function Pricing() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();

  const createCheckoutMutation = useMutation({
    mutationFn: async (tier: Tier) => {
      const response = await apiRequest("POST", "/api/create-checkout-session", { tier });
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

  const handleSubscribe = (tier: Tier) => {
    if (!isAuthenticated) {
      window.location.href = "/api/login";
      return;
    }
    createCheckoutMutation.mutate(tier);
  };

  const now = new Date();
  const hasActiveAccess = user && (
    user.subscriptionStatus === "active" ||
    (user.subscriptionStatus === "past_due" && user.subscriptionEndsAt && new Date(user.subscriptionEndsAt) > now) ||
    (user.subscriptionStatus === "trial" && user.trialEndsAt && new Date(user.trialEndsAt) > now)
  );

  const tiers = [
    {
      id: 'basic' as Tier,
      name: 'Basic',
      icon: Sparkles,
      price: 9.99,
      designs: 5,
      description: 'Perfect for exploring tattoo ideas',
      features: [
        '5 tattoo designs per month',
        '3 on-skin variations per design',
        'Print-ready artwork downloads',
        'Professional stencil templates',
        'Reference image analysis',
        'AI-powered prompt enhancement',
        'High-resolution outputs (1024x1024)',
      ],
    },
    {
      id: 'pro' as Tier,
      name: 'Pro',
      icon: Zap,
      price: 19.99,
      designs: 20,
      description: 'Most popular for serious designers',
      popular: true,
      features: [
        '20 tattoo designs per month',
        '3 on-skin variations per design',
        'Print-ready artwork downloads',
        'Professional stencil templates',
        'Reference image analysis',
        'AI-powered prompt enhancement',
        'High-resolution outputs (1024x1024)',
      ],
    },
    {
      id: 'unlimited' as Tier,
      name: 'Unlimited',
      icon: Infinity,
      price: 29.99,
      designs: null,
      description: 'For unlimited creative freedom',
      features: [
        'Unlimited tattoo designs',
        '3 on-skin variations per design',
        'Print-ready artwork downloads',
        'Professional stencil templates',
        'Reference image analysis',
        'AI-powered prompt enhancement',
        'High-resolution outputs (1024x1024)',
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/5 py-20 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-black mb-4 bg-gradient-to-r from-foreground via-primary to-primary bg-clip-text text-transparent">
            Choose Your Perfect Plan
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            All plans include a 7-day free trial. No credit card required upfront.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 mb-12">
          {tiers.map((tier) => {
            const Icon = tier.icon;
            const currentTier = user?.subscriptionTier?.toLowerCase() === tier.id;
            
            return (
              <Card 
                key={tier.id} 
                className={`relative ${tier.popular ? 'border-primary shadow-2xl shadow-primary/10 scale-105' : ''}`}
                data-testid={`card-tier-${tier.id}`}
              >
                {tier.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary text-primary-foreground" data-testid="badge-most-popular">
                      Most Popular
                    </Badge>
                  </div>
                )}
                
                <CardHeader className="text-center pb-8">
                  <div className="mx-auto mb-4 flex items-center justify-center">
                    <Icon className={`h-12 w-12 ${tier.popular ? 'text-primary' : 'text-foreground'}`} />
                  </div>
                  <CardTitle className="text-3xl mb-2">{tier.name}</CardTitle>
                  <CardDescription className="text-base">
                    {tier.description}
                  </CardDescription>
                  <div className="mt-6">
                    <div className="flex items-baseline justify-center gap-2">
                      <span className="text-4xl font-black text-foreground">
                        ${tier.price.toFixed(2)}
                      </span>
                      <span className="text-muted-foreground">/month</span>
                    </div>
                    <p className="text-sm text-primary font-semibold mt-2">
                      7-day free trial
                    </p>
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-3">
                  {tier.features.map((feature) => (
                    <div key={feature} className="flex items-start gap-3">
                      <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-foreground">{feature}</span>
                    </div>
                  ))}
                </CardContent>

                <CardFooter className="flex flex-col gap-4 pt-6">
                  {isLoading ? (
                    <Button size="lg" className="w-full" disabled data-testid={`button-loading-${tier.id}`}>
                      <Loader2 className="h-5 w-5 animate-spin mr-2" />
                      Loading...
                    </Button>
                  ) : currentTier && hasActiveAccess ? (
                    <Button 
                      size="lg" 
                      className="w-full" 
                      variant="secondary"
                      disabled
                      data-testid={`button-current-plan-${tier.id}`}
                    >
                      Current Plan
                    </Button>
                  ) : (
                    <Button 
                      size="lg" 
                      className="w-full" 
                      onClick={() => handleSubscribe(tier.id)}
                      disabled={createCheckoutMutation.isPending}
                      variant={tier.popular ? "default" : "outline"}
                      data-testid={`button-select-${tier.id}`}
                    >
                      {createCheckoutMutation.isPending ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin mr-2" />
                          Redirecting...
                        </>
                      ) : !isAuthenticated ? (
                        "Sign Up & Start Trial"
                      ) : hasActiveAccess ? (
                        "Switch Plan"
                      ) : (
                        "Start Free Trial"
                      )}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>

        <div className="mt-12 text-center text-sm text-muted-foreground">
          <p data-testid="text-faq-payment">
            Secure payment processing by Stripe
          </p>
          <p className="mt-2" data-testid="text-faq-cancel">
            Cancel your subscription anytime from your account page
          </p>
          <p className="mt-2" data-testid="text-trial-info">
            Your free trial starts today. You won't be charged until day 8.
          </p>
        </div>
      </div>
    </div>
  );
}
