import type { MetadataRoute } from "next";
import { S3_CHAPTERS } from "@/data/s3-grammar";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://bhashabridge.local";
  const staticRoutes = [
    "",
    "/foundation",
    "/essentials",
    "/grammar",
    "/vocabulary",
    "/word-forms",
    "/sentences",
    "/practice",
    "/flashcards",
  ].map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.85,
  }));

  const grammarRoutes = S3_CHAPTERS.map((ch) => ({
    url: `${baseUrl}/grammar/${ch.slug}`,
    changeFrequency: "monthly" as const,
    priority: ch.hasFullLesson ? 0.8 : 0.6,
  }));

  return [...staticRoutes, ...grammarRoutes];
}
