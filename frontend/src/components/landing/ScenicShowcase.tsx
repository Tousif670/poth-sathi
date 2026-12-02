"use client";

/**
 * ScenicShowcase — classy bento gallery of 3 Cox's Bazar coastal photos.
 *
 * Photos live in `frontend/public/images/` and are statically imported so
 * Next.js resolves the correct URL (including the GitHub Pages basePath) and
 * generates a blur placeholder. Each card keeps a soft gradient underneath the
 * photo, and if an image ever fails to load the gradient is shown instead, so
 * a broken image icon never appears.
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

function SceneCard({
  scene,
  locale,
  priority = false,
  sizes,
  className,
}: {
  scene: Scene;
  locale: Locale;
  priority?: boolean;
  sizes: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <figure
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border/60 shadow-md shadow-black/5",
        className,
      )}
      style={{ backgroundImage: scene.gradient }}
      data-testid={`landing-scene-${scene.id}`}
    >
      {!failed && (
        <Image
          src={scene.image}
          alt={scene.alt[locale]}
          fill
          sizes={sizes}
          priority={priority}
          placeholder="blur"
          onError={() => setFailed(true)}
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
      )}
      {/* Soft bottom fade so the caption stays legible on bright photos. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/35 to-transparent" />
      <figcaption className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-medium text-white shadow-sm backdrop-blur-md sm:text-sm">
        {scene.caption[locale]}
      </figcaption>
    </figure>
  );
}

export function ScenicShowcase({ locale }: { locale: Locale }) {
  const [featured, second, third] = SCENES;

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:grid-rows-2 sm:gap-4"
      data-testid="landing-scenic-showcase"
    >
      <SceneCard
        scene={featured}
        locale={locale}
        priority
        sizes="(min-width: 1024px) 340px, (min-width: 640px) 60vw, 100vw"
        className="col-span-2 aspect-[4/3] sm:col-span-3 sm:row-span-2 sm:aspect-auto sm:min-h-[340px] lg:min-h-[380px]"
      />
      <SceneCard
        scene={second}
        locale={locale}
        sizes="(min-width: 1024px) 220px, (min-width: 640px) 40vw, 50vw"
        className="aspect-[4/5] sm:col-span-2 sm:aspect-auto"
      />
      <SceneCard
        scene={third}
        locale={locale}
        sizes="(min-width: 1024px) 220px, (min-width: 640px) 40vw, 50vw"
        className="aspect-[4/5] sm:col-span-2 sm:aspect-auto"
      />
    </div>
  );
}
