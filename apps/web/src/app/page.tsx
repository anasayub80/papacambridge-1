import { BoardDiscoverySection } from "@/components/home/board-discovery";
import { CoursesSection } from "@/components/home/courses-section";
import { HeroSection } from "@/components/home/hero-section";
import { ProSection } from "@/components/home/pro-section";
import { ResourcesShowcaseSection } from "@/components/home/resources-showcase";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <BoardDiscoverySection />
      <ResourcesShowcaseSection />
      <CoursesSection />
      <ProSection />
    </>
  );
}
