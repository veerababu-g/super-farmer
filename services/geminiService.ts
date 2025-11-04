
import { GoogleGenAI, Chat, Modality, Type } from "@google/genai";
import { MarketAnalysis } from "../types";

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey:"AIzaSyCHmdCxs_DXoRjZXlrAVfu6L7mMEuivxYo" });
let chat: Chat | null = null;

export function startChat() {
    chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
            systemInstruction: 'You are a friendly and helpful agricultural assistant for farmers in India. Respond in a clear, concise, and encouraging manner. If providing instructions, use numbered or bulleted lists.',
        },
    });
}

export async function sendMessageInChat(message: string): Promise<string> {
    if (!chat) {
        startChat();
    }
    if (!chat) { // Type guard
        throw new Error("Chat not initialized");
    }
    const response = await chat.sendMessage({ message });
    return response.text;
}

export async function sendMessageWithImageInChat(prompt: string, imageBase64: string, mimeType: string): Promise<string> {
    if (!chat) {
        startChat();
    }
    if (!chat) { // Type guard
        throw new Error("Chat not initialized");
    }
    
    const imagePart = {
        inlineData: {
            data: imageBase64,
            mimeType: mimeType,
        },
    };
    const textPart = { text: prompt };

    const response = await chat.sendMessage({
        message: [textPart, imagePart],
    });
    return response.text;
}

export async function generateText(prompt: string): Promise<string> {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
    });
    return response.text;
}

export async function getCropDiagnosis(imageBase64: string, mimeType: string): Promise<string> {
    const prompt = "You are an expert plant pathologist. Analyze the provided image of a crop leaf. Identify the disease, if any, with its common and scientific names. Provide a detailed, step-by-step remedy plan suitable for a small-scale farmer in India. Include both organic and chemical treatment options, and suggest preventive measures. Format your response clearly with headings for 'Disease Identification', 'Remedy Plan', and 'Preventive Measures'.";
    
    const imagePart = { inlineData: { data: imageBase64, mimeType } };
    const textPart = { text: prompt };

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: { parts: [textPart, imagePart] },
    });
    return response.text;
}

export async function getSoilAnalysis(imageBase64: string, mimeType: string): Promise<string> {
    const prompt = "You are an expert soil scientist. Analyze the provided image of a soil sample. Based on visual characteristics like color, texture, and structure, provide a detailed analysis. Your analysis should include: 1. Probable soil type (e.g., sandy, clay, loam). 2. Key characteristics and potential nutrient deficiencies or strengths. 3. Recommended crops that would grow well in this soil. 4. Suggestions for improving soil health and fertility. Format the response clearly with headings.";
    
    const imagePart = { inlineData: { data: imageBase64, mimeType } };
    const textPart = { text: prompt };

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: { parts: [textPart, imagePart] },
    });
    return response.text;
}


export async function getMarketAnalysis(crop: string, region: string): Promise<MarketAnalysis> {
    const prompt = `Provide a market analysis for a farmer in '${region}' looking to sell '${crop}'.`;
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    priceRange: { type: Type.STRING, description: "Estimated price range per quintal or kg." },
                    localMarkets: { type: Type.STRING, description: "List of top 3-4 nearby local markets with brief pros/cons." },
                    exportOpportunities: { type: Type.STRING, description: "Potential export destinations and key quality standards to meet." },
                    aiProTip: { type: Type.STRING, description: "A single, actionable tip to maximize profit, like value addition or timing the sale." }
                },
                required: ["priceRange", "localMarkets", "exportOpportunities", "aiProTip"]
            },
        },
    });

    const jsonText = response.text.trim();
    return JSON.parse(jsonText) as MarketAnalysis;
}

export async function generateSpeech(text: string): Promise<string> {
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
            },
        },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
        throw new Error("No audio data received from API.");
    }
    return base64Audio;
}

export async function transcribeAudio(audioBase64: string, mimeType: string): Promise<string> {
    const prompt = "Transcribe the following audio speech accurately. The speech is from a farmer in India and might contain regional accents or agricultural terms. Provide only the transcribed text.";
    const audioPart = { inlineData: { data: audioBase64, mimeType } };
    const textPart = { text: prompt };

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: { parts: [textPart, audioPart] },
    });
    return response.text;
}

export async function getWeather(location: string): Promise<{temperature: string, condition: string, location: string}> {
    const prompt = `What is the current weather in ${location}? Provide the temperature in Celsius, and a brief weather condition. Respond with ONLY a JSON object with keys "temperature", "condition", and "location". For example: {"temperature": "32°C", "condition": "Sunny", "location": "Rajahmundry, India"}`;
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            tools: [{ googleSearch: {} }],
        },
    });
    const jsonText = response.text.trim().replace(/^```(json)?\n?/, '').replace(/\n?```$/, '');
    return JSON.parse(jsonText);
}

export async function translateText(text: string, targetLanguage: string): Promise<string> {
    if (!text) return "";
    const prompt = `Translate the following text to ${targetLanguage}. Provide only the translated text, without any introductory phrases like "Here is the translation:". Text to translate: "${text}"`;
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        return response.text;
    } catch (error) {
        console.error(`Translation error to ${targetLanguage}:`, error);
        throw new Error(`Failed to translate text to ${targetLanguage}.`);
    }
}