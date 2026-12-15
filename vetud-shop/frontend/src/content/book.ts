import type { IconName } from "@/components/brand/Icon"

/**
 * The 26 guides in "Peptides: The Complete Guide", the $4.99 PDF book, as listed on its page in the shop
 * (/<country>/book). Since 2026-12-16 the topics, order and names follow the PDF itself (repo book/index.html,
 * its seven sections), so the page lists exactly what buyers get; vetud.com's copy
 * (vetud-education/frontend/src/content/book.ts) still has the older list. Each line is a plain, one-breath
 * description for readers with no science background: no doses, no promises. Names link to the free guide on
 * vetud.com (Melanotan I and II share one there). `status` follows that guide or the PDF's own status line;
 * the two supplements have none.
 */
export type StatusId = "approved" | "approved-elsewhere" | "former" | "trials" | "early"
export type BookPeptide = { slug: string; name: string; description: string; status?: StatusId }
export type BookTopic = { id: string; title: string; icon: IconName; peptides: BookPeptide[] }

export const BOOK_TOPICS: BookTopic[] = [
  {
    id: "weight",
    title: "Weight and metabolism",
    icon: "scale",
    peptides: [
      {
        slug: "semaglutide",
        status: "approved",
        name: "Semaglutide",
        description: "A copy of a gut hormone that helps you feel full. It is the medicine in Ozempic and Wegovy.",
      },
      {
        slug: "tirzepatide",
        status: "approved",
        name: "Tirzepatide",
        description:
          "Works on two gut hormones at once. Sold as Mounjaro and Zepbound, with some of the biggest weight losses seen in trials.",
      },
      {
        slug: "retatrutide",
        status: "trials",
        name: "Retatrutide",
        description:
          "An experimental medicine that works on three hormone signals. Still in trials, with very large weight losses so far.",
      },
      {
        slug: "liraglutide",
        status: "approved",
        name: "Liraglutide",
        description:
          "The older, once-a-day cousin of semaglutide, and the first medicine of its kind approved for weight management.",
      },
      {
        slug: "aod-9604",
        status: "trials",
        name: "AOD-9604",
        description:
          "A small piece of growth hormone made to help burn fat. It was tested in people but never approved.",
      },
      {
        slug: "mots-c",
        status: "early",
        name: "MOTS-c",
        description: "A peptide made inside mitochondria, the cell's power plants, studied for metabolism.",
      },
      {
        slug: "5-amino-1mq",
        status: "early",
        name: "5-Amino-1MQ",
        description:
          "Not a peptide but a small molecule sold alongside them. It blocks an enzyme in fat tissue and has been studied in cells and mice.",
      },
    ],
  },
  {
    id: "recovery",
    title: "Recovery and performance",
    icon: "heart",
    peptides: [
      {
        slug: "bpc-157",
        status: "early",
        name: "BPC-157",
        description: 'A popular "healing" peptide. Lots of research in animals, almost none in people.',
      },
      {
        slug: "tb-500",
        status: "early",
        name: "TB-500",
        description: "A small piece of a natural repair protein. Popular for recovery, but barely tested in people.",
      },
      {
        slug: "ara-290",
        status: "trials",
        name: "ARA-290",
        description: "A small peptide made from part of the hormone EPO, studied for protecting damaged nerves.",
      },
    ],
  },
  {
    id: "skin",
    title: "Skin, hair and regeneration",
    icon: "sun",
    peptides: [
      {
        slug: "ghk-cu",
        status: "early",
        name: "GHK-Cu",
        description: "A copper-carrying peptide the body makes, used in skin care for its anti-aging claims.",
      },
      {
        slug: "melanotan",
        status: "approved",
        name: "Melanotan I",
        description:
          "A copy of the body's own tanning hormone. As afamelanotide it is an approved medicine for a rare sun-sensitivity disease.",
      },
      {
        slug: "melanotan",
        status: "early",
        name: "Melanotan II",
        description:
          "The stronger, unapproved cousin of Melanotan I, sold for tanning. It also acts in the brain, on appetite and desire.",
      },
      {
        slug: "decapeptide-12",
        status: "early",
        name: "Decapeptide-12",
        description: "A skin-care peptide that slows the making of pigment, used to fade dark spots.",
      },
    ],
  },
  {
    id: "growth",
    title: "Growth hormone and longevity",
    icon: "wave",
    peptides: [
      {
        slug: "ipamorelin",
        status: "trials",
        name: "Ipamorelin",
        description: "Nudges the body to release more of its own growth hormone.",
      },
      {
        slug: "cjc-1295",
        status: "trials",
        name: "CJC-1295",
        description: "A long-lasting copy of the brain signal that switches on growth hormone.",
      },
      {
        slug: "tesamorelin",
        status: "approved",
        name: "Tesamorelin",
        description: "An approved medicine that raises growth hormone, used to reduce the deep fat around the organs.",
      },
      {
        slug: "igf-1-lr3",
        status: "early",
        name: "IGF-1 LR3",
        description: "A long-lasting lab version of IGF-1, the hormone that carries out much of growth hormone's work.",
      },
      {
        slug: "epitalon",
        status: "early",
        name: "Epitalon",
        description: "A four-building-block peptide studied for aging, mostly in cells and animals.",
      },
      {
        slug: "nad",
        name: "NAD+",
        description:
          "Not a peptide but a molecule every cell uses for energy and repair. Levels fall with age; whether topping them up helps is still being studied.",
      },
    ],
  },
  {
    id: "brain",
    title: "Brain, mood and sleep",
    icon: "brain",
    peptides: [
      {
        slug: "selank",
        status: "approved-elsewhere",
        name: "Selank",
        description: "A nasal-spray peptide developed in Russia and studied for anxiety.",
      },
      {
        slug: "semax",
        status: "approved-elsewhere",
        name: "Semax",
        description: "A Russian nasal-spray peptide used after strokes and studied for focus and memory.",
      },
      {
        slug: "dsip",
        status: "early",
        name: "DSIP",
        description:
          "A small brain peptide named for deep sleep. Fifty years on, what it really does is still unclear.",
      },
    ],
  },
  {
    id: "intimacy",
    title: "Sexual health and hormones",
    icon: "heart",
    peptides: [
      {
        slug: "pt-141",
        status: "approved",
        name: "PT-141",
        description:
          "Also called bremelanotide: an approved medicine that works in the brain to increase sexual desire.",
      },
    ],
  },
  {
    id: "immunity",
    title: "Immunity, inflammation and wellness",
    icon: "shield",
    peptides: [
      {
        slug: "kpv",
        status: "early",
        name: "KPV",
        description: "A tiny peptide, just three building blocks long, studied for calming inflammation in the gut.",
      },
      {
        slug: "glutathione",
        name: "Glutathione",
        description: "An antioxidant every cell makes from three building blocks. As a supplement, studies disagree.",
      },
    ],
  },
]

