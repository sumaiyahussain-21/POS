const IMAGE_MAP = {
  "zinger-box": {
    src: "/assets/food/zinger-box-card.webp",
    alt: "Crispy Zinger Box Deal with golden burger, tenders, masala fries, dip, and chilled cola",
    objectPosition: "center center"
  },
  "duo-feast": {
    src: "/assets/food/family-bucket.webp",
    alt: "Family Crunch Bucket Deal with twin crispy burgers, fries bucket, dips, and chilled drinks",
    objectPosition: "center center"
  },
  "crispy-zinger": {
    src: "/assets/food/classic-zinger.webp",
    alt: "Classic Crispy Zinger burger with buttermilk chicken fillet, cheddar, and brioche bun",
    objectPosition: "center center"
  },
  "double-smash": {
    src: "/assets/food/double-crunch.webp",
    alt: "Double Patty Crunch Burger with twin golden chicken fillets and double melted cheddar",
    objectPosition: "center center"
  },
  "smokehouse-grill": {
    src: "/assets/food/smokehouse-burger.webp",
    alt: "Smokehouse Flame Grill chicken burger with char-marked fillet and smoky pepper glaze",
    objectPosition: "center center"
  },
  "masala-fries": {
    src: "/assets/food/loaded-fries.webp",
    alt: "Masala Loaded Fries dusted with smoked paprika and melted cheddar drizzle",
    objectPosition: "left center"
  },
  "crispy-strips": {
    src: "/assets/food/loaded-fries.webp",
    alt: "Hot and Crispy Chicken Strips hand-breaded golden tenders with dipping sauce",
    objectPosition: "right bottom"
  },
  "craft-cola": {
    src: "/assets/food/chilled-drinks.webp",
    alt: "Chilled Craft Cola served ice-cold with fizz",
    objectPosition: "left center"
  },
  "mint-cooler": {
    src: "/assets/food/chilled-drinks.webp",
    alt: "Sparkling Mint Cooler with fresh lime and crushed ice",
    objectPosition: "right center"
  }
};

// Pre-warm all lightweight food WebP assets once on client boot so every card paints immediately
if (typeof window !== "undefined") {
  const uniqueSources = Array.from(new Set(Object.values(IMAGE_MAP).map((m) => m.src)));
  uniqueSources.forEach((src) => {
    const img = new window.Image();
    img.decoding = "sync";
    img.src = src;
  });
}

function HeroBurgerArtwork() {
  return (
    <div className="relative h-full w-full min-h-[340px] lg:min-h-[450px] overflow-hidden rounded-3xl border border-[#E7E0D5] bg-[#EFE8DA] shadow-[0_18px_46px_rgba(30,27,24,0.09)]">
      <img
        src="/assets/food/zinger-box-hero.webp"
        alt="Freshly cooked BiteFlow Crispy Zinger Box Deal with golden fries, crispy strips, dip, and chilled cola"
        width={920}
        height={687}
        loading="eager"
        decoding="sync"
        fetchPriority="high"
        className="h-full w-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#1E1B18]/75 via-[#1E1B18]/25 to-transparent" />
      <div className="absolute inset-x-5 bottom-4 flex items-center justify-between gap-2 text-xs text-white">
        <span className="font-display font-bold tracking-tight text-sm">
          Crispy Zinger Box Deal
        </span>
        <span className="rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 font-mono text-[11px] font-semibold text-[#FEF9C3]">
          Freshly Fried · 15–20 min
        </span>
      </div>
    </div>
  );
}

function FoodArtwork({ variant, className = "" }) {
  const media = IMAGE_MAP[variant] ?? IMAGE_MAP["crispy-zinger"];
  return (
    <div className={`relative aspect-[4/3] w-full overflow-hidden bg-[#EFE8DA] ${className}`}>
      <img
        src={media.src}
        alt={media.alt}
        width={680}
        height={508}
        loading="eager"
        decoding="sync"
        style={{ objectPosition: media.objectPosition ?? "center center" }}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    </div>
  );
}

export { FoodArtwork, HeroBurgerArtwork };
