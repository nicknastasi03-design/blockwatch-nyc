import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://www.checkmyblock.me", changeFrequency: "weekly", priority: 1 }];
}
