import { HeroSection } from "@/components/landing/HeroSection";
import { GameLibraryPreview } from "@/components/landing/GameLibraryPreview";

export default function Home() {
  return (
    <div className="min-h-screen">
      <HeroSection />
      <GameLibraryPreview />
    </div>
  );
}
