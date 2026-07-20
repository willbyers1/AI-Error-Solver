import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Use JSON middleware to parse body payloads
  app.use(express.json());

  // Error solving endpoint
  app.post("/api/solve", async (req, res) => {
    const apiKey = req.headers["x-gemini-api-key"] as string;
    
    if (!apiKey || apiKey.trim() === "") {
      return res.status(401).json({
        error: "Invalid API Key. Please check your key or add it above."
      });
    }

    const { errorMessage, techStack } = req.body;

    if (!errorMessage || errorMessage.trim() === "") {
      return res.status(400).json({
        error: "Please enter an error message or log to analyze."
      });
    }

    try {
      // Initialize Gemini Client using the provided custom API Key
      const ai = new GoogleGenAI({
        apiKey: apiKey.trim(),
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      // Construct system instruction and prompt for Gemini 3.5 Flash
      const systemInstruction = `You are an elite software debugging assistant and compiler log analyst.
Your task is to analyze the raw error message or logs provided by the user.
You must determine if the input represents a genuine software error, compiler log, exception, or runtime warning.
If the input is random text, greetings, unrelated conversational text, or completely arbitrary gibberish that is not a software error, you must set is_valid_error to false and specify validation_error_message in English.
If it is a valid error, set is_valid_error to true, validation_error_message to empty string, and analyze the error meticulously.
Provide your entire response strictly in simple, clear English. Focus on clarity, and avoid unnecessarily complex phrasing. Keep explanations direct and highly actionable.`;

      const prompt = `Analyze the following raw error message.
Error Message:
${errorMessage}

Context/Tech Stack:
${techStack ? techStack : "Not specified"}

Strictly return your analysis in the specified JSON structure in clear English.`;

      // Define structured response schema
      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          is_valid_error: {
            type: Type.BOOLEAN,
            description: "True if the input is a valid software error, warning, traceback, exception, or log. False otherwise."
          },
          validation_error_message: {
            type: Type.STRING,
            description: "English explanation if the input is not a valid error message (e.g. 'This does not appear to be a valid error message or software log.'). Empty if valid."
          },
          error_summary: {
            type: Type.STRING,
            description: "A brief, one-sentence explanation of what the error means in plain English, avoiding heavy technical jargon."
          },
          root_cause: {
            type: Type.STRING,
            description: "A clear explanation in English of WHY this error occurred in the system."
          },
          simple_explanation: {
            type: Type.STRING,
            description: "A simplified, highly understandable translation/explanation of the core error message in simple English."
          },
          solutions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                step: {
                  type: Type.INTEGER,
                  description: "The order number of the step, starting from 1."
                },
                title: {
                  type: Type.STRING,
                  description: "Short title of the step in English."
                },
                description: {
                  type: Type.STRING,
                  description: "Detailed explanation of how to execute this step in English."
                },
                code_snippet: {
                  type: Type.STRING,
                  description: "The exact code, configuration, or terminal command to execute. Empty string if not applicable."
                }
              },
              required: ["step", "title", "description", "code_snippet"]
            },
            description: "A step-by-step numbered guide to solving the error."
          },
          pro_tips: {
            type: Type.STRING,
            description: "An extra debugging tip or preventative measure in English to avoid this error in the future."
          }
        },
        required: ["is_valid_error", "validation_error_message", "error_summary", "root_cause", "simple_explanation", "solutions", "pro_tips"]
      };

      // Call Gemini 3.5 Flash as recommended by the rules
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
          temperature: 0.2,
        },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Empty response received from the AI.");
      }

      const parsedData = JSON.parse(responseText.trim());
      return res.json(parsedData);

    } catch (error: any) {
      console.error("Gemini API Error:", error);
      
      // Handle standard error codes gracefully
      const status = error.status || 500;
      let userFriendlyMessage = "An unknown error occurred while communicating with the AI.";

      if (error.message && error.message.includes("API_KEY_INVALID")) {
        return res.status(401).json({
          error: "Invalid API Key. Please check your key."
        });
      }
      
      if (status === 401) {
        userFriendlyMessage = "Invalid API Key. Please check your key.";
      } else if (status === 429) {
        userFriendlyMessage = "Too many requests (Quota Exceeded). Please try again shortly.";
      } else if (error.message) {
        userFriendlyMessage = `An error occurred: ${error.message}`;
      }

      return res.status(status === 200 ? 500 : status).json({
        error: userFriendlyMessage
      });
    }
  });

  // Serve static assets and bundle in production, setup Vite middleware in development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
