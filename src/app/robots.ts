import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/manage/"],
      },
      {
        userAgent: "GPTBot",
        allow: ["/", "/llms.txt", "/en", "/ar", "/ja", "/zh", "/es"],
      },
      {
        userAgent: "ChatGPT-User",
        allow: ["/", "/llms.txt", "/en"],
      },
      {
        userAgent: "PerplexityBot",
        allow: ["/", "/llms.txt", "/en"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
