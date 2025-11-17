import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { generateTattooRequestSchema } from "@shared/schema";
import { analyzeReferenceImages, generateTattooImage } from "./openai";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  app.post("/api/generate-tattoo", upload.array("referenceImages", 10), async (req, res) => {
    try {
      const { prompt } = req.body;

      if (!prompt || typeof prompt !== "string" || prompt.trim().length < 10) {
        return res.status(400).json({ 
          message: "Please provide a detailed description (at least 10 characters)" 
        });
      }

      const files = req.files as Express.Multer.File[] | undefined;
      const base64Images: string[] = [];

      if (files && files.length > 0) {
        for (const file of files) {
          const base64 = file.buffer.toString("base64");
          base64Images.push(base64);
        }
      }

      let enhancedPrompt = prompt;

      if (base64Images.length > 0) {
        console.log(`Analyzing ${base64Images.length} reference images with GPT-5...`);
        enhancedPrompt = await analyzeReferenceImages(prompt, base64Images);
        console.log("Enhanced prompt created from reference analysis");
      }

      console.log("Generating three tattoo variations with DALL-E 3...");
      
      const [onSkinImageUrl, printImageUrl, stencilImageUrl] = await Promise.all([
        generateTattooImage(enhancedPrompt, "on-skin"),
        generateTattooImage(enhancedPrompt, "print"),
        generateTattooImage(enhancedPrompt, "stencil"),
      ]);

      console.log("All three variations generated successfully");

      const tattooGeneration = await storage.createTattooGeneration({
        prompt,
        enhancedPrompt,
        onSkinImageUrl,
        printImageUrl,
        stencilImageUrl,
      });

      res.json(tattooGeneration);
    } catch (error) {
      console.error("Error generating tattoo:", error);
      
      if (error instanceof Error) {
        if (error.message.includes("API key")) {
          return res.status(500).json({ 
            message: "OpenAI API key issue. Please check your API key configuration." 
          });
        }
        if (error.message.includes("quota") || error.message.includes("rate limit")) {
          return res.status(429).json({ 
            message: "OpenAI rate limit exceeded. Please try again in a few moments." 
          });
        }
        if (error.message.includes("variation")) {
          return res.status(500).json({ 
            message: `Image generation failed: ${error.message}` 
          });
        }
        return res.status(500).json({ message: error.message });
      }
      
      res.status(500).json({ message: "Failed to generate tattoo designs. Please try again." });
    }
  });

  app.get("/api/generations", async (req, res) => {
    try {
      const generations = await storage.getAllTattooGenerations();
      res.json(generations);
    } catch (error) {
      console.error("Error fetching generations:", error);
      res.status(500).json({ message: "Failed to fetch generations" });
    }
  });

  app.get("/api/generations/:id", async (req, res) => {
    try {
      const generation = await storage.getTattooGeneration(req.params.id);
      if (!generation) {
        return res.status(404).json({ message: "Generation not found" });
      }
      res.json(generation);
    } catch (error) {
      console.error("Error fetching generation:", error);
      res.status(500).json({ message: "Failed to fetch generation" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
