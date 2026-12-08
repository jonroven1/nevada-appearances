import { APP_NAME, APP_TAGLINE, CONTACT_EMAIL } from "@/lib/constants";
import { absoluteUrl, SITE_URL } from "@/lib/seo/site";

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

const NEVADA = {
  "@type": "AdministrativeArea",
  name: "Nevada",
  address: { "@type": "PostalAddress", addressRegion: "NV", addressCountry: "US" },
} as const;

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: APP_NAME,
    url: SITE_URL,
    logo: absoluteUrl("/logo.png"),
    image: absoluteUrl("/og.png"),
    description: APP_TAGLINE,
    email: CONTACT_EMAIL,
    areaServed: NEVADA,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: CONTACT_EMAIL,
      url: absoluteUrl("/contact"),
      areaServed: "US-NV",
      availableLanguage: "English",
    },
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: APP_NAME,
    url: SITE_URL,
    description: APP_TAGLINE,
    inLanguage: "en-US",
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function faqPageJsonLd(
  faqs: { question: string; answer: string }[],
  pageUrl: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: pageUrl,
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function breadcrumbJsonLd(
  items: { name: string; path: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

function parseNevadaAddress(address: string) {
  const postalCode = address.match(/\b(\d{5})(?:-\d{4})?\b/)?.[1];
  const streetAddress = address.replace(/,?\s*NV\s+\d{5}(?:-\d{4})?$/, "");
  return { postalCode, streetAddress };
}

export function governmentOfficeJsonLd({
  name,
  city,
  address,
  path,
  type = "GovernmentOffice",
}: {
  name: string;
  city: string;
  address: string;
  path: string;
  type?: "GovernmentOffice" | "Courthouse";
}) {
  const { postalCode, streetAddress } = parseNevadaAddress(address);

  return {
    "@context": "https://schema.org",
    "@type": type,
    name,
    url: absoluteUrl(path),
    address: {
      "@type": "PostalAddress",
      streetAddress,
      addressLocality: city,
      addressRegion: "NV",
      ...(postalCode ? { postalCode } : {}),
      addressCountry: "US",
    },
  };
}

export type DayOfWeek =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

/** Opening hours in 24h "HH:MM", Pacific Time (the courthouse's local time). */
export interface OpeningHours {
  days: DayOfWeek[];
  opens: string;
  closes: string;
}

export function courthouseJsonLd({
  name,
  path,
  streetAddress,
  city,
  postalCode,
  telephone,
  openingHours,
  officialUrl,
  courtName,
}: {
  name: string;
  path: string;
  streetAddress: string;
  city: string;
  postalCode?: string;
  telephone?: string;
  openingHours?: OpeningHours[];
  officialUrl?: string;
  /** e.g. "Eighth Judicial District Court" */
  courtName?: string;
}) {
  const url = absoluteUrl(path);
  return {
    "@context": "https://schema.org",
    "@type": "Courthouse",
    "@id": `${url}#courthouse`,
    name,
    url,
    address: {
      "@type": "PostalAddress",
      streetAddress,
      addressLocality: city,
      addressRegion: "NV",
      ...(postalCode ? { postalCode } : {}),
      addressCountry: "US",
    },
    ...(telephone ? { telephone } : {}),
    ...(openingHours?.length
      ? {
          openingHoursSpecification: openingHours.map((h) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: h.days.map((d) => `https://schema.org/${d}`),
            opens: h.opens,
            closes: h.closes,
          })),
        }
      : {}),
    ...(officialUrl ? { sameAs: [officialUrl] } : {}),
    ...(courtName
      ? { parentOrganization: { "@type": "GovernmentOrganization", name: courtName } }
      : {}),
  };
}

/**
 * Nevada Appearances is a marketplace, not a law firm, so service pages
 * use Service (provided by the Organization) rather than LegalService, which
 * schema.org models as a LocalBusiness with a storefront address.
 */
export function serviceJsonLd({
  name,
  description,
  path,
  serviceType,
  areaServed,
}: {
  name: string;
  description: string;
  path: string;
  serviceType: string;
  /** County or city name; defaults to statewide Nevada. */
  areaServed?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${absoluteUrl(path)}#service`,
    name,
    description,
    url: absoluteUrl(path),
    serviceType,
    category: "Legal services marketplace",
    provider: { "@id": ORGANIZATION_ID },
    areaServed: areaServed
      ? {
          "@type": "AdministrativeArea",
          name: areaServed,
          containedInPlace: NEVADA,
        }
      : NEVADA,
    audience: {
      "@type": "BusinessAudience",
      audienceType: "Law firms and attorneys",
    },
  };
}

export function contactPageJsonLd({
  path,
  description,
}: {
  path: string;
  description: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: `Contact ${APP_NAME}`,
    description,
    url: absoluteUrl(path),
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": ORGANIZATION_ID },
  };
}

export function jobPostingCollectionJsonLd({
  name,
  description,
  path,
  occupationName = "Appearance Attorney",
  occupationDescription = "Nevada-licensed attorney providing court appearance and deposition coverage on a freelance or per diem basis.",
}: {
  name: string;
  description: string;
  path: string;
  occupationName?: string;
  occupationDescription?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url: absoluteUrl(path),
    isPartOf: { "@id": WEBSITE_ID },
    about: {
      "@type": "Occupation",
      name: occupationName,
      occupationalCategory: "23-1011.00",
      description: occupationDescription,
    },
  };
}
