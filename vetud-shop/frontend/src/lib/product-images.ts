/** `format` ties a photo to the "Format" option value it shows, so the gallery can follow the selection. */
type ProductImage = { url: string; alt?: string; label?: string; format?: string }
type ProductPhotography = { aspectRatio: string; images: ProductImage[] }

export const PEN_EXPLAINER_IMAGE = "/images/products/dual-chamber-pen.webp"
export const REUSABLE_PEN_IMAGE = "/images/products/reusable-dual-chamber-pen.webp"
const REUSABLE_PEN_ALT =
  "The reusable VETUD dual-chamber pen, labelled: graduated holder, freeze-dried peptide, diluent and reusable pen body"

/**
 * Products whose own pen kit box is photographed, closed and open (product handle → photo name).
 * Melanotan I and II share the "Melanotan 10 mg" box.
 */
const PEN_KIT_BOXES: Record<string, string> = {
  ipamorelin: "ipamorelin",
  "melanotan-i": "melanotan",
  "melanotan-ii": "melanotan",
  "nad-plus": "nad-plus",
  retatrutide: "retatrutide",
  semaglutide: "semaglutide",
  tesamorelin: "tesamorelin",
  tirzepatide: "tirzepatide",
}

/** Sold without a pen kit box, so no box photo. */
const NO_PEN_KIT = new Set(["bacteriostatic-water"])

/** Bacteriostatic water's second format (owner, 2026-12-16): ten vials in a clear plastic tray, in place of the dual-chamber cartridge. */
const BAC_WATER_SET = {
  url: "/images/products/bacteriostatic-water-set.webp",
  alt: "Set of 10 VETUD bacteriostatic water vials, 10 ml each, in a clear plastic tray with a clear lid",
  label: "Set of 10 vials",
  format: "Set of 10 vials",
}

/**
 * Sold as a nasal spray in place of the pen kit box: the spray's own photo, box left and bottle
 * right (<handle>-front.webp, from prepare-product-images.mjs), replaces the pen kit box photos.
 * PT-141 and DSIP since 2026-12-16 (owner's photos, assets/vetud_nasal_spray).
 */
const NASAL_SPRAYS = new Set(["selank", "semax", "pt-141", "dsip"])

/** Sold as nasal spray and vial only (owner, 2026-12-16): no dual-chamber vial or reusable pen photos. */
const SPRAY_AND_VIAL_ONLY = new Set(["pt-141"])

/** A second spray photo, in a setting, shown after the white one (product handle → photo). */
const SPRAY_SCENES: Record<string, { url: string; alt: string }> = {
  "pt-141": {
    url: "/images/products/pt-141-spray-scene.webp",
    alt: "PT-141 nasal spray: the VETUD box, the spray bottle and its cap on a rock by a mountain lake",
  },
  dsip: {
    url: "/images/products/dsip-spray-scene.webp",
    alt: "DSIP nasal spray: the VETUD box, the spray bottle and its cap by a mountain lake at night",
  },
}

/** The unlabelled VETUD Peptide Series box, closed and open, for products without their own box photo. */
const GENERIC_CLOSED_BOX = "/images/products/generic-closed.webp"
const GENERIC_OPEN_BOX = "/images/products/generic-open.webp"

/**
 * The photos of each format: the cartridge (dual-chamber vial), the vial and the pen kit box (or the
 * nasal spray). Products without their own box photo show the generic Peptide Series box, closed and open.
 */
const formatPhotos = (handle: string, title: string) => {
  const named = Object.hasOwn(PEN_KIT_BOXES, handle) ? PEN_KIT_BOXES[handle] : undefined
  const spray = NASAL_SPRAYS.has(handle)
    ? {
        url: `/images/products/${handle}-front.webp`,
        alt: `${title} 10 ml nasal spray: the VETUD box and the spray bottle`,
        label: "Nasal spray",
        format: "Nasal spray",
      }
    : undefined
  const scene =
    spray && Object.hasOwn(SPRAY_SCENES, handle)
      ? { ...SPRAY_SCENES[handle], label: "Nasal spray", format: "Nasal spray" }
      : undefined
  const openBox = named
    ? {
        url: `/images/products/${named}-open.webp`,
        alt: `${title} pen kit, open box with the reusable pen, 12 needles and the instruction booklet`,
        label: "Open pen kit",
        format: "Pen kit box",
      }
    : NO_PEN_KIT.has(handle) || spray
      ? undefined
      : {
          url: GENERIC_OPEN_BOX,
          alt: "VETUD pen kit, open box with the reusable pen, 12 needles and the instruction booklet",
          label: "Open pen kit",
          format: "Pen kit box",
        }
  return {
    pen: {
      url: `/images/products/${handle}-pen.webp`,
      alt: `${title} dual-chamber vial: powder and BAC water in separate chambers`,
      label: "Dual-chamber vial",
      format: "Dual-chamber vial",
    },
    box:
      spray ??
      (named
        ? {
            url: `/images/products/${named}-closed.webp`,
            alt: `${title} pen kit, closed VETUD box`,
            label: "Pen kit box",
            format: "Pen kit box",
          }
        : NO_PEN_KIT.has(handle)
          ? undefined
          : {
              url: GENERIC_CLOSED_BOX,
              alt: "VETUD Peptide Series pen kit, closed box: 1 reusable pen, 12 disposable needles and 1 instruction booklet",
              label: "Pen kit box",
              format: "Pen kit box",
            }),
    openBox,
    vial: {
      url: `/images/products/${handle}-vial.webp`,
      alt: `${title} research vial with VETUD label`,
      label: "Vial",
      format: "Vial",
    },
    reusable: {
      url: REUSABLE_PEN_IMAGE,
      alt: REUSABLE_PEN_ALT,
      label: "Reusable pen",
      format: openBox || spray ? undefined : "Pen kit box",
    },
    /** The photo that stands for the boxed format: the open pen kit shows what's inside; the nasal spray its box and bottle. */
    kit: spray
      ? { url: spray.url, alt: spray.alt }
      : openBox
        ? { url: openBox.url, alt: openBox.alt }
        : { url: REUSABLE_PEN_IMAGE, alt: REUSABLE_PEN_ALT },
    scene,
  }
}

