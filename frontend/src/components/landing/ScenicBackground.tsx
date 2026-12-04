"use client";

/**
 * ScenicBackground — full-viewport, 3-panel split background of Cox's Bazar.
 *
 * The three photos sit edge-to-edge behind the landing content: three
 * full-height vertical panels on desktop, three stacked bands on mobile.
 * Photos are statically imported so Next.js resolves the correct URL
 * (including the GitHub Pages basePath) and generates blur placeholders.
 * Each panel keeps a coastal gradient underneath, so if an image fails to
 * load the gradient shows instead of a broken image icon.
 */

import Image, { type StaticImageData } from "next/image";
import { useState } from "react";
import cox1 from "../../../public/images/cox-1.jpg";
import cox2 from "../../../public/images/cox-2.jpg";
import cox3 from "../../../public/images/cox-3.jpg";
import { cn } from "@/lib/utils";

type Locale = "bn" | "en";

type Scene = {
  id: string;
  image: StaticImageData;
  caption: { bn: string; en: string };
  alt: { bn: string; en: string };
  gradient: string;
};

const SCENES: Scene[] = [
  {
    id: "sunset-sampan",
    image: cox2,
    caption: { bn: "সূর্যাস্তে সাম্পান নৌকা", en: "Sunset & Sampan" },
    alt: {
      bn: "সূর্যাস্তের আলোয় সৈকতে একটি ঐতিহ্যবাহী সাম্পান নৌকা",
      en: "A traditional sampan boat on the beach at golden sunset",
    },
    gradient: "linear-gradient(170deg, #fde68a 0%, #fb923c 45%, #be185d 100%)",
  },
  {
    id: "shoreline",
    image: cox3,
    caption: { bn: "নীল আকাশ ও সমুদ্র সৈকত", en: "Blue Sky & Shoreline" },
    alt: {
      bn: "নীল আকাশ, সাদা মেঘ ও ঝাউবন ঘেরা সমুদ্র সৈকত",
      en: "Sea waves along a palm-lined beach under a blue sky",
    },
    gradient: "linear-gradient(160deg, #5eead4 0%, #0ea5e9 55%, #0f766e 100%)",
  },
  {
    id: "seashells",
    image: cox1,
    caption: { bn: "তারামাছ ও ঝিনুক", en: "Starfish & Seashells" },
    alt: {
      bn: "সৈকতের বালিতে তারামাছ ও ঝিনুক",
      en: "Starfish and seashells on the beach sand",
    },
    gradient: "linear-gradient(165deg, #fed7aa 0%, #a8a29e 50%, #44403c 100%)",
  },
];

function ScenePanel({
  scene,
  locale,
  index,
}: {
  scene: Scene;
  locale: Locale;
  index: number;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <figure
      className={cn(
        "relative h-full w-full overflow-hidden",
        // Hairline dividers between panels for a crisp editorial split.
        index > 0 && "border-t border-white/15 lg:border-l lg:border-t-0",
      )}
      style={{ backgroundImage: scene.gradient }}
      data-testid={`landing-scene-${scene.id}`}
    >
      {!failed && (
        <Image
          src={scene.image}
          alt={scene.alt[locale]}
          fill
          priority
          sizes="(min-width: 1024px) 34vw, 100vw"
          placeholder="blur"
          onError={() => setFailed(true)}
          className="scenic-kenburns object-cover"
          style={{ animationDelay: `${index * -6}s` }}
        />
      )}
      <figcaption className="absolute bottom-4 left-4 hidden max-w-[calc(100%-2rem)] truncate rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium tracking-wide text-white/90 shadow-sm backdrop-blur-md lg:block">
        {scene.caption[locale]}
      </figcaption>
    </figure>
  );
}

export function ScenicBackground({ locale }: { locale: Locale }) {
  return (
    <div
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-slate-950"
      data-testid="landing-scenic-background"
    >
      <div className="grid h-full w-full grid-rows-3 lg:grid-cols-3 lg:grid-rows-1">
        {SCENES.map((scene, i) => (
          <ScenePanel key={scene.id} scene={scene} locale={locale} index={i} />
        ))}
      </div>

      {/* Coastal overlay: dark teal wash + left-weighted shade for the brand copy. */}
      <div className="absolute inset-0 bg-slate-950/45" />
      <div className="absolute inset-0 bg-gradient-to-br from-teal-950/60 via-slate-950/20 to-cyan-950/50" />
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/55 via-transparent to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-slate-950/60 to-transparent" />
    </div>
  );
}
