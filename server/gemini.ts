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
  variation: "on-skin" | "print" | "stencil"
): Promise<string> {
  let enhancedPrompt = "";

  switch (variation) {
    case "on-skin":
      enhancedPrompt = `A fully rendered, high-detail, full-color tattoo artwork placed on realistic human skin with accurate lighting, skin texture, and natural body placement showing how the tattoo flows with anatomy. Professional photography quality. ${prompt}`;
      break;
    case "print":
      enhancedPrompt = `A flat, standalone tattoo artwork on a clean pure white background, centered, print-ready, no shadows, no skin, highly detailed and vibrant colors, professional illustration style perfect for reference sheets. ${prompt}`;
      break;
    case "stencil":
      enhancedPrompt = `A clean, crisp, black-and-white tattoo stencil outline with proper line hierarchy, preserved negative space, NO shading, NO gradients, clear bold lines suitable for making a professional tattoo stencil, white background. ${prompt}`;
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

export async function reproduceImageExactly(
  selectedImageDataUrl: string,
  format: "print" | "stencil"
): Promise<string> {
  // Validate that we have a proper data URL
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

  console.log(`Reproducing image as ${format} (mime: ${mimeType}, data length: ${base64Data.length})`);

  let instructionPrompt = "";
  
  // Note: AI image generation will attempt to reproduce the exact design,
  // but results may have minor variations due to the generative nature of the model.
  // The output should be very close but may not be pixel-perfect identical.
  
  if (format === "print") {
    instructionPrompt = `Analyze this tattoo design image and recreate the EXACT same tattoo design, preserving every detail, line, shape, and element. 

Requirements:
- Remove ALL skin/body background completely
- Place the tattoo design centered on a clean pure white background
- Keep the EXACT same composition, shapes, lines, and details as the original
- Maintain ALL colors, shading, and artistic style from the original tattoo
- The design must be a perfect flat reproduction - as if the tattoo was lifted off the skin
- High resolution, print-ready quality
- NO modifications to the design itself - only remove the skin background

This is for a reference sheet that tattoo artists will use, so accuracy is critical.`;
  } else {
    instructionPrompt = `Analyze this tattoo design image and create an EXACT black line outline version of this specific design.

Requirements:
- Trace the EXACT same shapes, lines, and composition from this image
- Convert to pure black outlines on white background
- Preserve all design elements, proportions, and details
- NO shading, NO gradients, NO gray tones - only solid black lines
- Clean, bold, crisp lines suitable for tattoo stencil transfer
- The outline must match this exact design - not a variation or interpretation

This is a stencil template that will be transferred to skin, so the outline must be a perfect match to the original design.`;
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
    console.error(`Error reproducing image as ${format}:`, error);
    throw new Error(`Failed to generate ${format} version`);
  }
}
