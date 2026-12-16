import "dotenv/config";
import express from "express";
import cors from "cors";
import { GoogleGenerativeAI } from "@google/generative-ai";

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.GEMINI_API_KEY) {
  console.error("Missing GEMINI_API_KEY environment variable");
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

// Allow your Vercel URL (comma-separated list). Use * only for testing.
const allowed = (process.env.FRONTEND_URL || "*").split(",").map((s) => s.trim());
app.use(
  cors({
    origin: allowed.includes("*") ? true : allowed,
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => res.send("Gemini backend is running"));
app.get("/health", (_req, res) => res.json({ ok: true }));

// Body: { message: string, history: [{ role: "user"|"model", text: string }] }
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "message is required" });
    }

    const model = genAI.getGenerativeModel({ model: MODEL });
    const chat = model.startChat({
      history: history.map((h) => ({
        role: h.role === "model" ? "model" : "user",
        parts: [{ text: String(h.text) }],
      })),
    });

    const result = await chat.sendMessage(message);
    res.json({ reply: result.response.text() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Gemini request failed. Check your API key and model name." });
  }
});

app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
