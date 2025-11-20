import { GoogleGenAI, Modality, Type } from "@google/genai";
import { GeneratedContent } from "../types";

// Initialize the client
// NOTE: We use a getter or initialize inside functions to ensure we grab the latest key if environment changes, 
// though typically process.env is static. 
const getAiClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Generates a story and a character profile based on an image.
 * Uses gemini-3-pro-preview for high-quality reasoning, creative writing, and JSON structured output.
 */
export async function generateStoryFromImage(base64Image: string, mimeType: string): Promise<GeneratedContent> {
  const ai = getAiClient();
  
  const prompt = `
    Analyze the visual mood, lighting, and setting of this image. 
    1. Ghostwrite a compelling, atmospheric opening paragraph for a story set in this world.
    2. Create a brief character profile for a protagonist that fits this story perfectly.
    
    The tone should match the image deeply.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Image
            }
          },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            story: { 
              type: Type.STRING, 
              description: "The atmospheric story opening paragraph." 
            },
            character: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: "Name of the protagonist." },
                trait: { type: Type.STRING, description: "A key personality trait." },
                motivation: { type: Type.STRING, description: "Their potential motivation or goal." }
              },
              required: ["name", "trait", "motivation"]
            }
          },
          required: ["story", "character"]
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text) as GeneratedContent;
    }
    throw new Error("No content generated");
  } catch (error) {
    console.error("Error generating story:", error);
    throw new Error("Failed to generate story from image.");
  }
}

/**
 * Generates speech from text using Gemini TTS.
 * Uses gemini-2.5-flash-preview-tts.
 * Returns the raw base64 encoded audio string.
 */
export async function generateSpeech(text: string): Promise<string | undefined> {
  const ai = getAiClient();

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Fenrir' }, // 'Fenrir' has a deep, narrative quality
          },
        },
      },
    });

    // Extract the base64 audio data
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio;
  } catch (error) {
    console.error("Error generating speech:", error);
    throw new Error("Failed to generate speech.");
  }
}
