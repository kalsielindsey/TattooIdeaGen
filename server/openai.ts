import OpenAI from "openai";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

export async function analyzeReferenceImages(
  prompt: string,
  base64Images: string[]
): Promise<string> {
  try {
    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      {
        role: "system",
        content: "You are a professional tattoo artist consultant. Analyze reference images and user descriptions to create detailed, artistic tattoo design prompts.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Based on the following concept and reference images, create a detailed tattoo design description:\n\n${prompt}`,
          },
          ...base64Images.map((image) => ({
            type: "image_url" as const,
            image_url: {
              url: `data:image/jpeg;base64,${image}`,
            },
          })),
        ],
      },
    ];

    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages,
      max_completion_tokens: 1000,
    });

    return response.choices[0].message.content || prompt;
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
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: enhancedPrompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
    });

    if (!response.data || !response.data[0]?.url) {
      throw new Error("No image URL returned from DALL-E");
    }

    return response.data[0].url;
  } catch (error) {
    console.error(`Error generating ${variation} image:`, error);
    throw new Error(`Failed to generate ${variation} variation`);
  }
}
