// AI-made images are recognised by their address, so no database column is
// needed: scripts/stock-add.ts stores them under this folder, and a file
// uploaded by hand straight from Gemini keeps its "Gemini_Generated" name.
export const AI_IMAGE_PREFIX = "ai-illustrations";

export function isAiIllustration(imageUrl: string): boolean {
  return imageUrl.includes(`/${AI_IMAGE_PREFIX}/`) || imageUrl.includes("Gemini_Generated");
}
