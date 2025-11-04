import express from "express";
import fetch from "node-fetch";
import dotenv from "dotenv";
dotenv.config();

const app = express();
app.use(express.json());

const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN; // from Meta Developer
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const OPENAI_KEY = process.env.OPENAI_API_KEY;
const GIPHY_KEY = process.env.GIPHY_API_KEY;

// Verify webhook (Messenger setup)
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode && token === VERIFY_TOKEN) {
    console.log("Webhook verified!");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// Handle messages
app.post("/webhook", async (req, res) => {
  const body = req.body;
  if (body.object === "page") {
    for (const entry of body.entry) {
      const event = entry.messaging[0];
      const senderId = event.sender.id;
      if (event.message && event.message.text) {
        const text = event.message.text.toLowerCase();
        console.log("Message:", text);

        if (text.startsWith("/ai")) {
          const query = text.replace("/ai", "").trim();
          const reply = await askAI(query);
          await sendMessage(senderId, reply);
        } else if (text.startsWith("/music")) {
          const query = text.replace("/music", "").trim();
          const reply = await searchMusic(query);
          await sendMessage(senderId, reply);
        } else if (text.startsWith("/meme")) {
          const meme = await getMeme();
          await sendImage(senderId, meme);
        } else if (text.startsWith("/joke")) {
          const joke = await getJoke();
          await sendMessage(senderId, joke);
        } else if (text.startsWith("/quote")) {
          const quote = await getQuote();
          await sendMessage(senderId, quote);
        } else {
          await sendMessage(senderId, "Try /ai, /music, /meme, /joke, or /quote");
        }
      }
    }
    res.status(200).send("EVENT_RECEIVED");
  } else {
    res.sendStatus(404);
  }
});

// Send text message
async function sendMessage(id, text) {
  await fetch(`https://graph.facebook.com/v12.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      recipient: { id },
      message: { text },
    }),
  });
}

// Send image
async function sendImage(id, imageUrl) {
  await fetch(`https://graph.facebook.com/v12.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      recipient: { id },
      message: { attachment: { type: "image", payload: { url: imageUrl, is_reusable: true } } },
    }),
  });
}

// AI (education)
async function askAI(query) {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENAI_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are an educational assistant that explains simply and clearly." },
        { role: "user", content: query },
      ],
    }),
  });
  const j = await r.json();
  return j.choices?.[0]?.message?.content || "Sorry, AI is unavailable.";
}

// Music (YouTube + Spotify links)
async function searchMusic(query) {
  const yt = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  return `🎵 Here's your song: ${yt}`;
}

// Meme (Giphy)
async function getMeme() {
  const r = await fetch(`https://api.giphy.com/v1/gifs/random?api_key=${GIPHY_KEY}&tag=funny`);
  const j = await r.json();
  return j.data?.images?.original?.url || "https://picsum.photos/400";
}

// Joke
async function getJoke() {
  const r = await fetch("https://v2.jokeapi.dev/joke/Any?type=single");
  const j = await r.json();
  return j.joke;
}

// Quote
async function getQuote() {
  const r = await fetch("https://api.quotable.io/random?tags=motivational");
  const j = await r.json();
  return `💬 "${j.content}" — ${j.author}`;
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Bot running on port " + PORT));
                                     
