import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { COMPETITIONS } from "@/lib/competitions";
import robots from "./robots";
import sitemap from "./sitemap";

const site = "https://marcador-xi.vercel.app";

describe("public web files", () => {
  it("lists every competition once and leaves personal pages out", () => {
    const urls = sitemap().map((entry) => entry.url);
    for (const { slug } of [...COMPETITIONS, { slug: "nba" }])
      expect(urls).toContain(`${site}/${slug}/2026`);
    expect(urls).toEqual(expect.arrayContaining([`${site}/acerca`, `${site}/estado`]));
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.filter((url) => /seguimiento|mi-once|quinteto|\/api\//.test(url))).toEqual([]);
  });

  it("points crawlers to the sitemap and away from the API", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: `${site}/sitemap.xml`,
    });
  });
});

describe("security headers", () => {
  it("protects every route and only allows the crest hosts as external images", async () => {
    const [rule] = await nextConfig.headers!();
    const headers = Object.fromEntries(rule.headers.map(({ key, value }) => [key, value]));
    expect(rule.source).toBe("/(.*)");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    const csp = headers["Content-Security-Policy"];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp.match(/https:\/\/[^\s;]+/g)?.sort()).toEqual([
      "https://crests.football-data.org",
      "https://sports.bzzoiro.com",
    ]);
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
