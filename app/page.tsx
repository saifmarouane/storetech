import { CategoryMenu, Hero, Incentives, IntroducingSection, Newsletter, ProductsSection } from "@/components";

// Product data comes from the separate API server. Render at request time so
// `next build` does not depend on localhost:3001 being available.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function Home() {
  return (
    <>
    <Hero />
    <IntroducingSection />
    <CategoryMenu />
    <ProductsSection />
    </>
  );
}
