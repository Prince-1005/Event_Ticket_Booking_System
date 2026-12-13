/**
 * Generates deterministic Brutalist Swiss-poster SVG composition parameters
 * per event code & category so EventPosterTile artwork stays sharp, instant,
 * theme-consistent, and zero-external-image-dependency.
 */

export interface PosterComposition {
  bgVariant: "signal" | "cobalt" | "void" | "warning";
  gridAngle: number;
  barsCount: number;
  circleOffsetX: number;
  circleOffsetY: number;
  codeNumber: string;
}

export function getPosterComposition(eventCode: string, category: string): PosterComposition {
  let sum = 0;
  for (let i = 0; i < eventCode.length; i += 1) {
    sum += eventCode.charCodeAt(i) * (i + 1);
  }

  const catLower = category.toLowerCase();
  let bgVariant: PosterComposition["bgVariant"] = "void";
  if (catLower.includes("concert") || catLower.includes("music")) bgVariant = "signal";
  else if (catLower.includes("conference") || catLower.includes("tech")) bgVariant = "cobalt";
  else if (catLower.includes("sports")) bgVariant = "warning";
  else bgVariant = sum % 2 === 0 ? "void" : "cobalt";

  const matchDigits = eventCode.match(/\d+/);
  const codeNumber = matchDigits ? matchDigits[0].slice(-3).padStart(3, "0") : String((sum % 899) + 100);

  return {
    bgVariant,
    gridAngle: (sum % 4) * 15 - 15,
    barsCount: 4 + (sum % 4),
    circleOffsetX: 55 + (sum % 30),
    circleOffsetY: 22 + (sum % 45),
    codeNumber,
  };
}
