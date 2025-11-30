import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Crown, Calendar, CheckCircle2, XCircle, AlertCircle, Sparkles, Zap, Infinity, TrendingUp, BarChart3, Save, Home } from "lucide-react";
import { format } from "date-fns";
import { Link } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { TrialExpiredModal } from "@/components/TrialExpiredModal";

export default function Account() {
  const { user, isLoading } = useAuth();
  const { toast } = useToast();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  // Initialize form fields when user data loads
  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || "");
      setLastName(user.lastName || "");
    }
  }, [user]);

  const updateProfileMutation = useMutation({
    mutationFn: async (data: { firstName: string; lastName: string }) => {
      const response = await apiRequest("PATCH", "/api/user/profile", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Profile updated",
        description: "Your profile has been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message || "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const cancelSubscriptionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/cancel-subscription", {});
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Subscription canceled",
        description: data.endsAt 
          ? `You'll have access until ${format(new Date(data.endsAt), "MMMM d, yyyy")}`
          : "Your subscription has been canceled.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Cancellation failed",
        description: error.message || "Failed to cancel subscription. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSaveProfile = () => {
    if (!firstName.trim() || !lastName.trim()) {
      toast({
        title: "Validation error",
        description: "First name and last name are required.",
        variant: "destructive",
      });
      return;
    }
    updateProfileMutation.mutate({ firstName, lastName });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-spinner" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Not Logged In</CardTitle>
            <CardDescription>Please log in to view your account.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              className="w-full" 
              onClick={() => window.location.href = "/api/login"}
              data-testid="button-login"
            >
              Log In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Owner accounts with unlimited access
  const UNLIMITED_ACCESS_EMAILS = [
    'kalsietattoos@gmail.com',
    'kalsie.lindsey@gmail.com',
  ];
  const isOwnerAccount = user.email && UNLIMITED_ACCESS_EMAILS.includes(user.email.toLowerCase());

  const getStatusDisplay = () => {
    // Owner accounts always show unlimited access
    if (isOwnerAccount) {
      return {
        icon: <Crown className="h-6 w-6 text-primary" data-testid="icon-status-owner" />,
        label: "Owner Account",
        description: "You have unlimited access to all features.",
        variant: "default" as const,
      };
    }

    const now = new Date();
    const trialEndsAt = user.trialEndsAt ? new Date(user.trialEndsAt) : null;
    const subscriptionEndsAt = user.subscriptionEndsAt ? new Date(user.subscriptionEndsAt) : null;

    switch (user.subscriptionStatus) {
      case "active":
        // Check if subscription is scheduled for cancellation
        if (user.cancelAtPeriodEnd === 'true' && subscriptionEndsAt) {
          return {
            icon: <AlertCircle className="h-6 w-6 text-yellow-500" data-testid="icon-status-canceling" />,
            label: "Cancellation Scheduled",
            description: `Your subscription will end on ${format(subscriptionEndsAt, "MMMM d, yyyy")}. You'll keep full access until then.`,
            variant: "default" as const,
          };
        }
        return {
          icon: <CheckCircle2 className="h-6 w-6 text-green-500" data-testid="icon-status-active" />,
          label: "Active Subscription",
          description: subscriptionEndsAt 
            ? `Your subscription renews on ${format(subscriptionEndsAt, "MMMM d, yyyy")}`
            : "Your subscription is active",
          variant: "default" as const,
        };
      
      case "trial":
        if (trialEndsAt && trialEndsAt > now) {
          return {
            icon: <Crown className="h-6 w-6 text-primary" data-testid="icon-status-trial" />,
            label: "Free Trial Active",
            description: `Your trial ends on ${format(trialEndsAt, "MMMM d, yyyy")}. Subscribe before then to continue access.`,
            variant: "default" as const,
          };
        } else {
          return {
            icon: <XCircle className="h-6 w-6 text-destructive" data-testid="icon-status-trial-expired" />,
            label: "Trial Expired",
            description: "Your free trial has ended. Subscribe to continue using the app.",
            variant: "destructive" as const,
          };
        }
      
      case "past_due":
        if (subscriptionEndsAt && subscriptionEndsAt > now) {
          return {
            icon: <AlertCircle className="h-6 w-6 text-yellow-500" data-testid="icon-status-past-due" />,
            label: "Payment Failed (Grace Period)",
            description: `Your recent payment failed. Please update your payment method before ${format(subscriptionEndsAt, "MMMM d, yyyy")} to continue service.`,
            variant: "default" as const,
          };
        } else {
          return {
            icon: <XCircle className="h-6 w-6 text-destructive" data-testid="icon-status-past-due-expired" />,
            label: "Subscription Expired",
            description: "Your grace period has ended. Please subscribe to regain access.",
            variant: "destructive" as const,
          };
        }
      
      case "canceled":
        return {
          icon: <XCircle className="h-6 w-6 text-muted-foreground" data-testid="icon-status-canceled" />,
          label: "Subscription Canceled",
          description: subscriptionEndsAt 
            ? `Access until ${format(subscriptionEndsAt, "MMMM d, yyyy")}`
            : "Your subscription has been canceled",
          variant: "destructive" as const,
        };
      
      default:
        return {
          icon: <XCircle className="h-6 w-6 text-muted-foreground" data-testid="icon-status-inactive" />,
          label: "No Active Subscription",
          description: "Subscribe to access all features",
          variant: "destructive" as const,
        };
    }
  };

  const status = getStatusDisplay();

  // Single premium tier - all active subscribers have unlimited access
  const hasActiveSubscription = user.subscriptionStatus === "active" || 
    (user.subscriptionStatus === "trial" && user.trialEndsAt && new Date(user.trialEndsAt) > new Date());
  
  const isAdmin = user.email === 'kalsietattoos@gmail.com';

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/5 py-20 px-4">
      <TrialExpiredModal user={user} />
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between mb-8">
          <Link href="/">
            <Button variant="outline" size="sm" data-testid="button-back-home">
              <Home className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </Link>
        </div>
        <div className="text-center mb-8">
          <h1 className="text-4xl font-black mb-2" data-testid="heading-account">Account Settings</h1>
          <p className="text-muted-foreground" data-testid="text-email">{user.email}</p>
        </div>

        {/* Admin Analytics Link */}
        {isAdmin && (
          <Card className="border-primary/30 bg-primary/5" data-testid="card-admin-analytics">
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <BarChart3 className="h-6 w-6 text-primary" />
                  <div>
                    <CardTitle>Analytics Dashboard</CardTitle>
                    <CardDescription>View user sign-ups and metrics</CardDescription>
                  </div>
                </div>
                <Link href="/analytics">
                  <Button variant="default" data-testid="button-view-analytics">
                    View Analytics
                  </Button>
                </Link>
              </div>
            </CardHeader>
          </Card>
        )}

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              {status.icon}
              <div>
                <CardTitle data-testid="text-subscription-status">{status.label}</CardTitle>
                <CardDescription data-testid="text-subscription-description">{status.description}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {user.subscriptionStatus === "trial" && user.trialEndsAt && new Date(user.trialEndsAt) <= new Date() && (
              <Button 
                className="w-full" 
                size="lg"
                onClick={() => window.location.href = "/pricing"}
                data-testid="button-subscribe"
              >
                Subscribe Now
              </Button>
            )}
            
            {user.subscriptionStatus === "past_due" && (
              <div className="space-y-2">
                {user.subscriptionEndsAt && new Date(user.subscriptionEndsAt) > new Date() ? (
                  <>
                    <p className="text-sm text-muted-foreground" data-testid="text-grace-period-info">
                      Your recent payment failed. Please resubscribe to continue service.
                    </p>
                    <Button 
                      variant="default" 
                      className="w-full"
                      onClick={() => window.location.href = "/pricing"}
                      data-testid="button-update-payment"
                    >
                      Resubscribe Now
                    </Button>
                  </>
                ) : (
                  <Button 
                    className="w-full"
                    onClick={() => window.location.href = "/pricing"}
                    data-testid="button-resubscribe"
                  >
                    Resubscribe Now
                  </Button>
                )}
              </div>
            )}

            {user.subscriptionStatus === "active" && user.cancelAtPeriodEnd !== 'true' && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    className="w-full"
                    disabled={cancelSubscriptionMutation.isPending}
                    data-testid="button-cancel-subscription"
                  >
                    {cancelSubscriptionMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Canceling...
                      </>
                    ) : (
                      "Cancel Subscription"
                    )}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancel your subscription?</AlertDialogTitle>
                    <AlertDialogDescription>
                      You'll keep access until the end of your current billing period. After that, you won't be charged again.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel data-testid="button-cancel-dialog-cancel">
                      Keep Subscription
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => cancelSubscriptionMutation.mutate()}
                      data-testid="button-cancel-dialog-confirm"
                    >
                      Yes, Cancel Subscription
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}

            {!["active", "past_due"].includes(user.subscriptionStatus || "") && (
              <Button 
                className="w-full" 
                onClick={() => window.location.href = "/pricing"}
                data-testid="button-view-pricing"
              >
                View Pricing
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Premium Plan Info - Show only for active subscribers */}
        {hasActiveSubscription && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <Infinity className="h-6 w-6 text-primary" />
                <div>
                  <CardTitle data-testid="text-tier-name">Premium (Unlimited)</CardTitle>
                  <CardDescription>$4.99/month - Unlimited designs</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <span data-testid="text-unlimited-access">Create unlimited AI tattoo designs</span>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
            <CardDescription>Update your personal information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Enter first name"
                  data-testid="input-first-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Enter last name"
                  data-testid="input-last-name"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <p className="text-sm font-medium text-muted-foreground" data-testid="text-profile-email">{user.email}</p>
            </div>
            <Button
              onClick={handleSaveProfile}
              disabled={updateProfileMutation.isPending}
              className="w-full"
              data-testid="button-save-profile"
            >
              {updateProfileMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save Profile
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Account Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => window.location.href = "/api/logout"}
              data-testid="button-logout"
            >
              Log Out
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
