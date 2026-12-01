import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.RULEBOOK_PUBLIC_ORIGIN ?? "http://localhost:3000";
  return ["", "/pitch"].map((path) => ({ url: `${origin}${path}` }));
}
