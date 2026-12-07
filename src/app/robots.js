import { BASE_URL } from "@/lib/site-config";

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",

        allow: "/",

        disallow: [
          "/api/",
          "/admin/",
          "/dashboard/",
          "/supplier/",
          "/profile/",
          "/login",
          "/register",
          "/cart",
          "/checkout",
        ],
      },
    ],

    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}