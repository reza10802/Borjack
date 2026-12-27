import HeroSlider from "@/components/HeroSlider";
import CategorySection from "@/components/CategorySection";
import BrandBanners from "@/components/BrandBanners";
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
      <HeroSlider />

      <CategorySection />

      <BrandBanners />

      <SpecialOffers />

      <ProductGrid />
    </div>
  );
}