/**
 * What every guide in the book covers, in the order of its chapters (most guides have the same thirteen;
 * the skin-care and nasal-spray ones swap injecting for applying or spraying).
 */
export const BOOK_CHAPTERS: { title: string; text: string }[] = [
  { title: "What it is", text: "Where the compound comes from and what it does in the body, in plain words." },
  {
    title: "Dosing",
    text: "The doses used in studies, what people actually do, and a units table for reading the syringe.",
  },
  {
    title: "Mixing the vial, step by step",
    text: "What you need, every step from powder to ready vial, and what to do when something looks wrong.",
  },
  {
    title: "Side effects",
    text: "What trials found, what users report, what is less certain, and the warning signs that mean stop and get help.",
  },
  {
    title: "Injecting, spraying or applying",
    text: "Sites, technique and hygiene for injections, and how to use the nasal and skin-care forms.",
  },
  {
    title: "Evidence and legal status",
    text: "What studies really show, where the evidence stops, and whether it is approved, in trials or research only.",
  },
  {
    title: "Who should be cautious",
    text: "Health conditions, medicines and situations that call for extra care, and what to keep an eye on.",
  },
  {
    title: "Food, training and missed doses",
    text: "Eating and training alongside it, and what to do after a missed dose or a break.",
  },
  {
    title: "Mistakes, FAQ and sources",
    text: "The most common errors, straight answers, a plain-English glossary and the studies behind every number.",
  },
]

/** The book's separate how-to on nasal sprays, in the order of its chapters. */
export const NASAL_SPRAY_STEPS: string[] = [
  "The arithmetic first: how much goes into each spray and how many sprays a bottle holds",
  "The equipment you need",
  "Mixing the concentrate and moving it into the spray bottle",
  "Priming the pump and spraying technique",
  "Storage, compound by compound, and when to throw it out",
  "Troubleshooting and common mistakes",
  "Semax and Selank: the ready-made spray or mixed from a vial",
  "Which VETUD products work as a nasal spray, and which are better injected",
]

export const BOOK_PEPTIDE_COUNT = BOOK_TOPICS.reduce((total, topic) => total + topic.peptides.length, 0)

/** How far each peptide has got, in plain words (the same wording as vetud.com). Tone picks the badge color. */
export const STATUSES: Record<
  StatusId,
  { label: string; explain: string; tone: "good" | "info" | "neutral" | "caution" }
> = {
  approved: {
    label: "Approved medicine",
    explain:
      "A medicines regulator, such as the FDA in the US or the EMA in Europe, has approved it for specific uses.",
    tone: "good",
  },
  "approved-elsewhere": {
    label: "Approved in some countries",
    explain: "Approved as a medicine in some countries, but not in the US, UK or EU.",
    tone: "info",
  },
  former: {
    label: "Formerly approved",
    explain: "It was once an approved medicine but is no longer sold as one.",
    tone: "neutral",
  },
  trials: { label: "In human trials", explain: "Tested in people, but not approved as a medicine.", tone: "info" },
  early: {
    label: "Early research",
    explain: "Mostly studied in cells and animals, with little or no proper testing in people.",
    tone: "caution",
  },
}
