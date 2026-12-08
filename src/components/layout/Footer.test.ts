import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FOOTER_COURTHOUSE_LINKS, Footer } from "./Footer";

const html = renderToStaticMarkup(createElement(Footer));

function sectionClass(marker: string): string {
  const at = html.indexOf(marker);
  expect(at).toBeGreaterThan(-1);
  const open = html.lastIndexOf('<div class="grid', at);
  return open === -1 ? "" : html.slice(open, html.indexOf(">", open));
}

describe("Footer", () => {
  it("still renders every SEO link for the website", () => {
    for (const link of FOOTER_COURTHOUSE_LINKS) {
      expect(html).toContain(`href="${link.href}"`);
    }
    expect(html).toContain('href="/appearance-attorney-jobs"');
    expect(html).toContain('href="/counties"');
  });

  it("hides the SEO link grid only in the iOS app", () => {
    expect(sectionClass("Courthouse guides")).toContain("native:hidden");
    expect(sectionClass("For hiring firms")).toContain("native:hidden");
  });

  it("keeps Terms, Privacy and Contact outside the hidden grid", () => {
    const grid = html.indexOf('<div class="grid');
    const gridEnd = html.indexOf("Courthouse guides");
    for (const href of ["/terms", "/privacy", "/contact"]) {
      const last = html.lastIndexOf(`href="${href}"`);
      expect(last).toBeGreaterThan(gridEnd);
      expect(last).toBeGreaterThan(grid);
    }
  });
});
