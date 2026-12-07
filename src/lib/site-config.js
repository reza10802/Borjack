export const BASE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://borjak.site"
)
  .trim()
  .replace(/\/+$/, "");

export const SITE_NAME = "برجک";
export const SITE_BRAND_LATIN = "Borjak";

export const SITE_TITLE = "برجک | فروشگاه اینترنتی Borjak";

export const SITE_DESCRIPTION =
  "برجک (Borjak)، فروشگاه اینترنتی کالاهای متنوع از تأمین‌کنندگان مختلف؛ مشاهده محصولات، بررسی مشخصات و قیمت و ثبت سفارش آنلاین.";

export function absoluteUrl(path = "/") {
  return new URL(path, `${BASE_URL}/`).toString();
}