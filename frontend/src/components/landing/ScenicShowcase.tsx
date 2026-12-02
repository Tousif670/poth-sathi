/**
 * ScenicShowcase — a clean, text-free visual container for 3 Cox's Bazar scenes.
 *
 * Each card renders a soft gradient by default. To show real photos, place
 * verified, properly licensed images in `frontend/public/landing/` and set the
 * `image` field below (e.g. "/landing/scene-1.jpg"). The gradient remains as a
 * graceful fallback layer underneath the photo.
 */

type Scene = {
  id: string;
  /** Accessible description only — never rendered as visible text. */
  alt: { bn: string; en: string };
  /** Optional path under /public, e.g. "/landing/scene-1.jpg". */
  image?: string;
  gradient: string;
};

const SCENES: Scene[] = [
  {
    id: "sea",
    alt: { bn: "কক্সবাজার সমুদ্র সৈকত", en: "Cox's Bazar sea beach" },
    gradient: "linear-gradient(160deg, #5eead4 0%, #0ea5e9 55%, #0f766e 100%)",
  },
  {
    id: "sunset",
    alt: { bn: "সৈকতে সূর্যাস্ত", en: "Sunset over the beach" },
    gradient: "linear-gradient(170deg, #fde68a 0%, #fb923c 45%, #be185d 100%)",
  },
  {
    id: "hills",
    alt: { bn: "সবুজ পাহাড় ও উপকূল", en: "Green hills along the coast" },
    gradient: "linear-gradient(165deg, #bbf7d0 0%, #34d399 50%, #065f46 100%)",
  },
];

function backgroundFor(scene: Scene): string {
  return scene.image ? `url("${scene.image}"), ${scene.gradient}` : scene.gradient;
}

export function ScenicShowcase({ locale }: { locale: "bn" | "en" }) {
  const [first, second, third] = SCENES;

  return (
    <div
      className="grid h-full min-h-[240px] grid-cols-2 grid-rows-2 gap-3 sm:min-h-[300px]"
      data-testid="landing-scenic-showcase"
    >
      <div
        role="img"
        aria-label={first.alt[locale]}
        className="row-span-2 rounded-2xl bg-cover bg-center shadow-sm ring-1 ring-black/5 transition-transform duration-500 hover:scale-[1.01]"
        style={{ backgroundImage: backgroundFor(first) }}
      />
      {[second, third].map((scene) => (
        <div
          key={scene.id}
          role="img"
          aria-label={scene.alt[locale]}
          className="rounded-2xl bg-cover bg-center shadow-sm ring-1 ring-black/5 transition-transform duration-500 hover:scale-[1.01]"
          style={{ backgroundImage: backgroundFor(scene) }}
        />
      ))}
    </div>
  );
}
