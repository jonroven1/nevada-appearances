import { APP_NAME } from "@/lib/constants";
import { absoluteUrl, SITE_URL } from "@/lib/seo/site";

/** Source asset is 993×161; render at a width that reads well on mobile mail clients. */
export const EMAIL_LOGO_WIDTH = 180;
export const EMAIL_LOGO_HEIGHT = Math.round((EMAIL_LOGO_WIDTH * 161) / 993);

const FOOTER_MARKER = "<!-- nv-email-logo-footer -->";

export function emailLogoFooterHtml(): string {
  // Absolute production URL: mail clients fetch images from the public site,
  // never from the sending host. Explicit width/height attributes keep Outlook
  // from rendering the image at its native 993px.
  return `${FOOTER_MARKER}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:32px;border-top:1px solid #e5e7eb;padding-top:16px;">
  <tr>
    <td>
      <a href="${SITE_URL}" style="text-decoration:none;">
        <img src="${absoluteUrl("/logo.png")}" alt="${APP_NAME}" width="${EMAIL_LOGO_WIDTH}" height="${EMAIL_LOGO_HEIGHT}" style="display:block;width:${EMAIL_LOGO_WIDTH}px;max-width:100%;height:auto;border:0;outline:none;" />
      </a>
    </td>
  </tr>
</table>`;
}

/** Append the logo footer to an email body (once). */
export function withEmailLogoFooter(html: string): string {
  if (html.includes(FOOTER_MARKER)) return html;
  return `${html.trimEnd()}\n${emailLogoFooterHtml()}`;
}
