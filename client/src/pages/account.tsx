import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Crown, Calendar, CheckCircle2, XCircle, AlertCircle, Sparkles, Zap, Infinity, TrendingUp, BarChart3 } from "lucide-react";
import { format } from "date-fns";
import { Link } from "wouter";

export default function Account() {
  const { user, isLoading } = useAuth();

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

  const getStatusDisplay = () => {
    const now = new Date();
    const trialEndsAt = user.trialEndsAt ? new Date(user.trialEndsAt) : null;
    const subscriptionEndsAt = user.subscriptionEndsAt ? new Date(user.subscriptionEndsAt) : null;

    switch (user.subscriptionStatus) {
      case "active":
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

  const getTierInfo = () => {
    const tier = (user.subscriptionTier || 'pro').toLowerCase();
    const tierLimits: Record<string, { name: string; limit: number | null; icon: typeof Sparkles; price: number }> = {
      basic: { name: 'Basic', limit: 5, icon: Sparkles, price: 9.99 },
      pro: { name: 'Pro', limit: 20, icon: Zap, price: 19.99 },
      unlimited: { name: 'Unlimited', limit: null, icon: Infinity, price: 29.99 },
    };
    return tierLimits[tier] || tierLimits.pro;
  };

  const tierInfo = getTierInfo();
  const currentUsage = parseInt(user.monthlyUsageCount || '0', 10);
  const isAdmin = user.email === 'kalsietattoos@gmail.com';
  const usageLimit = tierInfo.limit;
  const usagePercentage = usageLimit ? Math.min((currentUsage / usageLimit) * 100, 100) : 0;
  const usageResetDate = user.usageResetDate ? new Date(user.usageResetDate) : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/5 py-20 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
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
                      Your account is in a grace period. Update your payment method in Stripe to restore full access.
                    </p>
                    <Button 
                      variant="outline" 
                      className="w-full"
                      onClick={() => window.open("https://billing.stripe.com/p/login/test_placeholder", "_blank")}
                      data-testid="button-update-payment"
                    >
                      Update Payment Method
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

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <tierInfo.icon className="h-6 w-6 text-primary" />
                <div>
                  <CardTitle data-testid="text-tier-name">{tierInfo.name} Plan</CardTitle>
                  <CardDescription>${tierInfo.price}/month</CardDescription>
                </div>
              </div>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => window.location.href = "/pricing"}
                data-testid="button-change-plan"
              >
                <TrendingUp className="h-4 w-4 mr-2" />
                Change Plan
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium" data-testid="text-usage-label">
                  {usageLimit ? `${currentUsage} of ${usageLimit} designs used` : `${currentUsage} designs used`}
                </p>
                {usageResetDate && (
                  <p className="text-xs text-muted-foreground" data-testid="text-usage-reset">
                    Resets {format(usageResetDate, "MMM d, yyyy")}
                  </p>
                )}
              </div>
              {usageLimit && (
                <Progress 
                  value={usagePercentage} 
                  className="h-2"
                  data-testid="progress-usage"
                />
              )}
              {!usageLimit && (
                <p className="text-xs text-muted-foreground" data-testid="text-unlimited-usage">
                  Unlimited generations available
                </p>
              )}
            </div>
            
            {usageLimit && currentUsage >= usageLimit && (
              <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-md">
                <p className="text-sm text-destructive font-medium mb-2" data-testid="text-limit-reached">
                  Monthly limit reached
                </p>
                <p className="text-xs text-muted-foreground mb-3">
                  Upgrade to continue creating designs or wait until your limit resets.
                </p>
                <Button 
                  size="sm" 
                  className="w-full"
                  onClick={() => window.location.href = "/pricing"}
                  data-testid="button-upgrade"
                >
                  Upgrade Plan
                </Button>
              </div>
            )}

            {usageLimit && currentUsage >= usageLimit * 0.8 && currentUsage < usageLimit && (
              <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-md">
                <p className="text-sm text-yellow-700 dark:text-yellow-500 font-medium" data-testid="text-usage-warning">
                  {usageLimit - currentUsage} design{usageLimit - currentUsage !== 1 ? 's' : ''} remaining
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Consider upgrading to avoid interruptions.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">First Name</p>
                <p className="font-medium" data-testid="text-first-name">{user.firstName || "Not provided"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Last Name</p>
                <p className="font-medium" data-testid="text-last-name">{user.lastName || "Not provided"}</p>
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Email</p>
              <p className="font-medium" data-testid="text-profile-email">{user.email}</p>
            </div>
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
