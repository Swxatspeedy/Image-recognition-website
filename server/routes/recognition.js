const { getArtifactByLabel } = require("../data/artifacts");
const { recognizeArtifact } = require("../services/visionClient");

const MAX_IMAGE_BYTES = 2_500_000;
const MAX_BODY_BYTES = 4_000_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 24;
const rateLimitBuckets = new Map();

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}

function isRateLimited(req) {
  const ip = clientIp(req);
  const now = Date.now();
  const bucket = rateLimitBuckets.get(ip) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };

  if (bucket.resetAt <= now) {
    bucket.count = 0;
    bucket.resetAt = now + RATE_LIMIT_WINDOW_MS;
  }

  bucket.count += 1;
  rateLimitBuckets.set(ip, bucket);
  return bucket.count > RATE_LIMIT_MAX;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    let bytes = 0;

    req.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request body is too large."), { statusCode: 413 }));
        req.destroy();
        return;
      }
      body += chunk;
    });

    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function parseImageDataUrl(value) {
  if (typeof value !== "string") {
    return null;
  }

  const match = value.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return null;
  }

  const byteLength = Buffer.byteLength(match[2], "base64");
  if (byteLength <= 0 || byteLength > MAX_IMAGE_BYTES) {
    return null;
  }

  return `data:image/${match[1] === "jpg" ? "jpeg" : match[1]};base64,${match[2]}`;
}

async function handleRecognition(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }

  if (isRateLimited(req)) {
    sendJson(res, 429, { error: "Too many recognition requests. Please wait briefly." });
    return;
  }

  try {
    const rawBody = await readBody(req);
    const body = JSON.parse(rawBody || "{}");
    const imageDataUrl = parseImageDataUrl(body.image);

    if (!imageDataUrl) {
      sendJson(res, 400, { error: "A valid image data URL under 2.5 MB is required." });
      return;
    }

    const recognition = await recognizeArtifact(imageDataUrl);
    const artifact = getArtifactByLabel(recognition.label);

    sendJson(res, 200, {
      label: artifact.label,
      confidence: recognition.confidence,
      redirectUrl: artifact.redirectUrl,
      reason: recognition.reason
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      sendJson(res, 400, { error: "Invalid JSON body." });
      return;
    }

    const statusCode = error.statusCode || 500;
    const publicMessage = statusCode === 503
      ? "Recognition service unavailable. Please check internet connection or use manual mode."
      : "Recognition failed.";

    sendJson(res, statusCode, { error: publicMessage });
  }
}

module.exports = {
  handleRecognition
};
