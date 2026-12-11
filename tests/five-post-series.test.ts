import assert from "node:assert/strict";
import { test } from "node:test";
import type { BusinessContext } from "../src/lib/business-types";
import { fivePostRoles, generateFivePostSeries } from "../src/lib/server/five-post-series.server";

const businessContext: BusinessContext = {
  brandId: "brand-test",
  businessType: "bakery_cafe",
  businessTypeLabel: "Pékség",
  brandName: "Példa Pékség",
  industry: "pékség",
  website: "",
  region: "",
  language: "magyar",
  products: "kenyér",
  services: "",
  offers: "",
  audience: "",
  tone: "közvetlen",
  ctaStyle: "",
  preferredPhrases: "",
  avoidedPhrases: "",
  learnedBrandVoice: "",
  address: "",
  openingHours: "",
  guardrails: "",
  brandDescription: "",
};

const openings = [
  "Kenyér reggelire.",
  "Egy szelet kenyér az asztalon.",
  "Kenyér az uzsonnához.",
  "Mikor ennél kenyeret?",
  "Mi kerül a kenyér mellé?",
];
const posts = fivePostRoles.map((role, index) => ({
  role,
  title: openings[index],
  content: `${openings[index]}\nTe mivel ennéd?`,
  cta: "Te mivel ennéd?",
  hashtags: ["#kenyér"],
  graphic: { headline: "Kenyér", body: "", cta: "" },
}));
const response = (result: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(result) } }] });

test("the five-post response normalizes omitted review lists and detects graphic placeholders", async () => {
  const withPlaceholder = posts.map((post, index) =>
    index === 0 ? { ...post, graphic: { ...post.graphic, body: "[cím]" } } : post,
  );
  const result = await generateFivePostSeries(
    { businessContext, platform: "facebook", topic: "Kenyér" },
    async () => response({ posts: withPlaceholder }),
  );
  assert.deepEqual(result.posts.map((post) => post.role), [...fivePostRoles]);
  assert.ok(result.posts[0].ellenorizendo.some((warning) => warning.includes("cím")));
  assert.deepEqual(result.posts[1].ellenorizendo, []);
});

test("a missing role triggers one repair and never returns a partial series", async () => {
  let calls = 0;
  const result = await generateFivePostSeries(
    { businessContext, platform: "facebook", topic: "Kenyér" },
    async () => response({ posts: ++calls === 1 ? posts.slice(0, 4) : posts }),
  );
  assert.equal(calls, 2);
  assert.equal(result.posts.length, 5);
});
