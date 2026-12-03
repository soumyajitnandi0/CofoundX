import { env } from "../../config/env.js";

export type AiProviderId = "gemini" | "groq" | "openai";

export interface LLMGenerationInput {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  jsonMode?: boolean;
  provider?: AiProviderId;
}

export interface LLMGenerationResult {
  text: string;
  providerUsed: AiProviderId | "deterministic-fallback";
  modelUsed: string;
}

export interface LLMProvider {
  readonly id: AiProviderId | "local-placeholder";
  readonly name: string;
  readonly model: string;
  isConfigured(): boolean;
  generateText(input: LLMGenerationInput): Promise<string>;
}

export interface STTProvider {
  readonly name: string;
  transcribeAudio(audioBase64: string, mimeType: string): Promise<string>;
}

export interface TTSProvider {
  readonly name: string;
  synthesizeSpeech(
    text: string
  ): Promise<{ mimeType: string; audioBase64: string } | null>;
}

export function extractJsonFromText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

export class GeminiLLMProvider implements LLMProvider {
  readonly id = "gemini" as const;
  readonly name = "Google Gemini";
  readonly model = env.GEMINI_MODEL;

  isConfigured(): boolean {
    return Boolean(env.GEMINI_API_KEY?.trim());
  }

  private async callEndpoint(
    url: string,
    apiKey: string,
    body: Record<string, unknown>
  ): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => res.statusText);
        throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 260)}`);
      }

      const data = (await res.json()) as {
        candidates?: {
          content?: { parts?: { text?: string }[] };
        }[];
      };
      const text = data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("")
        .trim();

      if (!text) {
        throw new Error("Gemini returned empty response content.");
      }
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  async generateText(input: LLMGenerationInput): Promise<string> {
    const apiKey = env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }

    const buildBody = (withJsonMime: boolean): Record<string, unknown> => ({
      systemInstruction: {
        parts: [{ text: input.systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: input.userPrompt }],
        },
      ],
      generationConfig: {
        temperature: input.temperature ?? 0.35,
        ...(withJsonMime && input.jsonMode
          ? { responseMimeType: "application/json" }
          : {}),
      },
    });

    const models = Array.from(
      new Set([
        this.model,
        "gemini-3-flash-preview",
        "gemini-3.1-flash-lite",
        "gemini-flash-latest",
      ])
    );

    let lastErr: Error | null = null;
    for (const m of models) {
      const studioUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`;
      try {
        return await this.callEndpoint(studioUrl, apiKey, buildBody(true));
      } catch (err) {
        const errorObj = err instanceof Error ? err : new Error(String(err));
        if (input.jsonMode && errorObj.message.includes("HTTP 400")) {
          try {
            return await this.callEndpoint(studioUrl, apiKey, buildBody(false));
          } catch (innerErr) {
            lastErr = innerErr instanceof Error ? innerErr : new Error(String(innerErr));
            continue;
          }
        }
        lastErr = errorObj;
      }
    }
    throw lastErr ?? new Error("Gemini request failed.");
  }
}

export class GroqLLMProvider implements LLMProvider, STTProvider {
  readonly id = "groq" as const;
  readonly name = "Groq Cloud";
  readonly model = env.GROQ_MODEL;

  isConfigured(): boolean {
    return Boolean(env.GROQ_API_KEY?.trim());
  }

  private async callChat(
    apiKey: string,
    model: string,
    input: LLMGenerationInput,
    useJsonObjectFormat: boolean
  ): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: input.temperature ?? 0.35,
          ...(useJsonObjectFormat && input.jsonMode
            ? { response_format: { type: "json_object" } }
            : {}),
          messages: [
            { role: "system", content: input.systemPrompt },
            { role: "user", content: input.userPrompt },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => res.statusText);
        throw new Error(`Groq HTTP ${res.status}: ${errText.slice(0, 260)}`);
      }

      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) {
        throw new Error("Groq returned empty response content.");
      }
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  async generateText(input: LLMGenerationInput): Promise<string> {
    const apiKey = env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("GROQ_API_KEY is not configured.");
    }

    const models = Array.from(
      new Set([
        this.model,
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "qwen/qwen3.8-27b",
      ])
    );

    let lastErr: Error | null = null;
    for (const m of models) {
      try {
        return await this.callChat(apiKey, m, input, Boolean(input.jsonMode));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (input.jsonMode && msg.includes("HTTP 400")) {
          try {
            return await this.callChat(apiKey, m, input, false);
          } catch (innerErr) {
            lastErr = innerErr instanceof Error ? innerErr : new Error(String(innerErr));
            continue;
          }
        }
        lastErr = err instanceof Error ? err : new Error(msg);
      }
    }
    throw lastErr ?? new Error("Groq request failed.");
  }

  async transcribeAudio(audioBase64: string, mimeType: string): Promise<string> {
    const apiKey = env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return `[Groq API key not configured for STT (${mimeType}) — review transcript manually]`;
    }

    const buffer = Buffer.from(audioBase64, "base64");
    const ext = mimeType.includes("wav")
      ? "wav"
      : mimeType.includes("mp3") || mimeType.includes("mpeg")
      ? "mp3"
      : "webm";

    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimeType }), `audio.${ext}`);
    form.append("model", "whisper-large-v3-turbo");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(
        "https://api.groq.com/openai/v1/audio/transcriptions",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: controller.signal,
          body: form,
        }
      );
      if (!res.ok) {
        return `[Groq STT error ${res.status} — edit transcript before saving]`;
      }
      const json = (await res.json()) as { text?: string };
      return json.text?.trim() || `[Empty transcription for ${mimeType}]`;
    } catch {
      return `[Transcription offline (${mimeType}) — review and edit transcript manually]`;
    } finally {
      clearTimeout(timer);
    }
  }
}

