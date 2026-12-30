import HeroSlider from "@/components/HeroSlider";
import CategorySection from "@/components/CategorySection";
import BrandBanners from "@/components/BrandBanners";
import ExploreMoreBanners from "@/components/ExploreMoreBanners";
import SpecialOffers from "@/components/SpecialOffers";
import ProductGrid from "@/components/ProductGrid";

import {
  SITE_DESCRIPTION,
} from "@/lib/site-config";

export const dynamic = "force-dynamic";

export const metadata = {
  description: SITE_DESCRIPTION,

  alternates: {
    canonical: "/",
  },
};

export default function Home() {
  return (
    <div className="container-page py-6">
      <h1 className="mb-4 text-center text-lg font-black tracking-tight text-[var(--color-text)] sm:text-xl">
        فروشگاه اینترنتی برجک <span className="text-[var(--color-text-muted)]">(Borjak)</span>
      </h1>

      <HeroSlider />

      <BrandBanners />

      <CategorySection />

      <SpecialOffers />

      <ExploreMoreBanners />

      <ProductGrid />
    </div>
  );
}
