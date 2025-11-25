const express = require("express");
const cors = require("cors");
const YTMusic = require("ytmusic-api");

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());

const ytm = new YTMusic();

// init once (and DON'T swallow errors)
let initPromise = null;
async function ensureInit() {
  if (!initPromise) {
    initPromise = ytm.initialize();
  }
  return initPromise;
}

// health check
app.get("/", (req, res) => {
  res.json({ ok: true, service: "ytmusic-backend" });
});

// /search?q=the weeknd
app.get("/search", async (req, res) => {
  try {
    const q = (req.query.q || "").toString().trim();
    if (!q) {
      return res.status(400).json({ error: "Missing q" });
    }

    await ensureInit();

    const results = await ytm.search(q);

    console.log(
      "Raw results length:",
      Array.isArray(results) ? results.length : 0
    );
    if (Array.isArray(results) && results.length > 0) {
      console.log("First result sample:", results[0]);
    }

    const tracks = (results || [])
      .filter((item) => {
        const type = (item.type || item.resultType || "")
          .toString()
          .toLowerCase();
        return type === "song";
      })
      .map((song) => {
        // safe id
        const id = song.videoId || song.browseId || Math.random().toString();

        // handle artist object or string
        let singers = "Unknown Artist";
        if (song.artist) {
          singers = song.artist.name || song.artist || "Unknown Artist";
        }

        // pick largest thumbnail
        const thumbs = song.thumbnails || [];
        const lastThumb = thumbs.length ? thumbs[thumbs.length - 1] : null;
        const image_url =
          (lastThumb && lastThumb.url) || "https://via.placeholder.com/500";

        return {
          id,
          title: song.name || song.title || "Unknown",
          singers,
          image_url,
          url: song.videoId
            ? `https://www.youtube.com/watch?v=${song.videoId}`
            : null,
          duration: song.duration ? song.duration * 1000 : 0,
          source: "yt",
          videoId: song.videoId,
        };
      })
      .filter((t) => !!t.url);

    res.json(tracks);
  } catch (e) {
    console.error("Search failed:", e);
    res.status(500).json({ error: "Search failed" });
  }
});

app.listen(port, () => {
  console.log("YTMusic backend running on port", port);
});
