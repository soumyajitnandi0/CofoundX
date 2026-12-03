import type { IPosterAsset } from "../models/CampaignAsset.js";
import type { ICompany } from "../models/Company.js";
import { generatePosterRasterImage } from "../services/ai/image-provider.js";

export interface DynamicPosterSpec {
  title: string;
  format: IPosterAsset["format"];
  headline: string;
  subheadline: string;
  ctaText: string;
  backgroundColor?: string;
  accentColor?: string;
  textColor?: string;
  imagePrompt?: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines.slice(0, maxLines);
}

function contrastTextForHex(hex: string): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#000000";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? "#000000" : "#ffffff";
}

function buildPosterSvg(params: {
  width: number;
  height: number;
  background: string;
  accent: string;
  textColor: string;
  companyName: string;
  headline: string;
  subheadline: string;
  ctaText: string;
}): string {
  const {
    width,
    height,
    background,
    accent,
    textColor,
    companyName,
    headline,
    subheadline,
    ctaText,
  } = params;

  const badgeY = Math.round(height * 0.11);
  const titleLines = wrapLines(headline, width >= 1100 ? 34 : 24, 3);
  const subLines = wrapLines(subheadline, width >= 1100 ? 54 : 38, 2);
  const titleStartY = Math.round(height * 0.34);
  const lineHeight = 68;
  const subStartY = titleStartY + titleLines.length * lineHeight + 24;
  const ctaY = Math.min(height - 130, subStartY + subLines.length * 42 + 44);
  const ctaFillText = contrastTextForHex(accent);

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="72" y="${titleStartY + idx * lineHeight}" font-family="sans-serif" font-size="56" font-weight="900" fill="${escapeXml(textColor)}">${escapeXml(line)}</text>`
    )
    .join("\n  ");

  const subSvg = subLines
    .map(
      (line, idx) =>
        `<text x="72" y="${subStartY + idx * 40}" font-family="sans-serif" font-size="28" font-weight="500" fill="${escapeXml(textColor)}" opacity="0.88">${escapeXml(line)}</text>`
    )
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" rx="48" fill="${escapeXml(background)}" />
  <circle cx="${Math.round(width * 0.85)}" cy="${Math.round(height * 0.18)}" r="${Math.round(width * 0.15)}" fill="${escapeXml(accent)}" opacity="0.9" />
  <circle cx="${Math.round(width * 0.9)}" cy="${Math.round(height * 0.82)}" r="${Math.round(width * 0.1)}" fill="${escapeXml(accent)}" opacity="0.28" />
  <rect x="72" y="${badgeY}" width="${Math.min(460, Math.max(240, companyName.length * 18 + 72))}" height="54" rx="27" fill="${escapeXml(accent)}" />
  <text x="${72 + Math.min(460, Math.max(240, companyName.length * 18 + 72)) / 2}" y="${badgeY + 35}" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="800" fill="${escapeXml(ctaFillText)}">${escapeXml(companyName.toUpperCase())}</text>
  ${titleSvg}
  ${subSvg}
  <rect x="72" y="${ctaY}" width="${Math.min(460, Math.max(260, ctaText.length * 16 + 96))}" height="70" rx="35" fill="${escapeXml(accent)}" />
  <text x="${72 + Math.min(460, Math.max(260, ctaText.length * 16 + 96)) / 2}" y="${ctaY + 44}" text-anchor="middle" font-family="sans-serif" font-size="25" font-weight="800" fill="${escapeXml(ctaFillText)}">${escapeXml(ctaText)} →</text>
</svg>`;
}

function dimensionsForFormat(format: IPosterAsset["format"]): {
  width: number;
  height: number;
} {
  switch (format) {
    case "instagram_story_1080x1920":
      return { width: 1080, height: 1920 };
    case "email_banner_1200x628":
      return { width: 1200, height: 628 };
    case "instagram_square_1080":
    default:
      return { width: 1080, height: 1080 };
  }
}

export async function generateCampaignPosters(params: {
  company: ICompany;
  headline: string;
  valueHook: string;
  ctaText: string;
  postersSpec?: DynamicPosterSpec[];
}): Promise<IPosterAsset[]> {
  const { company, headline, valueHook, ctaText, postersSpec } = params;
  const paletteColors =
    company.brandColors && company.brandColors.length >= 4
      ? company.brandColors
      : ["#000000", "#f67adf", "#e0ef4a", "#504bef", "#fff4c4"];

  const specs: DynamicPosterSpec[] =
    postersSpec && postersSpec.length > 0
      ? postersSpec
      : [
          {
            title: `${company.name} — Instagram Square Hero`,
            format: "instagram_square_1080",
            headline,
            subheadline: valueHook,
            ctaText,
            backgroundColor: paletteColors[0] || "#000000",
            accentColor: paletteColors[1] || "#f67adf",
            textColor: "#ffffff",
          },
          {
            title: `${company.name} — Instagram Story`,
            format: "instagram_story_1080x1920",
            headline,
            subheadline: valueHook,
            ctaText,
            backgroundColor: paletteColors[3] || "#504bef",
            accentColor: paletteColors[2] || "#e0ef4a",
            textColor: "#ffffff",
          },
          {
            title: `${company.name} — Email Header Banner`,
            format: "email_banner_1200x628",
            headline,
            subheadline: valueHook,
            ctaText,
            backgroundColor: paletteColors[4] || "#fff4c4",
            accentColor: paletteColors[1] || "#f67adf",
            textColor: "#000000",
          },
        ];

  const baseTs = Date.now();
  return Promise.all(
    specs.map(async (s, idx) => {
      const dims = dimensionsForFormat(s.format);
      const bg =
        s.backgroundColor ||
        paletteColors[idx % paletteColors.length] ||
        "#000000";
      const accent =
        s.accentColor ||
        paletteColors[(idx + 1) % paletteColors.length] ||
        "#f67adf";
      const textColor = s.textColor || contrastTextForHex(bg);
      const posterId = `pst-${s.format.slice(0, 6)}-${baseTs}-${idx + 1}`;
      const imagePrompt =
        s.imagePrompt ||
        `Clean commercial photography & graphic marketing poster for ${company.name} (${company.sector}): "${s.headline}" — ${s.subheadline}, modern bold typography layout, studio lighting`;

      const generatedImage = await generatePosterRasterImage({
        posterId,
        prompt: imagePrompt,
        width: dims.width,
        height: dims.height,
      });

      return {
        posterId,
        title: s.title || `${company.name} Creative #${idx + 1}`,
        format: s.format,
        headline: s.headline,
        subheadline: s.subheadline,
        ctaText: s.ctaText || ctaText,
        palette: {
          background: bg,
          accent,
          text: textColor,
        },
        imagePrompt,
        imageUrl: generatedImage?.imageUrl,
        imageProvider: generatedImage?.imageProvider ?? "svg-layout",
        svgMarkup: buildPosterSvg({
          width: dims.width,
          height: dims.height,
          background: bg,
          accent,
          textColor,
          companyName: company.name,
          headline: s.headline,
          subheadline: s.subheadline,
          ctaText: s.ctaText || ctaText,
        }),
      };
    })
  );
}
