import express from "express";

const router = express.Router();
const languageCode = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;

router.post("/", async (req, res) => {
  const { text, texts, target = "en", source } = req.body ?? {};
  const isBatch = Array.isArray(texts);
  const values = isBatch ? texts : [text];

  if (
    (texts !== undefined && !isBatch) ||
    values.length === 0 ||
    values.length > 128 ||
    values.some((value) => typeof value !== "string" || !value.trim()) ||
    values.reduce((total, value) => total + value.length, 0) > 20000 ||
    typeof target !== "string" ||
    !languageCode.test(target) ||
    (source && (typeof source !== "string" || !languageCode.test(source)))
  ) {
    return res.status(400).json({ message: "Invalid translation request." });
  }

  const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ message: "Translation is unavailable." });
  }

  try {
    const response = await fetch(
      "https://translation.googleapis.com/language/translate/v2",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
        },
        body: JSON.stringify({
          q: values,
          target,
          format: "text",
          ...(source ? { source } : {}),
        }),
        signal: AbortSignal.timeout(10000),
      },
    );

    if (!response.ok) {
      console.error("Google Translate HTTP status:", response.status);
      return res.status(502).json({ message: "Translation failed." });
    }

    const result = await response.json();
    const entries = result.data?.translations;

    if (
      !Array.isArray(entries) ||
      entries.length !== values.length ||
      entries.some((entry) => typeof entry?.translatedText !== "string")
    ) {
      return res.status(502).json({ message: "Incomplete translation response." });
    }

    if (isBatch) {
      return res.json({ translations: entries.map((entry) => entry.translatedText) });
    }

    return res.json({
      translation: entries[0].translatedText,
      detectedSourceLanguage: entries[0].detectedSourceLanguage,
    });
  } catch (error) {
    console.error("Translation request failed:", error.message);
    return res.status(502).json({ message: "Translation is temporarily unavailable." });
  }
});

export default router;