import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EMAIL_LOGO_HEIGHT,
  EMAIL_LOGO_WIDTH,
  emailLogoFooterHtml,
  withEmailLogoFooter,
} from "@/lib/email-footer";

describe("email logo footer", () => {
  it("uses an absolute logo URL with explicit, aspect-correct dimensions", () => {
    const footer = emailLogoFooterHtml();
    expect(footer).toContain('src="https://nevadaappearances.com/logo.png"');
    expect(footer).toContain(`width="${EMAIL_LOGO_WIDTH}"`);
    expect(footer).toContain(`height="${EMAIL_LOGO_HEIGHT}"`);
    expect(EMAIL_LOGO_WIDTH / EMAIL_LOGO_HEIGHT).toBeCloseTo(993 / 161, 0);
    expect(footer).toContain('alt="Nevada Appearances"');
  });

  it("appends the footer at the end of the body exactly once", () => {
    const once = withEmailLogoFooter("<p>Hello</p>\n  ");
    expect(once.startsWith("<p>Hello</p>\n")).toBe(true);
    expect(once.trimEnd().endsWith("</table>")).toBe(true);
    expect(withEmailLogoFooter(once)).toBe(once);
  });

  it("matches the copy in scripts/send-match-emails.mjs", () => {
    const script = readFileSync(
      resolve(__dirname, "../../scripts/send-match-emails.mjs"),
      "utf8"
    );
    expect(script).toContain(emailLogoFooterHtml());
  });
});