export class OpenAILLMProvider implements LLMProvider {
  readonly id = "openai" as const;
  readonly name = "OpenAI";
  readonly model = env.OPENAI_MODEL;

  isConfigured(): boolean {
    return Boolean(env.OPENAI_API_KEY?.trim());
  }

  private async callChat(
    apiKey: string,
    model: string,
    input: LLMGenerationInput,
    useJsonObjectFormat: boolean
  ): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: input.temperature ?? 0.35,
          ...(useJsonObjectFormat && input.jsonMode
            ? { response_format: { type: "json_object" } }
            : {}),
          messages: [
            { role: "system", content: input.systemPrompt },
            { role: "user", content: input.userPrompt },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => res.statusText);
        throw new Error(`OpenAI HTTP ${res.status}: ${errText.slice(0, 260)}`);
      }

      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) {
        throw new Error("OpenAI returned empty response content.");
      }
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  async generateText(input: LLMGenerationInput): Promise<string> {
    const apiKey = env.OPENAI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is not configured.");
    }

    const models = Array.from(
      new Set([this.model, "gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"])
    );

    let lastErr: Error | null = null;
    for (const m of models) {
      try {
        return await this.callChat(apiKey, m, input, Boolean(input.jsonMode));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (input.jsonMode && msg.includes("HTTP 400")) {
          try {
            return await this.callChat(apiKey, m, input, false);
          } catch (innerErr) {
            lastErr = innerErr instanceof Error ? innerErr : new Error(String(innerErr));
            continue;
          }
        }
        lastErr = err instanceof Error ? err : new Error(msg);
      }
    }
    throw lastErr ?? new Error("OpenAI request failed.");
  }
}

export class LocalPlaceholderTTSProvider implements TTSProvider {
  readonly name = "browser-speech-synthesis";
  async synthesizeSpeech(_text: string): Promise<null> {
    void _text;
    return null;
  }
}

const geminiProvider = new GeminiLLMProvider();
const groqProvider = new GroqLLMProvider();
const openaiProvider = new OpenAILLMProvider();
const ttsProvider = new LocalPlaceholderTTSProvider();

const allLlmProviders: (GeminiLLMProvider | GroqLLMProvider | OpenAILLMProvider)[] = [
  geminiProvider,
  groqProvider,
  openaiProvider,
];

export function getAiProvidersMetadata() {
  return {
    defaultProvider: env.DEFAULT_AI_PROVIDER,
    providers: [
      {
        id: "gemini" as const,
        label: "Google Gemini",
        model: geminiProvider.model,
        configured: geminiProvider.isConfigured(),
      },
      {
        id: "groq" as const,
        label: "Groq Cloud",
        model: groqProvider.model,
        configured: groqProvider.isConfigured(),
      },
      {
        id: "openai" as const,
        label: "OpenAI",
        model: openaiProvider.model,
        configured: openaiProvider.isConfigured(),
      },
    ],
  };
}

export function resolveProviderOrder(
  requested?: AiProviderId
): (GeminiLLMProvider | GroqLLMProvider | OpenAILLMProvider)[] {
  const preferred = requested ?? env.DEFAULT_AI_PROVIDER;
  const ordered = [
    ...allLlmProviders.filter((p) => p.id === preferred),
    ...allLlmProviders.filter((p) => p.id !== preferred),
  ];
  return ordered.filter((p) => p.isConfigured());
}

export async function generateWithAiProvider(
  input: LLMGenerationInput
): Promise<LLMGenerationResult | null> {
  const candidates = resolveProviderOrder(input.provider);
  if (candidates.length === 0) return null;

  for (const provider of candidates) {
    try {
      const text = await provider.generateText(input);
      return {
        text,
        providerUsed: provider.id,
        modelUsed: provider.model,
      };
    } catch (err) {
      if (env.NODE_ENV !== "test") {
        console.warn(
          `[AI Provider] ${provider.id} failed:`,
          err instanceof Error ? err.message : err
        );
      }
    }
  }
  return null;
}

export async function generateJsonWithAiProvider<T>(
  input: LLMGenerationInput
): Promise<{
  data: T;
  providerUsed: AiProviderId;
  modelUsed: string;
} | null> {
  const candidates = resolveProviderOrder(input.provider);
  if (candidates.length === 0) return null;

  for (const provider of candidates) {
    try {
      const raw = await provider.generateText({ ...input, jsonMode: true });
      const cleaned = extractJsonFromText(raw);
      const parsed = JSON.parse(cleaned) as T;
      return {
        data: parsed,
        providerUsed: provider.id,
        modelUsed: provider.model,
      };
    } catch (err) {
      if (env.NODE_ENV !== "test") {
        console.warn(
          `[AI Provider JSON] ${provider.id} failed:`,
          err instanceof Error ? err.message : err
        );
      }
    }
  }
  return null;
}

export const aiProviders = {
  gemini: geminiProvider,
  groq: groqProvider,
  openai: openaiProvider,
  llm: (geminiProvider.isConfigured()
    ? geminiProvider
    : groqProvider.isConfigured()
      ? groqProvider
      : openaiProvider) as LLMProvider,
  stt: groqProvider as STTProvider,
  tts: ttsProvider as TTSProvider,
};
