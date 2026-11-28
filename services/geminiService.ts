
import { GeminiResponse } from "../types";

// Service to generate creative zone details based on coordinates via server-side API.
export const generateZoneDetails = async (
  lat: number,
  lng: number
): Promise<GeminiResponse> => {
  try {
    const response = await fetch("/api/gemini/suggest-zone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat, lng }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = (await response.json()) as GeminiResponse;
    if (data?.suggestedName) {
      return data;
    }

    return {
      suggestedName: "New Zone",
      description: "A custom music zone",
    };
  } catch (error) {
    console.error("Gemini API Error:", error);
    return {
      suggestedName: "My Location",
      description: "Manually added location",
    };
  }
};
