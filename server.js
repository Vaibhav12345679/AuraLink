// server.js
import express from "express";
import fetch from "node-fetch";
import bodyParser from "body-parser";
import cors from "cors"; // ✅ Add CORS

const app = express();
app.use(bodyParser.json());
app.use(cors()); // ✅ Allow requests from any origin

const SERPER_API_KEY = "a7c64bfcf7b482bb43a216e1f5ad33724aa11b7a";

app.post("/ask", async (req, res) => {
  const { device_id, question } = req.body;
  const mode = "detailed"; // 🔥 Force detailed mode always

  if (!question) {
    return res.status(400).json({ error: "Question is required" });
  }

  try {
    let finalAnswer = "";

    // 1) Try Wikipedia first
    const wikiResponse = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext&titles=${encodeURIComponent(
        question
      )}&format=json`
    );

    if (wikiResponse.ok) {
      const wikiData = await wikiResponse.json();
      const pages = wikiData.query.pages;
      const firstPage = Object.values(pages)[0];

      if (firstPage && firstPage.extract) {
        // Choose amount of text based on mode
        finalAnswer =
          mode === "detailed"
            ? firstPage.extract.substring(0, 1200) + "..."
            : firstPage.extract.split(".").slice(0, 2).join(".") + ".";
      }
    }

    // 2) If no Wikipedia data, fallback to Serper.dev
    if (!finalAnswer) {
      const serperResponse = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "X-API-KEY": SERPER_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ q: question }),
      });

      const serperData = await serperResponse.json();

      if (serperData && serperData.organic && serperData.organic.length > 0) {
        if (mode === "detailed") {
          finalAnswer = serperData.organic
            .slice(0, 3)
            .map((r, i) => `${i + 1}. ${r.title}: ${r.snippet}`)
            .join("\n\n");
        } else {
          finalAnswer = serperData.organic[0].snippet;
        }
      } else {
        finalAnswer = "Sorry, I couldn't find an answer to that.";
      }
    }

    res.json({
      device_id,
      answer: finalAnswer,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// ✅ Use PORT from environment for hosting services
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});
