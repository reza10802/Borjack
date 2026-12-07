import "./globals.css";

import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import ThemeProvider from "@/context/ThemeProvider";
import SWRegister from "./sw-register";
import InstallPrompt from "@/components/pwa/InstallPrompt";
import CustomerAssistant from "@/components/assistant/CustomerAssistant";
import { safeJsonLd } from "@/lib/json-ld";
import { UIProvider } from "@/context/UIContext";

import {
  BASE_URL,
  SITE_NAME,
  SITE_BRAND_LATIN,
  SITE_TITLE,
  SITE_DESCRIPTION,
  absoluteUrl,
} from "@/lib/site-config";

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": absoluteUrl("/#organization"),

  name: SITE_NAME,
  alternateName: SITE_BRAND_LATIN,

  description: SITE_DESCRIPTION,

  url: absoluteUrl("/"),
  logo: absoluteUrl("/images/logo.png"),

  sameAs: [
    "https://instagram.com/borjaklab",
    "https://t.me/borjakhq",
  ],

  contactPoint: [
    {
      "@type": "ContactPoint",
      telephone: "+989116001260",
      contactType: "customer service",
      areaServed: "IR",
      availableLanguage: "fa",
    },
    {
      "@type": "ContactPoint",
      telephone: "+989038775616",
      contactType: "customer service",
      areaServed: "IR",
      availableLanguage: "fa",
    },
  ],
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": absoluteUrl("/#website"),

  name: SITE_NAME,
  alternateName: SITE_BRAND_LATIN,

  url: absoluteUrl("/"),
  inLanguage: "fa-IR",

  publisher: {
    "@id": absoluteUrl("/#organization"),
  },
};

export const metadata = {
  metadataBase: new URL(BASE_URL),

  applicationName: SITE_NAME,

  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },

  description: SITE_DESCRIPTION,

  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: absoluteUrl("/"),
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/images/og-image.png",
        width: 1200,
        height: 630,
        alt: "فروشگاه اینترنتی برجک Borjak",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/images/og-image.png",
        alt: "فروشگاه اینترنتی برجک Borjak",
      },
    ],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col">
        <SWRegister />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd(organizationJsonLd),
          }}
        />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd(websiteJsonLd),
          }}
        />

        <ThemeProvider>
          <UIProvider>
            <AuthProvider>
              <CartProvider>
                {children}
                <InstallPrompt />
                <CustomerAssistant />
              </CartProvider>
            </AuthProvider>
          </UIProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}