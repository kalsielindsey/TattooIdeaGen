import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Check, Loader2, Sparkles, Infinity, ArrowRight, Upload, MousePointer2, Download, CheckCircle2, CreditCard, Lock } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import inputFormImage from "@assets/IMG_1892_1763415708452.jpeg";
import onSkinOptionsImage from "@assets/12598220-E8DA-46BE-BBE9-B6030C19BEE8_1763415708452.jpeg";
import finalResultImage from "@assets/E4899184-4F4A-4716-981F-BE70FF4AE978_1763415708452.jpeg";

declare const Square: any;

export default function Pricing() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoadingPaymentForm, setIsLoadingPaymentForm] = useState(false);
  const cardRef = useRef<any>(null);
  const paymentFormRef = useRef<any>(null);
  const isInitializedRef = useRef(false);

  const createSubscriptionMutation = useMutation({
    mutationFn: async (sourceId: string) => {
      const response = await apiRequest("POST", "/api/create-subscription", { sourceId });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success!",
        description: "Your free trial has started. Enjoy unlimited designs!",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      setShowPaymentDialog(false);
      window.location.href = '/';
    },
    onError: (error: Error) => {
      toast({
        title: "Payment Error",
        description: error.message,
        variant: "destructive",
      });
      setIsProcessing(false);
    },
  });

  // Initialize Square payment form when dialog opens
  useEffect(() => {
    if (showPaymentDialog) {
      if (typeof Square === 'undefined') {
        console.error('Square SDK not loaded');
        toast({
          title: "Configuration Error",
          description: "Payment system not loaded. Please refresh the page.",
          variant: "destructive",
        });
        setShowPaymentDialog(false);
        return;
      }
      
      if (!isInitializedRef.current) {
        initializeSquarePayment();
      }
    }
  }, [showPaymentDialog]);

  // Cleanup when dialog closes
  useEffect(() => {
    if (!showPaymentDialog && cardRef.current) {
      try {
        cardRef.current.destroy();
      } catch (e) {
        // Ignore errors during cleanup
      }
      cardRef.current = null;
      paymentFormRef.current = null;
      isInitializedRef.current = false;
      setIsLoadingPaymentForm(false);
    }
  }, [showPaymentDialog]);

  const initializeSquarePayment = async () => {
    try {
      setIsLoadingPaymentForm(true);
      
      // Fetch Square configuration from backend API
      const configResponse = await fetch('/api/square-config');
      if (!configResponse.ok) {
        throw new Error("Failed to load payment configuration");
      }
      const config = await configResponse.json();
      
      const { applicationId, locationId } = config;
      
      if (!applicationId || !locationId) {
        throw new Error("Square configuration missing");
      }

      // Wait a bit for the DOM to be ready
      await new Promise(resolve => setTimeout(resolve, 100));

      const payments = Square.payments(applicationId, locationId);
      const card = await payments.card();
      await card.attach('#card-container');
      
      cardRef.current = card;
      paymentFormRef.current = payments;
      isInitializedRef.current = true;
      setIsLoadingPaymentForm(false);
    } catch (error) {
      console.error('Square payment initialization error:', error);
      setIsLoadingPaymentForm(false);
      
      const errorMessage = error instanceof Error ? error.message : String(error);
      toast({
        title: "Payment Error",
        description: `Failed to load payment form: ${errorMessage}`,
        variant: "destructive",
      });
      setShowPaymentDialog(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!cardRef.current) {
      toast({
        title: "Error",
        description: "Payment form not initialized",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);

    try {
      const result = await cardRef.current.tokenize();
      
      if (result.status === 'OK') {
        await createSubscriptionMutation.mutateAsync(result.token);
      } else {
        throw new Error(result.errors?.[0]?.message || 'Payment failed');
      }
    } catch (error: any) {
      toast({
        title: "Payment Error",
        description: error.message || "Failed to process payment",
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };

  const handleSubscribe = () => {
    if (!isAuthenticated) {
      window.location.href = "/api/login";
      return;
    }
    setShowPaymentDialog(true);
  };

  const now = new Date();
  const hasActiveAccess = user && (
    user.subscriptionStatus === "active" ||
    (user.subscriptionStatus === "past_due" && user.subscriptionEndsAt && new Date(user.subscriptionEndsAt) > now) ||
    (user.subscriptionStatus === "trial" && user.trialEndsAt && new Date(user.trialEndsAt) > now)
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/5 py-20 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-black mb-4 bg-gradient-to-r from-foreground via-primary to-primary bg-clip-text text-transparent">
            Premium Unlimited Access
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Start your 3-day free trial. Card required but not charged until trial ends.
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
                  {/* 3-variation options screenshot */}
                  <div className="bg-white rounded-lg p-2 border border-border overflow-hidden shadow-sm">
                    <img 
                      src={onSkinOptionsImage} 
                      alt="Example showing 3 on-skin variations labeled Option 1, 2, and 3 with realistic rose tattoo designs"
                      className="w-full h-auto rounded object-cover"
                      data-testid="img-options-example"
                    />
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
                  {/* Final result screenshot showing all 3 versions */}
                  <div className="bg-white rounded-lg p-2 border border-border overflow-hidden shadow-sm">
                    <img 
                      src={finalResultImage} 
                      alt="Example showing final result with on-skin preview, print-ready color version, and stencil template side by side"
                      className="w-full h-auto rounded object-cover"
                      data-testid="img-final-result-example"
                    />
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
              <span className="text-sm font-medium text-foreground">3-day free trial</span>
            </div>
            <div className="flex items-center justify-center gap-3 p-4 rounded-lg bg-card/50 border border-border/50">
              <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
              <span className="text-sm font-medium text-foreground">No charge until trial ends</span>
            </div>
            <div className="flex items-center justify-center gap-3 p-4 rounded-lg bg-card/50 border border-border/50">
              <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
              <span className="text-sm font-medium text-foreground">Cancel anytime</span>
            </div>
          </div>
        </div>

        {/* Single Premium Plan */}
        <div className="max-w-2xl mx-auto mb-12">
          <Card className="relative border-primary shadow-2xl shadow-primary/10">
            <div className="absolute -top-4 left-1/2 -translate-x-1/2">
              <Badge className="bg-primary text-primary-foreground" data-testid="badge-premium-plan">
                Premium Access
              </Badge>
            </div>
            
            <CardHeader className="text-center pb-8">
              <div className="mx-auto mb-4 flex items-center justify-center">
                <Infinity className="h-16 w-16 text-primary" />
              </div>
              <CardTitle className="text-4xl mb-2">Unlimited Designs</CardTitle>
              <CardDescription className="text-lg">
                Create as many tattoo designs as you want
              </CardDescription>
              <div className="mt-6">
                <div className="flex items-baseline justify-center gap-2">
                  <span className="text-5xl font-black text-foreground">
                    $4.99
                  </span>
                  <span className="text-xl text-muted-foreground">/month</span>
                </div>
                <p className="text-base text-primary font-semibold mt-3">
                  Start with 3-day free trial
                </p>
              </div>
            </CardHeader>
            
            <CardContent className="space-y-4 max-w-md mx-auto">
              <div className="flex items-start gap-3">
                <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-base text-foreground font-medium">Unlimited tattoo designs every month</span>
              </div>
              <div className="flex items-start gap-3">
                <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-base text-foreground">3 on-skin variations per design</span>
              </div>
              <div className="flex items-start gap-3">
                <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-base text-foreground">Print-ready artwork downloads</span>
              </div>
              <div className="flex items-start gap-3">
                <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-base text-foreground">Professional stencil templates</span>
              </div>
              <div className="flex items-start gap-3">
                <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-base text-foreground">Reference image analysis</span>
              </div>
              <div className="flex items-start gap-3">
                <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-base text-foreground">AI-powered prompt enhancement</span>
              </div>
              <div className="flex items-start gap-3">
                <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-base text-foreground">High-resolution outputs (1024x1024)</span>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-4 pt-8">
              {isLoading ? (
                <Button size="lg" className="w-full" disabled data-testid="button-loading-premium">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  Loading...
                </Button>
              ) : hasActiveAccess ? (
                <Button 
                  size="lg" 
                  className="w-full" 
                  variant="secondary"
                  disabled
                  data-testid="button-current-plan"
                >
                  Current Plan - Active
                </Button>
              ) : (
                <Button 
                  size="lg" 
                  className="w-full" 
                  onClick={handleSubscribe}
                  data-testid="button-start-trial"
                >
                  {!isAuthenticated ? (
                    <>
                      Sign Up & Start Free Trial
                      <ArrowRight className="h-5 w-5 ml-2" />
                    </>
                  ) : (
                    <>
                      Start Free Trial
                      <ArrowRight className="h-5 w-5 ml-2" />
                    </>
                  )}
                </Button>
              )}
            </CardFooter>
          </Card>
        </div>

        <div className="mt-12 text-center text-sm text-muted-foreground">
          <p data-testid="text-faq-payment">
            Secure payment processing by Square
          </p>
          <p className="mt-2" data-testid="text-faq-cancel">
            Cancel your subscription anytime from your account page
          </p>
          <p className="mt-2" data-testid="text-trial-info">
            Your free trial starts today. You won't be charged until day 4.
          </p>
        </div>
      </div>

      {/* Square Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="sm:max-w-md" data-testid="dialog-payment">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              Start Your Free Trial
            </DialogTitle>
            <DialogDescription>
              Enter your payment information to start your 3-day free trial. You won't be charged until day 4.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePaymentSubmit} className="space-y-6">
            {/* Square Card Input */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                Card Information
              </label>
              <div 
                id="card-container" 
                className="min-h-[100px] p-4 border border-border rounded-md bg-background relative"
                data-testid="square-card-container"
              >
                {isLoadingPaymentForm && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/80">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                )}
              </div>
            </div>

            {/* Security Badge */}
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 p-3 rounded-md">
              <Lock className="h-4 w-4" />
              <span>
                Your payment information is secure and encrypted by Square
              </span>
            </div>

            {/* Trial Info */}
            <div className="bg-primary/5 border border-primary/20 rounded-md p-4 space-y-2">
              <p className="text-sm font-medium text-foreground">
                What happens next:
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                  <span>Start using unlimited designs immediately</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                  <span>Free for 3 days - no charge today</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                  <span>$4.99/month after trial ends</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                  <span>Cancel anytime before trial ends</span>
                </li>
              </ul>
            </div>

            {/* Submit Button */}
            <Button 
              type="submit" 
              className="w-full" 
              size="lg"
              disabled={isProcessing || isLoadingPaymentForm}
              data-testid="button-submit-payment"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  Processing...
                </>
              ) : isLoadingPaymentForm ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  Loading form...
                </>
              ) : (
                <>
                  Start Free Trial
                  <ArrowRight className="h-5 w-5 ml-2" />
                </>
              )}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
