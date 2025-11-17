import { useState, useCallback } from "react";
import { Upload, Loader2, Download, X, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiFormDataRequest } from "@/lib/queryClient";
import type { TattooGeneration } from "@shared/schema";

interface GeneratedImages {
  onSkinImageUrl: string;
  printImageUrl: string;
  stencilImageUrl: string;
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImages | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const { toast } = useToast();

  const generateMutation = useMutation({
    mutationFn: async ({ currentPrompt, currentFiles }: { currentPrompt: string; currentFiles: File[] }) => {
      const formData = new FormData();
      formData.append("prompt", currentPrompt);
      currentFiles.forEach((file) => {
        formData.append("referenceImages", file);
      });

      const response = await apiFormDataRequest("POST", "/api/generate-tattoo", formData);
      return response.json() as Promise<TattooGeneration>;
    },
    onSuccess: (data) => {
      setGeneratedImages({
        onSkinImageUrl: data.onSkinImageUrl,
        printImageUrl: data.printImageUrl,
        stencilImageUrl: data.stencilImageUrl,
      });
      toast({
        title: "Designs Generated!",
        description: "Your three tattoo variations are ready.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Generation Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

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
    generateMutation.mutate({ 
      currentPrompt: prompt.trim(), 
      currentFiles: referenceFiles 
    });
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

  return (
    <div className="min-h-screen bg-background">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />
        
        <div className="relative">
          <header className="border-b border-border/40">
            <div className="max-w-7xl mx-auto px-6 py-8">
              <div className="text-center">
                <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4" style={{ fontFamily: 'var(--font-serif)' }}>
                  AI Tattoo Design Generator
                </h1>
                <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                  Upload references, describe your vision, get three professional variations
                </p>
              </div>
            </div>
          </header>

          <main className="max-w-6xl mx-auto px-6 py-12">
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
                  placeholder="Describe your tattoo concept in detail... Include style preferences, symbolism, size, placement ideas, and any specific elements you want incorporated."
                  className="min-h-48 resize-none bg-card border-primary/30 focus:border-primary focus:shadow-[0_0_20px_rgba(255,20,147,0.2)] transition-all"
                  data-testid="textarea-prompt"
                />
                <div className="mt-2 text-sm text-muted-foreground text-right">
                  {prompt.length} characters
                </div>
              </div>
            </div>

            <div className="flex justify-center mb-16">
              <Button
                onClick={handleGenerate}
                disabled={!prompt.trim() || generateMutation.isPending}
                className="px-12 py-6 text-lg font-bold uppercase tracking-wide shadow-[0_0_30px_rgba(255,20,147,0.5)] hover:shadow-[0_0_40px_rgba(255,20,147,0.7)] transition-all disabled:opacity-50 disabled:shadow-none"
                style={{ fontFamily: 'var(--font-serif)' }}
                data-testid="button-generate"
              >
                {generateMutation.isPending ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Generating Designs...
                  </>
                ) : (
                  "Generate All Variations"
                )}
              </Button>
            </div>

            {generateMutation.isPending && (
              <div className="fixed inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50">
                <div className="text-center">
                  <div className="flex gap-2 justify-center mb-6">
                    <div className="w-3 h-3 bg-primary rounded-full animate-pulse" />
                    <div className="w-3 h-3 bg-primary rounded-full animate-pulse delay-75" />
                    <div className="w-3 h-3 bg-primary rounded-full animate-pulse delay-150" />
                  </div>
                  <p className="text-lg font-medium" style={{ fontFamily: 'var(--font-serif)' }}>
                    Generating your tattoo designs...
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    This may take up to 60 seconds
                  </p>
                </div>
              </div>
            )}

            {!generatedImages && !generateMutation.isPending && (
              <div className="max-w-7xl mx-auto">
                <div className="grid lg:grid-cols-3 gap-6">
                  {[
                    { title: "On Skin", desc: "Realistic body placement" },
                    { title: "Print Ready", desc: "Flat reference artwork" },
                    { title: "Stencil", desc: "Clean outline" },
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

            {generatedImages && (
              <div className="max-w-7xl mx-auto">
                <div className="grid lg:grid-cols-3 gap-6">
                  {[
                    { title: "On Skin", url: generatedImages.onSkinImageUrl, filename: "tattoo-on-skin.png" },
                    { title: "Print Ready", url: generatedImages.printImageUrl, filename: "tattoo-print.png" },
                    { title: "Stencil", url: generatedImages.stencilImageUrl, filename: "tattoo-stencil.png" },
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
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
