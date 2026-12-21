import type { MetadataRoute } from "next";
import { absolute } from "@/lib/site";
export default function robots(): MetadataRoute.Robots {
  const preview = process.env.VERCEL_ENV === "preview";
  return { rules: { userAgent: "*", ...(preview ? { disallow: "/" } : { allow: "/", disallow: "/api/" }) }, ...(preview ? {} : { sitemap: absolute("/sitemap.xml") }) };
}
