var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use(import_express.default.json());
  app.post("/api/solve", async (req, res) => {
    const apiKey = req.headers["x-gemini-api-key"];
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
      const ai = new import_genai.GoogleGenAI({
        apiKey: apiKey.trim(),
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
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
      const responseSchema = {
        type: import_genai.Type.OBJECT,
        properties: {
          is_valid_error: {
            type: import_genai.Type.BOOLEAN,
            description: "True if the input is a valid software error, warning, traceback, exception, or log. False otherwise."
          },
          validation_error_message: {
            type: import_genai.Type.STRING,
            description: "English explanation if the input is not a valid error message (e.g. 'This does not appear to be a valid error message or software log.'). Empty if valid."
          },
          error_summary: {
            type: import_genai.Type.STRING,
            description: "A brief, one-sentence explanation of what the error means in plain English, avoiding heavy technical jargon."
          },
          root_cause: {
            type: import_genai.Type.STRING,
            description: "A clear explanation in English of WHY this error occurred in the system."
          },
          simple_explanation: {
            type: import_genai.Type.STRING,
            description: "A simplified, highly understandable translation/explanation of the core error message in simple English."
          },
          solutions: {
            type: import_genai.Type.ARRAY,
            items: {
              type: import_genai.Type.OBJECT,
              properties: {
                step: {
                  type: import_genai.Type.INTEGER,
                  description: "The order number of the step, starting from 1."
                },
                title: {
                  type: import_genai.Type.STRING,
                  description: "Short title of the step in English."
                },
                description: {
                  type: import_genai.Type.STRING,
                  description: "Detailed explanation of how to execute this step in English."
                },
                code_snippet: {
                  type: import_genai.Type.STRING,
                  description: "The exact code, configuration, or terminal command to execute. Empty string if not applicable."
                }
              },
              required: ["step", "title", "description", "code_snippet"]
            },
            description: "A step-by-step numbered guide to solving the error."
          },
          pro_tips: {
            type: import_genai.Type.STRING,
            description: "An extra debugging tip or preventative measure in English to avoid this error in the future."
          }
        },
        required: ["is_valid_error", "validation_error_message", "error_summary", "root_cause", "simple_explanation", "solutions", "pro_tips"]
      };
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema,
          temperature: 0.2
        }
      });
      const responseText = response.text;
      if (!responseText) {
        throw new Error("Empty response received from the AI.");
      }
      const parsedData = JSON.parse(responseText.trim());
      return res.json(parsedData);
    } catch (error) {
      console.error("Gemini API Error:", error);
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
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
