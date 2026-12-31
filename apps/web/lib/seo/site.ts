import type { Metadata } from "next";
import { getCityCopies } from "@/lib/data/city-content";
import { getPublishedNotes } from "@/lib/data/desk-notes-content";
import { getLaneCopies } from "@/lib/data/lane-content";
import { getPages } from "@/lib/data/pages-content";
import { getServices } from "@/lib/data/services-content";

export const SITE_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://hulakico.com").replace(/\/$/, "");
export const SITE_NAME = "HULAKICO LOGISTICS";
export const SITE_TAGLINE = `${SITE_NAME} · Courier & Cargo from Nepal to the World`;
export const SITE_DESCRIPTION =
  "HULAKICO LOGISTICS is a courier and cargo company in Thamel, Kathmandu. Send parcels and documents across Nepal and abroad, with the price before you book.";

const SHARE_IMAGE = { url: "/home/hero-handover.jpg", alt: "Courier handing a parcel at the door" };

type PublicPath = { path: string; changeFrequency: "weekly" | "monthly"; priority: number };

export function siteUrl(path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return clean === "/" ? SITE_ORIGIN : `${SITE_ORIGIN}${clean}`;
}

function entry(path: string, changeFrequency: PublicPath["changeFrequency"], priority: number): PublicPath {
  return { path, changeFrequency, priority };
}

/** Public marketing URLs for the sitemap. Admin, account, and booking stay out. */
export async function listPublicPaths(): Promise<PublicPath[]> {
  try {
    const [services, notes, pages, cities, lanes] = await Promise.all([
      getServices(),
      getPublishedNotes(),
      getPages(),
      getCityCopies(),
      getLaneCopies(),
    ]);
    return [
      entry("/", "weekly", 1),
      entry("/contact", "monthly", 0.8),
      entry("/notes", "weekly", 0.7),
      ...services.map((item) => entry(`/services/${item.slug}`, "weekly", 0.8)),
      ...notes.map((item) => entry(`/notes/${item.slug}`, "weekly", 0.6)),
      ...pages.filter((item) => !item.standalone).map((item) => entry(`/${item.slug}`, "monthly", 0.5)),
      ...cities.map((item) => entry(`/services/domestic/${item.slug}`, "monthly", 0.6)),
      ...lanes.map((item) => entry(`/services/international/${item.slug}`, "monthly", 0.6)),
    ];
  } catch (error) {
    console.error("[site.ts:listPublicPaths]", error instanceof Error ? error.message : error);
    return [entry("/", "weekly", 1), entry("/contact", "monthly", 0.8)];
  }
}

export function siteMetadata(): Metadata {
  return {
    metadataBase: new URL(SITE_ORIGIN),
    title: { default: SITE_TAGLINE, template: "%s" },
    description: SITE_DESCRIPTION,
    applicationName: SITE_NAME,
    openGraph: {
      type: "website",
      locale: "en_NP",
      url: SITE_ORIGIN,
      siteName: SITE_NAME,
      title: SITE_TAGLINE,
      description: SITE_DESCRIPTION,
      images: [{ url: "/home/hero-handover.jpg", alt: "Courier handing a parcel at the door" }],
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_TAGLINE,
      description: SITE_DESCRIPTION,
      images: ["/home/hero-handover.jpg"],
    },
    robots: { index: true, follow: true },
  };
}

/** Every page title ends with the full company name; older titles that carry the short name are upgraded here. */
function brandTitle(title: string): string {
  if (title.includes(SITE_NAME)) return title;
  return `${title.replace(/\s*·\s*Hulakico( Logistics)?$/i, "")} · ${SITE_NAME}`;
}

/**
 * Per-page metadata: its own canonical address and share card. Without this every page
 * inherits the homepage canonical and Google treats them all as copies of the homepage.
 */
export function pageMeta(
  path: string,
  pageTitle: string,
  description?: string,
  options: { noIndex?: boolean; image?: string; imageAlt?: string } = {},
): Metadata {
  const url = siteUrl(path);
  const title = brandTitle(pageTitle);
  const image = { url: options.image || SHARE_IMAGE.url, alt: options.imageAlt || SHARE_IMAGE.alt };
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_NP", url, title, description: description ?? SITE_DESCRIPTION, images: [image] },
    twitter: { card: "summary_large_image", title, description: description ?? SITE_DESCRIPTION, images: [image.url] },
    ...(options.noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}

/** Who we are, for Google, Bing, and AI search: the company and the website, linked to each other. */
export function organizationJsonLd(): string {
  const company = {
    "@type": "LocalBusiness",
    "@id": `${SITE_ORIGIN}/#company`,
    name: SITE_NAME,
    alternateName: "Hulakico",
    description: SITE_DESCRIPTION,
    url: SITE_ORIGIN,
    image: siteUrl(SHARE_IMAGE.url),
    email: "info@hulakico.com",
    telephone: "+9779851012358",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Keshar Mahal Marga, Thamel",
      addressLocality: "Kathmandu",
      addressCountry: "NP",
    },
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:00", closes: "17:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:00", closes: "15:00" },
    ],
    areaServed: { "@type": "Country", name: "Nepal" },
  };
  const website = {
    "@type": "WebSite",
    "@id": `${SITE_ORIGIN}/#website`,
    name: SITE_NAME,
    alternateName: ["Hulakico", "hulakico.com"],
    url: siteUrl("/"),
    publisher: { "@id": company["@id"] },
  };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [company, website] });
}
