import { GoogleGenAI, Modality } from "@google/genai";

// This is using Replit's AI Integrations service, which provides Gemini-compatible API access without requiring your own Gemini API key.
const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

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
