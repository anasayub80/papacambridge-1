import { ArtLoader } from "@/components/home/art-loader";
import { ClosingSection, CoursesBand, JumpNav, ProBand } from "@/components/home/home-bands";
import { HeroSection } from "@/components/home/hero-section";
import { ResourcesOverviewSection } from "@/components/home/resources-overview";
import { StudyPacksCarousel } from "@/components/home/study-packs-carousel";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ResourcesOverviewSection />
      <StudyPacksCarousel />
      <JumpNav />
      <CoursesBand />
      <ProBand />
      <ClosingSection />
      <ArtLoader />
    </>
  );
}
