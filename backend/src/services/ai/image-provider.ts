import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env.js";

export const GENERATED_POSTERS_DIR = path.resolve(
  process.cwd(),
  "generated-posters"
);

export interface FluxImageGenerationResult {
  imageUrl: string;
  imageProvider:
    | "flux-1-schnell (cloudflare)"
    | "flux-1-schnell (huggingface)"
    | "gemini-image-fallback";
}

export function isFluxSchnellConfigured(): boolean {
  const hasCloudflare = Boolean(
    env.CLOUDFLARE_ACCOUNT_ID?.trim() && env.CLOUDFLARE_API_TOKEN?.trim()
  );
  const hasHuggingFace = Boolean(env.HUGGINGFACE_API_TOKEN?.trim());
  return hasCloudflare || hasHuggingFace;
}

async function generateViaCloudflare(
  prompt: string,
  accountIdOverride?: string,
  tokenOverride?: string
): Promise<{ buffer: Buffer; ext: string } | null> {
  const accountId = accountIdOverride?.trim();
  const token = tokenOverride?.trim();
  if (!accountId || !token) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
      body: JSON.stringify({ prompt, steps: 4 }),
    });

    if (!res.ok) {
      const errTxt = await res.text().catch(() => res.statusText);
      console.warn(
        `[FLUX Cloudflare] HTTP ${res.status}: ${errTxt.slice(0, 200)}`
      );
      return null;
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.startsWith("image/")) {
      const buf = Buffer.from(await res.arrayBuffer());
      const ext = contentType.includes("png") ? "png" : "jpg";
      return { buffer: buf, ext };
    }

    const json = (await res.json()) as {
      result?: { image?: string };
      image?: string;
    };
    const b64 = json.result?.image ?? json.image;
    if (!b64) {
      console.warn("[FLUX Cloudflare] Missing base64 image in JSON response.");
      return null;
    }
    const cleanB64 = b64.replace(/^data:image\/\w+;base64,/, "");
    return { buffer: Buffer.from(cleanB64, "base64"), ext: "jpg" };
  } catch (err) {
    console.warn(
      "[FLUX Cloudflare] failed:",
      err instanceof Error ? err.message : err
    );
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function generateViaHuggingFace(
  prompt: string,
  width: number,
  height: number,
  tokenOverride?: string
): Promise<{ buffer: Buffer; ext: string } | null> {
  const token = tokenOverride?.trim();
  if (!token) return null;

  // Snap dimensions to multiples of 64 within 1024px cap for FLUX.1-schnell inference
  const w = Math.min(1024, Math.max(512, Math.round(width / 64) * 64));
  const h = Math.min(1024, Math.max(512, Math.round(height / 64) * 64));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch(
      "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          inputs: prompt,
          parameters: {
            num_inference_steps: 4,
            width: w,
            height: h,
          },
        }),
      }
    );

    if (!res.ok) {
      const errTxt = await res.text().catch(() => res.statusText);
      console.warn(
        `[FLUX HuggingFace] HTTP ${res.status}: ${errTxt.slice(0, 200)}`
      );
      return null;
    }

    const contentType = res.headers.get("content-type") || "image/png";
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 100) return null;
    const ext =
      contentType.includes("jpeg") || contentType.includes("jpg") ? "jpg" : "png";
    return { buffer: buf, ext };
  } catch (err) {
    console.warn(
      "[FLUX HuggingFace] failed:",
      err instanceof Error ? err.message : err
    );
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function generateViaGeminiImageFallback(
  prompt: string,
  geminiKeyOverride?: string
): Promise<{ buffer: Buffer; ext: string } | null> {
  const apiKey = geminiKeyOverride?.trim();
  if (!apiKey) return null;

  const models = Array.from(
    new Set([
      env.GEMINI_IMAGE_MODEL,
      "gemini-3.1-flash-image-preview",
      "gemini-2.5-flash-image",
    ])
  );

  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["IMAGE"] },
        }),
      });

      if (!res.ok) {
        const errTxt = await res.text().catch(() => res.statusText);
        console.warn(
          `[Gemini Image Fallback] ${model} HTTP ${res.status}: ${errTxt.slice(0, 180)}`
        );
        continue;
      }

      const data = (await res.json()) as {
        candidates?: {
          content?: {
            parts?: {
              inlineData?: { mimeType?: string; data?: string };
            }[];
          };
        }[];
      };

      const imagePart = data.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data
      )?.inlineData;

      if (!imagePart?.data) continue;

      const ext = imagePart.mimeType?.includes("jpeg") || imagePart.mimeType?.includes("jpg")
        ? "jpg"
        : "png";
      return { buffer: Buffer.from(imagePart.data, "base64"), ext };
    } catch (err) {
      console.warn(
        `[Gemini Image Fallback] ${model} failed:`,
        err instanceof Error ? err.message : err
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

/**
 * Priority order for poster image generation:
 * 1. FLUX.1-schnell (Cloudflare Workers AI)
 * 2. FLUX.1-schnell (Hugging Face Inference Router)
 * 3. Gemini Image Generation (fallback only when FLUX is unconfigured or fails)
 */
export async function generatePosterRasterImage(params: {
  posterId: string;
  prompt: string;
  width: number;
  height: number;
  overrideConfig?: {
    cloudflareAccountId?: string;
    cloudflareToken?: string;
    huggingFaceToken?: string;
    geminiApiKey?: string;
  };
}): Promise<FluxImageGenerationResult | null> {
  const useOverride = params.overrideConfig !== undefined;
  const cfAccount = useOverride
    ? params.overrideConfig?.cloudflareAccountId
    : env.CLOUDFLARE_ACCOUNT_ID;
  const cfToken = useOverride
    ? params.overrideConfig?.cloudflareToken
    : env.CLOUDFLARE_API_TOKEN;
  const hfToken = useOverride
    ? params.overrideConfig?.huggingFaceToken
    : env.HUGGINGFACE_API_TOKEN;
  const gemKey = useOverride
    ? params.overrideConfig?.geminiApiKey
    : env.GEMINI_API_KEY;

  const allowGeminiFallback = useOverride
    ? Boolean(gemKey)
    : env.NODE_ENV !== "test";

  let output = await generateViaCloudflare(params.prompt, cfAccount, cfToken);
  let providerLabel: FluxImageGenerationResult["imageProvider"] =
    "flux-1-schnell (cloudflare)";

  if (!output) {
    output = await generateViaHuggingFace(
      params.prompt,
      params.width,
      params.height,
      hfToken
    );
    providerLabel = "flux-1-schnell (huggingface)";
  }

  if (!output && allowGeminiFallback) {
    output = await generateViaGeminiImageFallback(params.prompt, gemKey);
    providerLabel = "gemini-image-fallback";
  }

  if (!output) return null;

  await fs.mkdir(GENERATED_POSTERS_DIR, { recursive: true });
  const fileName = `${params.posterId}.${output.ext}`;
  await fs.writeFile(path.join(GENERATED_POSTERS_DIR, fileName), output.buffer);

  const base = env.PUBLIC_BACKEND_URL.replace(/\/$/, "");
  return {
    imageUrl: `${base}/generated-posters/${fileName}`,
    imageProvider: providerLabel,
  };
}

// Backwards-compatible alias
export const generateFluxSchnellImage = generatePosterRasterImage;
