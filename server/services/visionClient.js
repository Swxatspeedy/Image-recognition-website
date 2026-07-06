const { allowedLabels } = require("../data/artifacts");

const MODEL_PROMPT = [
  "You are identifying Nigerian cultural artifacts at a museum-style robot demo scan station.",
  "Classify the image into exactly one of these labels only:",
  "benin_bronze_head, nok_terracotta_figure, calabash, adire_fabric_swatch, unknown.",
  "Return strict JSON only with label, confidence from 0 to 1, and short reason.",
  "If the image is unclear, empty, blocked by a hand, or does not match one of the listed artifacts, return unknown.",
  "Do not invent new artifact names."
].join(" ");

function extractOutputText(payload) {
  if (typeof payload.output_text === "string") {
    return payload.output_text;
  }

  const chunks = [];
  for (const item of payload.output || []) {
    for (const content of item.content || []) {
      if (typeof content.text === "string") {
        chunks.push(content.text);
      }
    }
  }
  return chunks.join("\n").trim();
}

function normalizeResult(result) {
  const label = allowedLabels.includes(result.label) ? result.label : "unknown";
  const confidence = Number.isFinite(Number(result.confidence))
    ? Math.max(0, Math.min(1, Number(result.confidence)))
    : 0;
  const reason = typeof result.reason === "string" ? result.reason.slice(0, 180) : "";

  return { label, confidence, reason };
}

async function recognizeArtifact(imageDataUrl) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const error = new Error("OPENAI_API_KEY is not configured.");
    error.statusCode = 503;
    throw error;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  let response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: MODEL_PROMPT },
              { type: "input_image", image_url: imageDataUrl }
            ]
          }
        ],
        text: {
          format: {
            type: "json_schema",
            name: "artifact_recognition",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["label", "confidence", "reason"],
              properties: {
                label: {
                  type: "string",
                  enum: allowedLabels
                },
                confidence: {
                  type: "number",
                  minimum: 0,
                  maximum: 1
                },
                reason: {
                  type: "string",
                  maxLength: 180
                }
              }
            }
          }
        }
      })
    });
  } catch (error) {
    const serviceError = new Error(error.name === "AbortError" ? "Recognition request timed out." : "Recognition service unavailable.");
    serviceError.statusCode = 503;
    throw serviceError;
  } finally {
    clearTimeout(timeout);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error?.message || "Recognition service request failed.");
    error.statusCode = response.status >= 500 ? 503 : response.status;
    throw error;
  }

  const text = extractOutputText(payload);
  try {
    return normalizeResult(JSON.parse(text));
  } catch {
    return { label: "unknown", confidence: 0, reason: "Model response was not valid JSON." };
  }
}

module.exports = {
  recognizeArtifact
};
