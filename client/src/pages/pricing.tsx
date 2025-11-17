import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2, Sparkles, Zap, Infinity, ArrowRight, Upload, MousePointer2, Download, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import inputFormImage from "@assets/IMG_1889_1763410659694.jpg";
import onSkinRoseImage from "@assets/IMG_1887 2_1763410628757.jpg";
import printRoseImage from "@assets/IMG_1886_1763410618855.jpg";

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

        {/* How It Works Section */}
        <div className="mb-20">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-black mb-3 text-foreground">
              See How It Works
            </h2>
            <p className="text-lg text-muted-foreground">
              From idea to print-ready artwork in 3 simple steps
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 md:gap-6 max-w-6xl mx-auto mb-12">
            {/* Step 1: Describe Your Vision */}
            <div className="relative" data-testid="step-describe">
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-10">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary text-primary-foreground font-black text-xl">
                  1
                </div>
              </div>
              
              <Card className="pt-10 hover-elevate">
                <CardHeader className="text-center pb-4">
                  <Upload className="h-10 w-10 text-primary mx-auto mb-3" />
                  <CardTitle className="text-2xl">Describe Your Vision</CardTitle>
                  <CardDescription className="text-base">
                    Upload reference images or write your idea
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {/* Input form screenshot */}
                  <div className="bg-white rounded-lg p-2 border border-border overflow-hidden shadow-sm">
                    <img 
                      src={inputFormImage} 
                      alt="Example of input form showing drag & drop area, reference images, and Enhance My Prompt button"
                      className="w-full h-auto rounded object-cover"
                      data-testid="img-input-form-example"
                    />
                  </div>

                  {/* Enhance My Prompt Callout */}
                  <div className="relative mt-6 p-4 rounded-lg border-2 border-primary/30 bg-primary/5">
                    <div className="absolute -top-3 left-4">
                      <Badge className="bg-primary text-primary-foreground shadow-lg">
                        <Sparkles className="h-3 w-3 mr-1" />
                        Pro Tip
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold mb-2 text-foreground mt-1">
                      See that sparkle button? That's magic.
                    </p>
                    <p className="text-xs text-muted-foreground mb-3">
                      "Enhance My Prompt" transforms simple ideas like <span className="text-foreground font-medium">"cool dragon"</span> into detailed, professional descriptions that perfectly capture your vision.
                    </p>
                    <div className="flex items-center gap-2 text-xs">
                      <div className="flex-1">
                        <span className="text-muted-foreground">Before:</span>
                        <p className="text-foreground font-medium">"small flower"</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-primary flex-shrink-0" />
                      <div className="flex-1">
                        <span className="text-muted-foreground">After:</span>
                        <p className="text-foreground font-medium">"Delicate watercolor..."</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Arrow connector for desktop */}
              <div className="hidden md:block absolute top-1/2 -right-8 -translate-y-1/2 z-20">
                <ArrowRight className="h-8 w-8 text-primary" />
              </div>
            </div>

            {/* Step 2: Choose Your Favorite */}
            <div className="relative" data-testid="step-choose">
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-10">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary text-primary-foreground font-black text-xl">
                  2
                </div>
              </div>
              
              <Card className="pt-10 hover-elevate">
                <CardHeader className="text-center pb-4">
                  <MousePointer2 className="h-10 w-10 text-primary mx-auto mb-3" />
                  <CardTitle className="text-2xl">Choose Your Favorite</CardTitle>
                  <CardDescription className="text-base">
                    Select from 3 AI-generated on-skin variations
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {/* 3-variation grid mockup */}
                  <div className="bg-muted/30 rounded-lg p-3 border border-border">
                    <div className="grid grid-cols-3 gap-2">
                      {/* Option 1 */}
                      <div className="relative aspect-square rounded border-2 border-transparent hover-elevate cursor-pointer">
                        <img 
                          src={onSkinRoseImage} 
                          alt="Variation 1"
                          className="w-full h-full object-cover rounded"
                        />
                      </div>
                      {/* Option 2 - Selected */}
                      <div className="relative aspect-square rounded border-2 border-primary hover-elevate cursor-pointer">
                        <img 
                          src={onSkinRoseImage} 
                          alt="Variation 2 - Selected"
                          className="w-full h-full object-cover rounded"
                        />
                        <div className="absolute top-1 right-1 bg-primary rounded-full p-1">
                          <Check className="h-3 w-3 text-primary-foreground" />
                        </div>
                      </div>
                      {/* Option 3 */}
                      <div className="relative aspect-square rounded border-2 border-transparent hover-elevate cursor-pointer">
                        <img 
                          src={onSkinRoseImage} 
                          alt="Variation 3"
                          className="w-full h-full object-cover rounded"
                        />
                      </div>
                    </div>
                    <p className="text-xs text-center text-muted-foreground mt-3">
                      Click any variation to select it
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <span>3 unique AI variations</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <span>Realistic on-skin preview</span>
                  </div>
                </CardContent>
              </Card>

              {/* Arrow connector for desktop */}
              <div className="hidden md:block absolute top-1/2 -right-8 -translate-y-1/2 z-20">
                <ArrowRight className="h-8 w-8 text-primary" />
              </div>
            </div>

            {/* Step 3: Download & Print */}
            <div className="relative" data-testid="step-download">
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-10">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary text-primary-foreground font-black text-xl">
                  3
                </div>
              </div>
              
              <Card className="pt-10 hover-elevate">
                <CardHeader className="text-center pb-4">
                  <Download className="h-10 w-10 text-primary mx-auto mb-3" />
                  <CardTitle className="text-2xl">Download & Print</CardTitle>
                  <CardDescription className="text-base">
                    Get print-ready artwork + stencil template
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {/* Side-by-side print + stencil mockup */}
                  <div className="bg-muted/30 rounded-lg p-3 border border-border">
                    <div className="grid grid-cols-2 gap-3">
                      {/* Print Version */}
                      <div>
                        <div className="bg-white rounded p-2 border border-border">
                          <img 
                            src={printRoseImage} 
                            alt="Print-ready color artwork"
                            className="w-full h-auto rounded object-cover"
                          />
                        </div>
                        <p className="text-xs text-center font-medium text-foreground mt-2">
                          Print Version
                        </p>
                      </div>
                      {/* Stencil Version */}
                      <div>
                        <div className="bg-white rounded p-2 border border-border">
                          <div className="aspect-square bg-white rounded flex items-center justify-center border-2 border-dashed border-muted-foreground/30">
                            <div className="text-center p-2">
                              <div className="text-2xl mb-1">🖊️</div>
                              <p className="text-xs text-muted-foreground font-medium">Stencil Outline</p>
                              <p className="text-xs text-muted-foreground/60 mt-1">Black lines on white</p>
                            </div>
                          </div>
                        </div>
                        <p className="text-xs text-center font-medium text-foreground mt-2">
                          Stencil Template
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <span>Both formats included</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <span>Ready for tattoo artist</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Trust Badges */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            <div className="flex items-center justify-center gap-3 p-4 rounded-lg bg-card/50 border border-border/50">
              <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
              <span className="text-sm font-medium text-foreground">7-day free trial</span>
            </div>
            <div className="flex items-center justify-center gap-3 p-4 rounded-lg bg-card/50 border border-border/50">
              <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
              <span className="text-sm font-medium text-foreground">No credit card required</span>
            </div>
            <div className="flex items-center justify-center gap-3 p-4 rounded-lg bg-card/50 border border-border/50">
              <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
              <span className="text-sm font-medium text-foreground">Cancel anytime</span>
            </div>
          </div>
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