export type FormatPhotos = ReturnType<typeof formatPhotos>

const formatPhotography = (handle: string, title: string): ProductPhotography => {
  const { pen, box, scene, openBox, vial, reusable } = formatPhotos(handle, title)
  return {
    aspectRatio: "1 / 1",
    images:
      handle === "decapeptide-12"
        ? [vial]
        : handle === "bacteriostatic-water"
          ? [vial, BAC_WATER_SET]
          : SPRAY_AND_VIAL_ONLY.has(handle)
            ? [...(box ? [box] : []), ...(scene ? [scene] : []), vial]
            : [pen, vial, ...(box ? [box] : []), ...(scene ? [scene] : []), ...(openBox ? [openBox] : []), reusable],
  }
}

/** The products sold as a dual-chamber vial, a vial and (most of them) a pen kit box (prepare-dual-chamber-images.mjs makes the photos). */
const FORMAT_PRODUCTS: Record<string, string> = {
  "5-amino-1mq": "5-Amino-1MQ",
  "aod-9604": "AOD-9604",
  "ara-290": "ARA-290",
  "bpc-157": "BPC-157",
  "cjc-1295-ipamorelin": "CJC-1295 + Ipamorelin",
  "decapeptide-12": "Decapeptide-12",
  dsip: "DSIP",
  "ghk-cu": "GHK-Cu",
  "glow-blend": "GLOW Blend",
  glutathione: "Glutathione",
  "bacteriostatic-water": "Bacteriostatic Water (H2O)",
  "igf-1-lr3": "IGF-1 LR3",
  ipamorelin: "Ipamorelin",
  "klow-blend": "KLOW Blend",
  kpv: "KPV",
  "mots-c": "MOTS-c",
  "melanotan-i": "Melanotan I",
  "melanotan-ii": "Melanotan II",
  "nad-plus": "NAD+",
  "pt-141": "PT-141",
  retatrutide: "Retatrutide",
  semaglutide: "Semaglutide (SM-1)",
  "ss-31": "SS-31",
  selank: "Selank",
  semax: "Semax",
  "tb-500": "TB-500",
  tirzepatide: "Tirzepatide (TZ-2)",
  tesamorelin: "Tesamorelin",
  "wolverine-blend": "Wolverine Blend",
}

/** Lab supplies and retail skincare with their own photos. */
const SUPPLY_PHOTOGRAPHY: Record<string, ProductPhotography> = {
  "anua-azelaic-acid-10-hyaluron-serum": {
    aspectRatio: "1 / 1",
    images: [
      {
        url: "/images/products/anua-azelaic-acid-10-hyaluron-serum.webp",
        alt: "Anua Azelaic Acid 10 + Hyaluron Redness Soothing Serum, 30 ml green dropper bottle",
        label: "Serum",
      },
    ],
  },
  "anua-niacinamide-10-txa-4-serum": {
    aspectRatio: "1 / 1",
    images: [
      {
        url: "/images/products/anua-niacinamide-10-txa-4-serum.webp",
        alt: "Anua Niacinamide 10 + TXA 4 Serum, 30 ml pink dropper bottle",
        label: "Serum",
      },
    ],
  },
  "u-100-syringes": {
    aspectRatio: "1 / 1",
    images: [
      {
        url: "/images/products/u-100-syringes-box.webp",
        alt: "Open VETUD box of 10 U-100 insulin syringes",
        label: "Box of 10",
      },
      {
        url: "/images/products/u-100-syringes-single.webp",
        alt: "One VETUD U-100 insulin syringe with its orange needle cap",
        label: "Syringe",
      },
    ],
  },
}

/** The approved white-background photography, shared by every storefront surface. */
const photography: Record<string, ProductPhotography> = {
  ...Object.fromEntries(
    Object.entries(FORMAT_PRODUCTS).map(([handle, title]) => [handle, formatPhotography(handle, title)]),
  ),
  ...SUPPLY_PHOTOGRAPHY,
}

/** The pen, box and vial photos for the pen-vs-vial section, for products sold in both formats. */
export function getFormatPhotos(handle?: string | null): FormatPhotos | undefined {
  return handle && Object.hasOwn(FORMAT_PRODUCTS, handle) ? formatPhotos(handle, FORMAT_PRODUCTS[handle]) : undefined
}

export function getProductPhotography(handle?: string | null): ProductPhotography | undefined {
  return handle && Object.hasOwn(photography, handle) ? photography[handle] : undefined
}

export function getProductImages(product: {
  handle?: string | null
  thumbnail?: string | null
  images?: { url: string }[] | null
}): ProductImage[] {
  return (
    getProductPhotography(product.handle)?.images ??
    (product.images?.length ? product.images : product.thumbnail ? [{ url: product.thumbnail }] : [])
  )
}

/**
 * The photo of the format a cart or order line is for ("Vial · 10 mg" shows the vial). Lines of
 * earlier products on the same handle (pen kits, sprays) keep their own stored thumbnail.
 */
export function getProductThumbnail(handle?: string | null, fallback?: string | null, variantTitle?: string | null) {
  const images = getProductPhotography(handle)?.images
  if (!images) return fallback
  if (variantTitle === undefined) return images[0].url
  return (
    images.find((image) => image.format && variantTitle?.startsWith(image.format))?.url ?? fallback ?? images[0].url
  )
}
