import { GoogleGenAI, Modality } from "@google/genai";

// This is using Replit's AI Integrations service, which provides Gemini-compatible API access without requiring your own Gemini API key.
const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

export async function enhancePrompt(userPrompt: string): Promise<string> {
  try {
    const enhancementInstruction = `You are a professional tattoo artist consultant. A client has provided this initial concept:

"${userPrompt}"

Rewrite and enhance this description to be more detailed and optimized for AI tattoo design generation. Include:
- Specific style details (traditional, neo-traditional, minimalist, geometric, watercolor, etc.)
- Technical elements (line weight, shading style, color palette)
- Composition and placement suggestions
- Symbolism and meaning (if implied)
- Size and scale considerations

Keep the client's original vision but make it more precise and comprehensive. Write in a clear, descriptive paragraph format. Do not ask questions - make reasonable assumptions based on the original concept.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: enhancementInstruction }] }],
    });

    const enhancedText = response.text?.trim();
    return enhancedText && enhancedText.length > 0 ? enhancedText : userPrompt;
  } catch (error) {
    console.error("Error enhancing prompt:", error);
    return userPrompt;
  }
}

export async function analyzeReferenceImages(
  prompt: string,
  base64Images: string[]
): Promise<string> {
  try {
    const parts: any[] = [
      {
        text: `You are a professional tattoo artist consultant. Based on the following concept and reference images, create a detailed tattoo design description:\n\n${prompt}`,
      },
    ];

    // Add all reference images
    for (const image of base64Images) {
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: image,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts }],
    });

    return response.text || prompt;
  } catch (error) {
    console.error("Error analyzing reference images:", error);
    return prompt;
  }
}

export async function generateTattooImage(
  prompt: string,
  variation: "on-skin" | "print" | "stencil",
  styleVariant?: number
): Promise<string> {
  let enhancedPrompt = "";

  switch (variation) {
    case "on-skin":
      // Create 3 dramatically different COMPOSITION variations (40%+ difference in layout)
      const compositionVariants = [
        // Composition 1: Flowing cascade arrangement - vertical, trailing elements
        "CASCADING FLOW COMPOSITION: Design arranged in a flowing vertical cascade that trails naturally along the body. Elements stack and flow in one clear direction (top to bottom or diagonal sweep). Use elongated proportions with trailing elements like vines, ribbons, or organic extensions. The silhouette should be tall and narrow, perfect for sleeve, forearm, or spine placement. DO NOT use circular or centered layouts.",
        
        // Composition 2: Centered medallion/wreath - circular, symmetrical focal point
        "CENTERED MEDALLION COMPOSITION: Design arranged as a circular or radially symmetric focal point. Elements wrap around a central core forming a medallion, mandala, or wreath shape. Use balanced symmetry with elements radiating outward from center. The silhouette should be round or oval, perfect for shoulder, chest, or thigh placement. DO NOT use linear cascading or scattered layouts.",
        
        // Composition 3: Asymmetrical cluster - off-center, dynamic grouping
        "ASYMMETRICAL CLUSTER COMPOSITION: Design arranged as a dynamic off-center grouping with scattered supporting elements. Main focal point positioned to one side with smaller elements trailing or floating nearby. Use intentional imbalance for visual interest. The silhouette should be irregular and organic, perfect for ribs, hip, or creative placement. DO NOT use centered or symmetrical layouts."
      ];
      const compositionDirection = styleVariant !== undefined && styleVariant < 3 
        ? compositionVariants[styleVariant] 
        : compositionVariants[0];
      
      enhancedPrompt = `IMPORTANT: Create a COMPLETELY DIFFERENT design layout from other options. ${compositionDirection}. This composition must be at least 40% different in arrangement, element placement, and overall silhouette from alternatives. Beautiful detailed tattoo artwork with rich colors and professional quality. Realistic human skin with accurate lighting, skin texture, and natural body placement. Design concept: ${prompt}`;
      break;
    case "print":
      enhancedPrompt = `A complete flat tattoo design artwork on clean pure white background, centered, print-ready, NO shadows, NO skin, NO perspective distortion. The FULL design shown straight-on with ALL edges visible and complete. Highly detailed vibrant colors, professional illustration style perfect for reference sheets. This must be the complete artwork as if drawn flat, not as it appears on curved skin. ${prompt}`;
      break;
    case "stencil":
      enhancedPrompt = `A complete flat tattoo stencil outline on pure white background, shown straight-on with ALL edges visible. Clean crisp black lines with proper line hierarchy, preserved negative space, NO shading, NO gradients, NO perspective distortion from curved surfaces. Clear bold lines suitable for professional tattoo stencil. The outline must be flat and complete as if drawn on paper, not curved on skin. ${prompt}`;
      break;
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: [{ role: "user", parts: [{ text: enhancedPrompt }] }],
      config: {
        responseModalities: [Modality.TEXT, Modality.IMAGE],
      },
    });

    const candidate = response.candidates?.[0];
    const imagePart = candidate?.content?.parts?.find((part: any) => part.inlineData);
    
    if (!imagePart?.inlineData?.data) {
      throw new Error("No image data in response");
    }

    const mimeType = imagePart.inlineData.mimeType || "image/png";
    return `data:${mimeType};base64,${imagePart.inlineData.data}`;
  } catch (error) {
    console.error(`Error generating ${variation} image:`, error);
    throw new Error(`Failed to generate ${variation} variation`);
  }
}

export async function generateFlatVersion(
  selectedImageDataUrl: string,
  originalPrompt: string,
  format: "print" | "stencil"
): Promise<string> {
  // Validate that we have a proper data URL for the selected on-skin image
  if (!selectedImageDataUrl || !selectedImageDataUrl.startsWith("data:")) {
    throw new Error("Invalid image data: expected base64 data URL");
  }

  const parts = selectedImageDataUrl.split(",");
  if (parts.length !== 2) {
    throw new Error("Invalid data URL format");
  }

  const base64Data = parts[1];
  if (!base64Data || base64Data.length === 0) {
    throw new Error("No image data found in data URL");
  }

  const mimeTypeMatch = selectedImageDataUrl.match(/data:([^;]+);/);
  const mimeType = mimeTypeMatch?.[1] || "image/png";

  console.log(`Generating flat ${format} version from on-skin reference`);

  let instructionPrompt = "";
  
  if (format === "print") {
    instructionPrompt = `Look at this tattoo design shown on skin, and recreate it as a COMPLETE FLAT artwork suitable for printing and reference.

The on-skin image shows the design with perspective/curve distortion. You must:
1. Analyze the core design elements visible in the on-skin image
2. Reconstruct the design as a complete, flat composition with ALL edges/sides visible
3. Add any parts that are hidden or cut off due to body curvature
4. Place the COMPLETE design centered on pure white background
5. Maintain the same artistic style, colors, and details from the reference
6. Ensure the design is symmetrical and complete if the on-skin version shows only partial view
7. NO skin, NO shadows, NO perspective distortion - perfectly flat as if drawn on paper
8. High resolution, print-ready quality

Original concept: ${originalPrompt}

This is for tattoo artists to use as a reference sheet, so it must show the COMPLETE flat design.`;
  } else {
    instructionPrompt = `Look at this tattoo design shown on skin, and create a COMPLETE FLAT black line stencil outline.

The on-skin image shows the design with perspective/curve distortion. You must:
1. Analyze the core design shapes and lines in the on-skin image
2. Recreate the outline as a complete, flat drawing with ALL edges/sides visible
3. Add any outline parts that are hidden or cut off due to body curvature
4. Convert to pure black outlines on white background - NO shading, NO gradients
5. Ensure outlines are straight and flat, not curved to match body contours
6. Make the design symmetrical and complete if the on-skin version shows only partial view
7. Clean, bold lines suitable for tattoo stencil transfer
8. The stencil must be flat as if drawn on paper, NOT following body curves

Original concept: ${originalPrompt}

This stencil will be used for tattoo transfer, so it must show the COMPLETE flat outline.`;
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: [
        {
          role: "user",
          parts: [
            { text: instructionPrompt },
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: [Modality.TEXT, Modality.IMAGE],
      },
    });

    const candidate = response.candidates?.[0];
    const imagePart = candidate?.content?.parts?.find((part: any) => part.inlineData);
    
    if (!imagePart?.inlineData?.data) {
      throw new Error("No image data in response");
    }

    const outputMimeType = imagePart.inlineData.mimeType || "image/png";
    return `data:${outputMimeType};base64,${imagePart.inlineData.data}`;
  } catch (error) {
    console.error(`Error generating flat ${format} version:`, error);
    throw new Error(`Failed to generate ${format} version`);
  }
}
