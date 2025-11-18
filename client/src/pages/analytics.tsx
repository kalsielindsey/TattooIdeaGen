import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Users, TrendingUp, Sparkles, Zap, Infinity, CheckCircle2, Crown, XCircle, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import type { User } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { queryClient } from "@/lib/queryClient";

interface AnalyticsOverview {
  totalUsers: number;
  tierBreakdown: { tier: string; count: number }[];
  statusBreakdown: { status: string; count: number }[];
  signupsByDate: { date: string; count: number }[];
}

export default function Analytics() {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  
  // Derive admin status (only if authenticated)
  const isAdmin = isAuthenticated && user?.email === 'kalsietattoos@gmail.com';

  // Fetch analytics data only if authenticated AND admin
  const { data: overview, isLoading: overviewLoading, error: overviewError } = useQuery<AnalyticsOverview>({
    queryKey: ['/api/admin/analytics/overview'],
    enabled: isAuthenticated && isAdmin, // Only fetch if authenticated and admin
    retry: false,
  });

  const { data: users, isLoading: usersLoading, error: usersError } = useQuery<User[]>({
    queryKey: ['/api/admin/analytics/users'],
    enabled: isAuthenticated && isAdmin, // Only fetch if authenticated and admin
    retry: false,
  });

  // Show loading state while checking auth
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-spinner" />
      </div>
    );
  }

  // Not logged in - redirect to login
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Not Logged In</CardTitle>
            <CardDescription>Please log in to access analytics.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              className="w-full" 
              onClick={() => window.location.href = '/api/login'}
              data-testid="button-login"
            >
              Log In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Logged in but not admin - show access denied
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>You don't have permission to view analytics.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              className="w-full" 
              onClick={() => setLocation('/account')}
              data-testid="button-back-to-account"
            >
              Back to Account
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show loading state while fetching data (only for admin users)
  if (overviewLoading || usersLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-spinner" />
      </div>
    );
  }

  // Handle errors (should only be server errors, not auth errors)
  if (overviewError || usersError) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Error Loading Analytics</CardTitle>
            <CardDescription>
              Failed to load analytics data. Please try again.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button 
              className="w-full" 
              onClick={() => {
                overview && queryClient.invalidateQueries({ queryKey: ['/api/admin/analytics/overview'] });
                users && queryClient.invalidateQueries({ queryKey: ['/api/admin/analytics/users'] });
              }}
              data-testid="button-retry"
            >
              Retry
            </Button>
            <Button 
              variant="outline"
              className="w-full" 
              onClick={() => setLocation('/account')}
              data-testid="button-back-to-account-error"
            >
              Back to Account
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // No data loaded (shouldn't happen if queries succeeded)
  if (!overview || !users) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>No Data Available</CardTitle>
            <CardDescription>Analytics data could not be loaded.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const getTierIcon = (tier: string) => {
    const tierLower = tier.toLowerCase();
    if (tierLower === 'basic') return <Sparkles className="h-4 w-4" />;
    if (tierLower === 'pro') return <Zap className="h-4 w-4" />;
    if (tierLower === 'unlimited') return <Infinity className="h-4 w-4" />;
    if (tierLower === 'trial') return <Crown className="h-4 w-4" />;
    return <Sparkles className="h-4 w-4" />;
  };

  const getStatusIcon = (status: string) => {
    if (status === 'active') return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    if (status === 'trial') return <Crown className="h-4 w-4 text-primary" />;
    if (status === 'past_due') return <AlertCircle className="h-4 w-4 text-yellow-500" />;
    return <XCircle className="h-4 w-4 text-muted-foreground" />;
  };

  const getStatusBadgeVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    if (status === 'active') return "default";
    if (status === 'trial') return "secondary";
    if (status === 'past_due') return "outline";
    return "destructive";
  };

  // Prepare chart data
  const signupsChartData = overview.signupsByDate.map(item => ({
    date: format(new Date(item.date), 'MMM dd'),
    signups: item.count,
  }));

  const tierChartData = overview.tierBreakdown.map(item => ({
    name: item.tier.charAt(0).toUpperCase() + item.tier.slice(1),
    value: item.count,
  }));

  const statusChartData = overview.statusBreakdown.map(item => ({
    name: item.status.charAt(0).toUpperCase() + item.status.slice(1).replace('_', ' '),
    value: item.count,
  }));

  const TIER_COLORS = ['#ff1493', '#ff00ff', '#ff69b4', '#9333ea']; // Added purple for trial tier
  const STATUS_COLORS = ['#10b981', '#ff1493', '#eab308', '#ef4444', '#6b7280'];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/5 py-12 px-4">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-4xl font-black mb-2" data-testid="heading-analytics">
            Analytics Dashboard
          </h1>
          <p className="text-muted-foreground">Track user sign-ups and subscription metrics</p>
        </div>

        {/* Key Metrics */}
        <div className="grid md:grid-cols-3 gap-6">
          <Card data-testid="card-total-users">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black" data-testid="text-total-users">
                {overview.totalUsers}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                All registered users
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-active-trials">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Trials</CardTitle>
              <Crown className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black" data-testid="text-active-trials">
                {overview.statusBreakdown.find(s => s.status === 'trial')?.count || 0}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Users on 3-day free trial
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-active-subscriptions">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Subscriptions</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black" data-testid="text-active-subscriptions">
                {overview.statusBreakdown.find(s => s.status === 'active')?.count || 0}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Paying customers
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Sign-ups Over Time */}
          <Card data-testid="card-signups-chart">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" />
                Sign-ups (Last 30 Days)
              </CardTitle>
              <CardDescription>Daily new user registrations</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={signupsChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="date" 
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '0.5rem',
                    }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="signups" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--primary))' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Tier Breakdown */}
          <Card data-testid="card-tier-breakdown">
            <CardHeader>
              <CardTitle>Subscription Tiers</CardTitle>
              <CardDescription>Distribution of user tiers</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={tierChartData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {tierChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={TIER_COLORS[index % TIER_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* User List Table */}
        <Card data-testid="card-users-table">
          <CardHeader>
            <CardTitle>All Users</CardTitle>
            <CardDescription>Complete list of registered users</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 font-semibold text-sm">Email</th>
                    <th className="text-left py-3 px-4 font-semibold text-sm">Name</th>
                    <th className="text-left py-3 px-4 font-semibold text-sm">Sign-up Date</th>
                    <th className="text-left py-3 px-4 font-semibold text-sm">Tier</th>
                    <th className="text-left py-3 px-4 font-semibold text-sm">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr 
                      key={user.id} 
                      className="border-b border-border/50 hover-elevate"
                      data-testid={`row-user-${user.id}`}
                    >
                      <td className="py-3 px-4 text-sm" data-testid={`text-email-${user.id}`}>
                        {user.email}
                      </td>
                      <td className="py-3 px-4 text-sm" data-testid={`text-name-${user.id}`}>
                        {user.firstName} {user.lastName}
                      </td>
                      <td className="py-3 px-4 text-sm text-muted-foreground" data-testid={`text-date-${user.id}`}>
                        {user.createdAt ? format(new Date(user.createdAt), 'MMM dd, yyyy') : 'N/A'}
                      </td>
                      <td className="py-3 px-4" data-testid={`badge-tier-${user.id}`}>
                        <Badge variant="outline" className="gap-1">
                          {getTierIcon(user.subscriptionTier || 'trial')}
                          {(user.subscriptionTier || 'trial').charAt(0).toUpperCase() + (user.subscriptionTier || 'trial').slice(1)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4" data-testid={`badge-status-${user.id}`}>
                        <Badge variant={getStatusBadgeVariant(user.subscriptionStatus || 'trial')} className="gap-1">
                          {getStatusIcon(user.subscriptionStatus || 'trial')}
                          {(user.subscriptionStatus || 'trial').charAt(0).toUpperCase() + 
                            (user.subscriptionStatus || 'trial').slice(1).replace('_', ' ')}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {users.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                No users found
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}