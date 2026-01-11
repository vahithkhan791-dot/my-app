
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { NutritionResult } from "../types";

const MODEL_NAME = 'gemini-3-pro-preview';
const TTS_MODEL = 'gemini-2.5-flash-preview-tts';

export const analyzeFoodImage = async (base64Image: string): Promise<NutritionResult> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  
  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: [
      {
        parts: [
          {
            text: `Act as a world-class Clinical Nutritionist and Food Scientist. 
            Perform a "Deep Scan" analysis of this meal.
            
            1. IDENTIFY: Precisely name the food and all visible/likely ingredients.
            2. CALORIES: Estimate total energy density for the portion shown.
            3. MACRO & MICRO: Protein, Carbs, Fats, Fiber, Sugar, Sodium.
            4. INGREDIENT DEEP DIVE: For each major ingredient, explain its health impact and role. 
               CRITICAL: If an ingredient is 'Negative', provide 2-3 healthier alternatives that offer a similar flavor or texture profile.
            5. PATIENT SAFETY: Provide specific advice for common conditions: Diabetes (Glycemic impact), Hypertension (Sodium impact), and Heart Disease (Saturated fat).
            6. ALLERGENS: Explicitly list any potential allergens found.
            7. HEALTH GRADE: Assign A+ to F based on metabolic health standards.
            
            Return ONLY a valid JSON object matching the NutritionResult interface.`
          },
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Image
            }
          }
        ]
      }
    ],
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          foodName: { type: Type.STRING },
          calories: { type: Type.NUMBER },
          ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
          ingredientAnalysis: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                role: { type: Type.STRING },
                healthImpact: { type: Type.STRING, enum: ['Positive', 'Neutral', 'Negative'] },
                description: { type: Type.STRING },
                healthierAlternatives: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ['name', 'role', 'healthImpact', 'description']
            }
          },
          macros: {
            type: Type.OBJECT,
            properties: {
              protein: { type: Type.STRING },
              carbs: { type: Type.STRING },
              fats: { type: Type.STRING },
              fiber: { type: Type.STRING },
              sugar: { type: Type.STRING },
              sodium: { type: Type.STRING }
            },
            required: ['protein', 'carbs', 'fats']
          },
          healthAnalysis: {
            type: Type.OBJECT,
            properties: {
              good: { type: Type.ARRAY, items: { type: Type.STRING } },
              bad: { type: Type.ARRAY, items: { type: Type.STRING } },
              grade: { type: Type.STRING },
              nutriTip: { type: Type.STRING },
              patientSafety: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    condition: { type: Type.STRING },
                    recommendation: { type: Type.STRING, enum: ['Safe', 'Caution', 'Avoid'] },
                    reason: { type: Type.STRING }
                  },
                  required: ['condition', 'recommendation', 'reason']
                }
              },
              allergens: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ['good', 'bad', 'grade', 'nutriTip', 'patientSafety', 'allergens']
          },
          summary: { type: Type.STRING },
          dietaryTags: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ['foodName', 'calories', 'ingredients', 'ingredientAnalysis', 'macros', 'healthAnalysis', 'summary', 'dietaryTags']
      }
    }
  });

  try {
    const text = response.text;
    if (!text) throw new Error("Empty response from AI");
    return JSON.parse(text) as NutritionResult;
  } catch (error) {
    console.error("Failed to parse AI response:", error);
    throw new Error("Complex analysis failed. Please try a clearer image.");
  }
};

export const generateNutritionTTS = async (text: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  const response = await ai.models.generateContent({
    model: TTS_MODEL,
    contents: [{ parts: [{ text: `Speak this nutrition report naturally and encouragingly: ${text}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("Failed to generate audio");
  return base64Audio;
};
