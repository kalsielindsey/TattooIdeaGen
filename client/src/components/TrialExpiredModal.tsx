import { useLocation } from "wouter";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { User } from "@shared/schema";

interface TrialExpiredModalProps {
  user: User | undefined;
}

// Helper function to check if trial has expired
function isTrialExpired(user: User | undefined): boolean {
  if (!user) return false;
  
  const now = new Date();
  return (
    user.subscriptionStatus === "trial" &&
    user.trialEndsAt !== null &&
    user.trialEndsAt !== undefined &&
    new Date(user.trialEndsAt) <= now
  );
}

export function TrialExpiredModal({ user }: TrialExpiredModalProps) {
  const [, setLocation] = useLocation();

  // Compute expiration state from live user data (no caching)
  const isExpired = isTrialExpired(user);

  const handleClose = () => {
    // Always redirect to pricing when user tries to close
    setLocation("/pricing");
  };

  // Controlled modal - opens when trial is expired, redirects on close
  return (
    <AlertDialog open={isExpired} onOpenChange={(open) => {
      if (!open) {
        handleClose();
      }
    }}>
      <AlertDialogContent 
        data-testid="modal-trial-expired"
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          handleClose();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Your 3-Day Trial Has Ended</AlertDialogTitle>
          <AlertDialogDescription>
            Thanks for trying our AI tattoo design generator! To continue creating unlimited designs,
            subscribe to our Premium plan for just $9.99/month.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button
            onClick={handleClose}
            data-testid="button-subscribe-now"
            className="w-full"
          >
            Subscribe Now
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Export helper for use in pages to conditionally disable interactions
export { isTrialExpired };
