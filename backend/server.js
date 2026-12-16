import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 3000;
const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

if (!KEY) { console.error("Missing GEMINI_API_KEY"); process.exit(1); }

const allowed = (process.env.FRONTEND_URL || "*").split(",").map((s) => s.trim());
app.use(cors({ origin: allowed.includes("*") ? true : allowed }));
app.use(express.json({ limit: "100kb" }));

app.get("/", (_req, res) => res.send("Fake Video Detection backend is running"));

const PROMPT = `You are a video authenticity analyst. Watch the video and judge whether it looks AI-generated, deepfaked or manipulated.
Check: face and lip-sync mismatch, unnatural blinking or skin, warped hands or teeth, flickering edges, inconsistent lighting or shadows, robotic or cloned voice, audio-video drift, impossible physics, odd text or logos, cuts that hide edits.
Be honest about uncertainty. Reply ONLY with JSON in this shape:
{"verdict":"likely_real"|"suspicious"|"likely_fake","fake_probability":0-100,"summary":"2-3 plain sentences","signals":[{"type":"real"|"fake","text":"short observation"}]}
Give 3 to 6 signals. Do not add any text outside the JSON.`;

app.post("/api/analyze", async (req, res) => {
  try {
    const { url } = req.body || {};
    let u;
    try { u = new URL(url); } catch { return res.status(400).json({ error: "Valid video link daalo." }); }
    if (!/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) {
      return res.status(400).json({ error: "Abhi sirf YouTube links support hain." });
    }

    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ fileData: { fileUri: u.href } }, { text: PROMPT }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
        }),
      }
    );
    const data = await r.json();
    if (!r.ok) {
      console.error(data);
      return res.status(502).json({ error: data?.error?.message || "Gemini request failed." });
    }
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    const result = JSON.parse(text.replace(/```json|```/g, "").trim());
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Analysis fail ho gaya. Video public hona chahiye." });
  }
});

app.listen(PORT, () => console.log("Listening on " + PORT));
