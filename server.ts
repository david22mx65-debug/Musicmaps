import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/gemini/suggest-zone", async (req, res) => {
    const { lat, lng } = req.body ?? {};
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;

    if (!apiKey) {
      return res.json({
        suggestedName: "My Location",
        description: "Manually added location",
      });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Suggest a creative, short name and a 1-sentence vibe description for a location music zone at coordinates: ${lat}, ${lng}. Assume it's a generic urban area if specific data is missing.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedName: {
                type: Type.STRING,
                description: "A short, catchy name for the location",
              },
              description: {
                type: Type.STRING,
                description: "A very short description of the vibe",
              },
            },
            required: ["suggestedName", "description"],
          },
        },
      });

      if (response.text) {
        return res.json(JSON.parse(response.text));
      }

      return res.json({
        suggestedName: "New Zone",
        description: "A custom music zone",
      });
    } catch (error) {
      console.error("Gemini API Error:", error);
      return res.json({
        suggestedName: "My Location",
        description: "Manually added location",
      });
    }
  });

  // OAuth callback route
  app.get("/auth/callback", (req, res) => {
    res.send(`
      <html>
        <body>
          <script>
            if (window.opener) {
              // Send the hash back to the main window so it can pick up the session
              window.opener.postMessage({ 
                type: 'OAUTH_AUTH_SUCCESS', 
                hash: window.location.hash 
              }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
          <p>Autenticación completada. Esta ventana se cerrará automáticamente.</p>
        </body>
      </html>
    `);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== "true",
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    
    // Fallback for SPA (Single Page Application)
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
