import { useState, useCallback } from "react";
import { Upload, Loader2, Download, X, ImagePlus, Check, Lock, CheckCircle2, RefreshCw, ChevronLeft, ChevronRight, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiFormDataRequest, apiRequest, queryClient } from "@/lib/queryClient";
import type { TattooGeneration } from "@shared/schema";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError, isForbiddenError } from "@/lib/authUtils";
import { TrialExpiredModal, isTrialExpired } from "@/components/TrialExpiredModal";

// Type for a batch of 3 options
interface OptionBatch {
  id: string;
  option1: string;
  option2: string;
  option3: string;
  timestamp: number;
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  
  // Two-step workflow state with support for multiple batches
  const [initialGeneration, setInitialGeneration] = useState<TattooGeneration | null>(null);
  const [optionBatches, setOptionBatches] = useState<OptionBatch[]>([]);
  const [currentBatchIndex, setCurrentBatchIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [finalResult, setFinalResult] = useState<TattooGeneration | null>(null);
  
  const { toast } = useToast();
  const { user, isLoading: isAuthLoading, isAuthenticated } = useAuth();

  // Step 1: Generate initial 3 on-skin variations
  const initialGenerationMutation = useMutation({
    mutationFn: async ({ currentPrompt, currentFiles }: { currentPrompt: string; currentFiles: File[] }) => {
      const formData = new FormData();
      formData.append("prompt", currentPrompt);
      currentFiles.forEach((file) => {
        formData.append("referenceImages", file);
      });

      const response = await apiFormDataRequest("POST", "/api/generate-initial", formData);
      return response.json() as Promise<TattooGeneration>;
    },
    onSuccess: (data) => {
      setInitialGeneration(data);
      
      // Add this batch to the list
      const newBatch: OptionBatch = {
        id: data.id,
        option1: data.onSkinOption1,
        option2: data.onSkinOption2,
        option3: data.onSkinOption3,
        timestamp: Date.now(),
      };
      setOptionBatches([newBatch]);
      setCurrentBatchIndex(0);
      
      toast({
        title: "Variations Ready!",
        description: "Choose your favorite on-skin design or regenerate for new options.",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Please Log In",
          description: "You need to be logged in to generate designs.",
          variant: "destructive",
        });
        setTimeout(() => window.location.href = "/api/login", 2000);
        return;
      }
      if (isForbiddenError(error)) {
        // Refetch user data to sync frontend with backend
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
        toast({
          title: "Subscription Required",
          description: "Please subscribe to generate tattoo designs.",
          variant: "destructive",
        });
        setTimeout(() => window.location.href = "/pricing", 2000);
        return;
      }
      toast({
        title: "Generation Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Step 2: Complete generation with print and stencil after selection
  const completeGenerationMutation = useMutation({
    mutationFn: async ({ generationId, option }: { generationId: string; option: string }) => {
      const response = await apiRequest("POST", `/api/complete-generation/${generationId}`, {
        selectedOption: option,
      });
      return response.json() as Promise<TattooGeneration>;
    },
    onSuccess: (data) => {
      setFinalResult(data);
      toast({
        title: "Complete!",
        description: "Your tattoo designs are ready to download.",
      });
    },
    onError: (error: Error) => {
      // Clear selection so user can retry
      setSelectedOption(null);
      if (isUnauthorizedError(error)) {
        toast({
          title: "Please Log In",
          description: "You need to be logged in to complete generation.",
          variant: "destructive",
        });
        setTimeout(() => window.location.href = "/api/login", 2000);
        return;
      }
      if (isForbiddenError(error)) {
        // Refetch user data to sync frontend with backend
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
        toast({
          title: "Subscription Required",
          description: "Please subscribe to complete tattoo designs.",
          variant: "destructive",
        });
        setTimeout(() => window.location.href = "/pricing", 2000);
        return;
      }
      toast({
        title: "Completion Failed",
        description: `${error.message}. Please select an option again to retry.`,
        variant: "destructive",
      });
    },
  });

  // Enhance user's prompt with AI
  const enhancePromptMutation = useMutation({
    mutationFn: async (userPrompt: string) => {
      const response = await apiRequest("POST", "/api/enhance-prompt", {
        prompt: userPrompt,
      });
      return response.json() as Promise<{ enhanced: string }>;
    },
    onSuccess: (data) => {
      setPrompt(data.enhanced);
      toast({
        title: "Prompt Enhanced!",
        description: "Your concept has been refined with professional details. You can still edit it.",
      });
    },
    onError: (error: Error) => {
      if (isForbiddenError(error)) {
        // Refetch user data to sync frontend with backend
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
        toast({
          title: "Subscription Required",
          description: "Please subscribe to enhance prompts.",
          variant: "destructive",
        });
        setTimeout(() => window.location.href = "/pricing", 2000);
        return;
      }
      toast({
        title: "Enhancement Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleEnhancePrompt = () => {
    // Block if trial is expired
    if (isTrialExpired(user)) {
      return;
    }
    
    if (!prompt.trim() || prompt.trim().length < 3) {
      toast({
        title: "Nothing to Enhance",
        description: "Please write a basic concept first (at least 3 characters).",
        variant: "destructive",
      });
      return;
    }
    enhancePromptMutation.mutate(prompt.trim());
  };

  // Regenerate: Generate new batch of 3 options
  const regenerateOptionsMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      formData.append("prompt", prompt.trim());
      referenceFiles.forEach((file) => {
        formData.append("referenceImages", file);
      });

      const response = await apiFormDataRequest("POST", "/api/generate-initial", formData);
      return response.json() as Promise<TattooGeneration>;
    },
    onSuccess: (data) => {
      // Add new batch to the list
      const newBatch: OptionBatch = {
        id: data.id,
        option1: data.onSkinOption1,
        option2: data.onSkinOption2,
        option3: data.onSkinOption3,
        timestamp: Date.now(),
      };
      setOptionBatches(prev => [...prev, newBatch]);
      setCurrentBatchIndex(prev => prev + 1);
      
      toast({
        title: "New Variations Generated!",
        description: "Browse between batches to compare options.",
      });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Please Log In",
          description: "You need to be logged in to regenerate designs.",
          variant: "destructive",
        });
        setTimeout(() => window.location.href = "/api/login", 2000);
        return;
      }
      if (isForbiddenError(error)) {
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
        toast({
          title: "Subscription Required",
          description: "Please subscribe to regenerate designs.",
          variant: "destructive",
        });
        setTimeout(() => window.location.href = "/pricing", 2000);
        return;
      }
      toast({
        title: "Regeneration Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleRegenerateOptions = () => {
    // Block if trial is expired
    if (isTrialExpired(user)) {
      return;
    }
    
    if (!prompt.trim()) {
      toast({
        title: "Cannot Regenerate",
        description: "Original prompt is missing.",
        variant: "destructive",
      });
      return;
    }
    regenerateOptionsMutation.mutate();
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files).filter((file) =>
      file.type.startsWith("image/")
    );

    if (files.length > 0) {
      addFiles(files);
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    addFiles(files);
  };

  const addFiles = (files: File[]) => {
    setReferenceFiles((prevFiles) => [...prevFiles, ...files]);
    
    const newUrls = files.map((file) => URL.createObjectURL(file));
    setPreviewUrls((prevUrls) => [...prevUrls, ...newUrls]);
  };

  const removeFile = (index: number) => {
    setPreviewUrls((prevUrls) => {
      URL.revokeObjectURL(prevUrls[index]);
      return prevUrls.filter((_, i) => i !== index);
    });
    setReferenceFiles((prevFiles) => prevFiles.filter((_, i) => i !== index));
  };

  const handleGenerate = () => {
    // Block if trial is expired
    if (isTrialExpired(user)) {
      return;
    }
    
    if (!prompt.trim()) {
      toast({
        title: "Missing Prompt",
        description: "Please describe your tattoo concept.",
        variant: "destructive",
      });
      return;
    }
    if (prompt.trim().length < 10) {
      toast({
        title: "Prompt Too Short",
        description: "Please provide a more detailed description (at least 10 characters).",
        variant: "destructive",
      });
      return;
    }
    
    // Reset state for new generation
    setInitialGeneration(null);
    setOptionBatches([]);
    setCurrentBatchIndex(0);
    setSelectedOption(null);
    setFinalResult(null);
    
    initialGenerationMutation.mutate({ 
      currentPrompt: prompt.trim(), 
      currentFiles: referenceFiles 
    });
  };

  const handleSelectOption = (option: string) => {
    // Block if trial is expired
    if (isTrialExpired(user)) {
      return;
    }
    
    setSelectedOption(option);
    // Use the generation ID from the current batch
    const currentBatch = optionBatches[currentBatchIndex];
    if (currentBatch) {
      completeGenerationMutation.mutate({
        generationId: currentBatch.id,
        option: option,
      });
    }
  };

  const downloadImage = async (url: string, filename: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      toast({
        title: "Download Failed",
        description: "Could not download the image.",
        variant: "destructive",
      });
    }
  };

  const handleEditPrompt = () => {
    // Clear generation results but keep prompt and reference files
    setInitialGeneration(null);
    setOptionBatches([]);
    setCurrentBatchIndex(0);
    setSelectedOption(null);
    setFinalResult(null);
    // Keep prompt and referenceFiles/previewUrls so user can edit them
  };

  const handleStartOver = () => {
    setInitialGeneration(null);
    setOptionBatches([]);
    setCurrentBatchIndex(0);
    setSelectedOption(null);
    setFinalResult(null);
    setPrompt("");
    setReferenceFiles([]);
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    setPreviewUrls([]);
  };

  // Owner accounts with unlimited access
  const UNLIMITED_ACCESS_EMAILS = [
    'kalsietattoos@gmail.com',
    'kalsie.lindsey@gmail.com',
  ];

  // Check if user has active access (subscription, trial, or owner account)
  const now = new Date();
  const isOwnerAccount = user?.email && UNLIMITED_ACCESS_EMAILS.includes(user.email.toLowerCase());
  const hasActiveAccess = user && (
    isOwnerAccount ||
    user.subscriptionStatus === "active" ||
    (user.subscriptionStatus === "past_due" && user.subscriptionEndsAt && new Date(user.subscriptionEndsAt) > now) ||
    (user.subscriptionStatus === "trial" && user.trialEndsAt && new Date(user.trialEndsAt) > now)
  );

  return (
    <div className="min-h-screen bg-background">
      <TrialExpiredModal user={user} />
      <AppHeader />
      
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />
        
        <div className="relative">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="text-center">
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4" style={{ fontFamily: 'var(--font-serif)' }} data-testid="heading-main">
                AI Tattoo Design Generator
              </h1>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto" data-testid="text-subtitle">
                {!initialGeneration && "Upload references, describe your vision, choose your favorite"}
                {initialGeneration && !finalResult && "Select your favorite on-skin design"}
                {finalResult && "Download your complete tattoo design set"}
              </p>
            </div>
          </div>

          <main className="max-w-6xl mx-auto px-6 py-12">
            {/* How It Works Section - Only show if no generation started */}
            {!initialGeneration && (
              <div className="mb-16">
                <h2 className="text-2xl font-bold text-center mb-8" style={{ fontFamily: 'var(--font-serif)' }}>
                  How It Works
                </h2>
                <div className="grid md:grid-cols-5 gap-6 max-w-5xl mx-auto">
                  <div className="text-center">
                    <div className="w-12 h-12 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center mx-auto mb-3">
                      <span className="text-lg font-bold text-primary">1</span>
                    </div>
                    <h3 className="font-semibold mb-2 text-sm">Upload your reference photos</h3>
                    <p className="text-xs text-muted-foreground">Add any images that show the style, elements, or vibe you want in your tattoo design.</p>
                  </div>
                  <div className="text-center">
                    <div className="w-12 h-12 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center mx-auto mb-3">
                      <span className="text-lg font-bold text-primary">2</span>
                    </div>
                    <h3 className="font-semibold mb-2 text-sm">Describe your concept</h3>
                    <p className="text-xs text-muted-foreground">Share the details—style preferences, symbolism, placement ideas, colors, or anything specific you want included.</p>
                  </div>
                  <div className="text-center">
                    <div className="w-12 h-12 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center mx-auto mb-3">
                      <span className="text-lg font-bold text-primary">3</span>
                    </div>
                    <h3 className="font-semibold mb-2 text-sm">Click "Generate Design"</h3>
                    <p className="text-xs text-muted-foreground">The app will create three design options based on your references and concept.</p>
                  </div>
                  <div className="text-center">
                    <div className="w-12 h-12 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center mx-auto mb-3">
                      <span className="text-lg font-bold text-primary">4</span>
                    </div>
                    <h3 className="font-semibold mb-2 text-sm">Choose your favorite</h3>
                    <p className="text-xs text-muted-foreground">Select the design that fits your vision best.</p>
                  </div>
                  <div className="text-center">
                    <div className="w-12 h-12 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center mx-auto mb-3">
                      <span className="text-lg font-bold text-primary">5</span>
                    </div>
                    <h3 className="font-semibold mb-2 text-sm">Get the final result</h3>
                    <p className="text-xs text-muted-foreground">After choosing your favorite option, the app will produce a polished, high-resolution final design for you.</p>
                  </div>
                </div>
              </div>
            )}

            {/* Input Form - Only show if no generation started */}
            {!initialGeneration && (
              <>
                <div className="grid lg:grid-cols-2 gap-8 mb-16">
                  <div>
                    <label className="block text-sm font-medium mb-4 uppercase tracking-wide" style={{ fontFamily: 'var(--font-serif)' }}>
                      Reference Photos
                    </label>
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      className={`relative border-2 border-dashed rounded-xl min-h-64 flex flex-col items-center justify-center p-8 transition-all ${
                        isDragging
                          ? "border-primary bg-primary/5 shadow-[0_0_30px_rgba(255,20,147,0.3)]"
                          : "border-primary/30 hover-elevate"
                      }`}
                      data-testid="upload-zone"
                    >
                      <input
                        type="file"
                        id="file-upload"
                        multiple
                        accept="image/*"
                        onChange={handleFileSelect}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        data-testid="input-file-upload"
                      />
                      <Upload className="w-16 h-16 text-primary mb-4" />
                      <p className="text-base font-medium mb-2">
                        Drag photos here or click to browse
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Upload reference images for your tattoo design
                      </p>
                    </div>

                    {previewUrls.length > 0 && (
                      <div className="mt-6 grid grid-cols-4 gap-4">
                        {previewUrls.map((url, index) => (
                          <div key={index} className="relative group">
                            <img
                              src={url}
                              alt={`Reference ${index + 1}`}
                              className="w-full aspect-square object-cover rounded-md"
                              data-testid={`preview-image-${index}`}
                            />
                            <button
                              onClick={() => removeFile(index)}
                              className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover-elevate"
                              data-testid={`button-remove-${index}`}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="prompt" className="block text-sm font-medium mb-4 uppercase tracking-wide" style={{ fontFamily: 'var(--font-serif)' }}>
                      Your Concept
                    </label>
                    <Textarea
                      id="prompt"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="Describe your tattoo concept in detail… Include style preferences, symbolism, size, placement ideas, and any specific elements you want incorporated."
                      className="min-h-48 resize-none bg-card border-primary/30 focus:border-primary focus:shadow-[0_0_20px_rgba(255,20,147,0.2)] transition-all"
                      data-testid="textarea-prompt"
                    />
                    <div className="mt-2 flex items-center justify-between">
                      <Button
                        onClick={handleEnhancePrompt}
                        disabled={!prompt.trim() || prompt.trim().length < 3 || enhancePromptMutation.isPending}
                        variant="outline"
                        size="sm"
                        className="text-xs"
                        data-testid="button-enhance-prompt"
                      >
                        {enhancePromptMutation.isPending ? (
                          <>
                            <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                            Enhancing...
                          </>
                        ) : (
                          "✨ Enhance My Prompt"
                        )}
                      </Button>
                      <span className="text-sm text-muted-foreground">
                        {prompt.length} characters
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-4 mb-16">
                  {!isAuthenticated ? (
                    <>
                      <p className="text-sm text-muted-foreground flex items-center gap-2" data-testid="text-login-required">
                        <Lock className="h-4 w-4" />
                        Please log in to generate designs
                      </p>
                      <Button
                        onClick={() => window.location.href = "/api/login"}
                        className="px-12 py-6 text-lg font-bold uppercase tracking-wide"
                        style={{ fontFamily: 'var(--font-serif)' }}
                        data-testid="button-login-to-generate"
                      >
                        Log In to Generate
                      </Button>
                    </>
                  ) : !hasActiveAccess ? (
                    <>
                      <p className="text-sm text-muted-foreground flex items-center gap-2" data-testid="text-subscription-required">
                        <Lock className="h-4 w-4" />
                        Subscription required to generate designs
                      </p>
                      <Button
                        onClick={() => window.location.href = "/pricing"}
                        className="px-12 py-6 text-lg font-bold uppercase tracking-wide"
                        style={{ fontFamily: 'var(--font-serif)' }}
                        data-testid="button-subscribe-to-generate"
                      >
                        Start Free Trial
                      </Button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground mb-3 flex items-center gap-2" data-testid="text-unlimited-access">
                        <CheckCircle2 className="h-4 w-4 text-primary" />
                        Premium (Unlimited) - Create as many designs as you want
                      </p>
                      <Button
                        onClick={handleGenerate}
                        disabled={!prompt.trim() || initialGenerationMutation.isPending}
                        className="px-12 py-6 text-lg font-bold uppercase tracking-wide shadow-[0_0_30px_rgba(255,20,147,0.5)] hover:shadow-[0_0_40px_rgba(255,20,147,0.7)] transition-all disabled:opacity-50 disabled:shadow-none"
                        style={{ fontFamily: 'var(--font-serif)' }}
                        data-testid="button-generate"
                      >
                        {initialGenerationMutation.isPending ? (
                          <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Generating Variations...
                          </>
                        ) : (
                          "Generate On-Skin Options"
                        )}
                      </Button>
                    </>
                  )}
                </div>
              </>
            )}

            {/* Loading overlay */}
            {(initialGenerationMutation.isPending || completeGenerationMutation.isPending || regenerateOptionsMutation.isPending) && (
              <div className="fixed inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50">
                <div className="text-center">
                  <div className="flex gap-2 justify-center mb-6">
                    <div className="w-3 h-3 bg-primary rounded-full animate-pulse" />
                    <div className="w-3 h-3 bg-primary rounded-full animate-pulse delay-75" />
                    <div className="w-3 h-3 bg-primary rounded-full animate-pulse delay-150" />
                  </div>
                  <p className="text-lg font-medium" style={{ fontFamily: 'var(--font-serif)' }}>
                    {initialGenerationMutation.isPending && "Generating on-skin variations..."}
                    {regenerateOptionsMutation.isPending && "Generating new batch of variations..."}
                    {completeGenerationMutation.isPending && "Creating print and stencil versions..."}
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    This may take up to 60 seconds
                  </p>
                </div>
              </div>
            )}

            {/* Step 1: Show 3 on-skin options for selection */}
            {initialGeneration && !finalResult && optionBatches.length > 0 && (() => {
              const currentBatch = optionBatches[currentBatchIndex];
              if (!currentBatch) return null;
              
              const currentOptions = [
                { option: "1", url: currentBatch.option1 },
                { option: "2", url: currentBatch.option2 },
                { option: "3", url: currentBatch.option3 },
              ];
              
              return (
                <div className="max-w-7xl mx-auto">
                  <div className="text-center mb-8">
                    <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: 'var(--font-serif)' }}>
                      Choose Your Favorite Design
                    </h2>
                    <p className="text-muted-foreground">
                      Click on the design you like best to generate print-ready and stencil versions
                    </p>
                    
                    {/* Batch navigation */}
                    {optionBatches.length > 1 && (
                      <div className="flex items-center justify-center gap-4 mt-4">
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setCurrentBatchIndex(prev => Math.max(0, prev - 1))}
                          disabled={currentBatchIndex === 0}
                          data-testid="button-batch-prev"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </Button>
                        <p className="text-sm text-muted-foreground">
                          Batch {currentBatchIndex + 1} of {optionBatches.length}
                        </p>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setCurrentBatchIndex(prev => Math.min(optionBatches.length - 1, prev + 1))}
                          disabled={currentBatchIndex === optionBatches.length - 1}
                          data-testid="button-batch-next"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="grid lg:grid-cols-3 gap-6 mb-8">
                    {currentOptions.map((item, index) => (
                      <Card 
                        key={index} 
                        className={`overflow-hidden cursor-pointer transition-all ${
                          selectedOption === item.option 
                            ? "ring-4 ring-primary shadow-[0_0_30px_rgba(255,20,147,0.5)]" 
                            : "hover-elevate hover:scale-[1.02]"
                        }`}
                        onClick={() => !selectedOption && handleSelectOption(item.option)}
                        data-testid={`option-card-${index}`}
                      >
                        <div className="relative aspect-square">
                          <img
                            src={item.url}
                            alt={`On-skin option ${item.option}`}
                            className="w-full h-full object-cover"
                            data-testid={`option-image-${index}`}
                          />
                          {selectedOption === item.option && (
                            <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                              <div className="bg-primary rounded-full p-4">
                                <Check className="w-8 h-8 text-primary-foreground" />
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="bg-card p-4 text-center">
                          <p className="text-sm font-semibold uppercase tracking-wide" style={{ fontFamily: 'var(--font-serif)' }}>
                            Option {item.option}
                          </p>
                        </div>
                      </Card>
                    ))}
                  </div>

                  <div className="flex flex-wrap justify-center gap-4">
                    <Button
                      onClick={handleRegenerateOptions}
                      variant="default"
                      className="px-8"
                      disabled={selectedOption !== null || regenerateOptionsMutation.isPending}
                      data-testid="button-regenerate"
                    >
                      {regenerateOptionsMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Regenerating...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2" />
                          Regenerate Options
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={handleEditPrompt}
                      variant="outline"
                      className="px-8"
                      disabled={selectedOption !== null}
                      data-testid="button-edit-prompt"
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      Edit Prompt
                    </Button>
                    <Button
                      onClick={handleStartOver}
                      variant="outline"
                      className="px-8"
                      data-testid="button-start-over"
                    >
                      Start Over
                    </Button>
                  </div>
                </div>
              );
            })()}

            {/* Step 2: Show final result with all 3 variations */}
            {finalResult && (
              <div className="max-w-7xl mx-auto">
                <div className="text-center mb-8">
                  <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: 'var(--font-serif)' }}>
                    Your Complete Tattoo Design Set
                  </h2>
                  <p className="text-muted-foreground">
                    Download all three variations for your tattoo artist
                  </p>
                </div>

                <div className="grid lg:grid-cols-3 gap-6 mb-8">
                  {[
                    { 
                      title: "On Skin", 
                      url: finalResult.selectedOption === "1" 
                        ? finalResult.onSkinOption1 
                        : finalResult.selectedOption === "2" 
                        ? finalResult.onSkinOption2 
                        : finalResult.onSkinOption3,
                      filename: "tattoo-on-skin.png" 
                    },
                    { title: "Print Ready", url: finalResult.printImageUrl!, filename: "tattoo-print.png" },
                    { title: "Stencil", url: finalResult.stencilImageUrl!, filename: "tattoo-stencil.png" },
                  ].map((item, index) => (
                    <Card key={index} className="overflow-hidden group hover-elevate transition-transform hover:scale-[1.02]" data-testid={`result-card-${index}`}>
                      <div className="relative aspect-square">
                        <img
                          src={item.url}
                          alt={`Tattoo design - ${item.title}`}
                          className="w-full h-full object-cover"
                          data-testid={`image-${index}`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 bg-black/80 backdrop-blur-md p-4 flex items-center justify-between">
                        <div>
                          <p 
                            className="text-xs uppercase tracking-wide font-semibold" 
                            style={{ fontFamily: 'var(--font-serif)' }}
                            data-testid={`label-variation-${index}`}
                          >
                            {item.title}
                          </p>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => downloadImage(item.url, item.filename)}
                          className="hover:text-primary transition-colors"
                          aria-label={`Download ${item.title}`}
                          data-testid={`button-download-${index}`}
                        >
                          <Download className="w-5 h-5" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>

                <div className="flex justify-center">
                  <Button
                    onClick={handleStartOver}
                    variant="outline"
                    className="px-8"
                    data-testid="button-start-over-final"
                  >
                    Create New Design
                  </Button>
                </div>
              </div>
            )}

            {/* Placeholder - Show when no generation and not loading */}
            {!initialGeneration && !initialGenerationMutation.isPending && (
              <div className="max-w-7xl mx-auto">
                <div className="grid lg:grid-cols-3 gap-6">
                  {[
                    { title: "Option 1", desc: "On-skin variation" },
                    { title: "Option 2", desc: "On-skin variation" },
                    { title: "Option 3", desc: "On-skin variation" },
                  ].map((item, index) => (
                    <Card key={index} className="p-8 text-center bg-card/50" data-testid={`placeholder-${index}`}>
                      <div className="aspect-square bg-muted/20 rounded-md mb-4 flex items-center justify-center">
                        <ImagePlus className="w-16 h-16 text-muted-foreground/30" />
                      </div>
                      <p className="text-xs uppercase tracking-wide font-semibold mb-1" style={{ fontFamily: 'var(--font-serif)' }}>
                        {item.title}
                      </p>
                      <p className="text-sm text-muted-foreground">{item.desc}</p>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
