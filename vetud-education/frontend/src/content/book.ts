import type { IconName } from "@/components/brand/Icon"
import { getPeptide } from "./learn/peptides"
import type { StatusId } from "./learn/categories"

/**
 * The 26 guides in "Peptides: The Complete Guide", the $4.99 PDF book, as listed on its page (/book). Since
 * 2026-12-16 the topics, order and names follow the PDF itself (repo book/index.html, its seven sections), the
 * same list as the shop's book page (vetud-shop/frontend/src/content/book.ts), so the page lists exactly what
 * buyers get. Each line is a plain, one-breath description for readers with no science background: no doses,
 * no promises, no personal use. Approval status comes from the matching guide (content/learn), so the two
 * never disagree; `status` overrides it only where one guide covers two compounds (Melanotan I and II).
 */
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
        name: "Semaglutide",
        description: "A copy of a gut hormone that helps you feel full. It is the medicine in Ozempic and Wegovy.",
      },
      {
        slug: "tirzepatide",
        name: "Tirzepatide",
        description:
          "Works on two gut hormones at once. Sold as Mounjaro and Zepbound, with some of the biggest weight losses seen in trials.",
      },
      {
        slug: "retatrutide",
        name: "Retatrutide",
        description:
          "An experimental medicine that works on three hormone signals. Still in trials, with very large weight losses so far.",
      },
      {
        slug: "liraglutide",
        name: "Liraglutide",
        description:
          "The older, once-a-day cousin of semaglutide, and the first medicine of its kind approved for weight management.",
      },
      {
        slug: "aod-9604",
        name: "AOD-9604",
        description:
          "A small piece of growth hormone made to help burn fat. It was tested in people but never approved.",
      },
      {
        slug: "mots-c",
        name: "MOTS-c",
        description: "A peptide made inside mitochondria, the cell's power plants, studied for metabolism.",
      },
      {
        slug: "5-amino-1mq",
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
        name: "BPC-157",
        description: 'A popular "healing" peptide. Lots of research in animals, almost none in people.',
      },
      {
        slug: "tb-500",
        name: "TB-500",
        description: "A small piece of a natural repair protein. Popular for recovery, but barely tested in people.",
      },
      {
        slug: "ara-290",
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
        name: "Ipamorelin",
        description: "Nudges the body to release more of its own growth hormone.",
      },
      {
        slug: "cjc-1295",
        name: "CJC-1295",
        description: "A long-lasting copy of the brain signal that switches on growth hormone.",
      },
      {
        slug: "tesamorelin",
        name: "Tesamorelin",
        description: "An approved medicine that raises growth hormone, used to reduce the deep fat around the organs.",
      },
      {
        slug: "igf-1-lr3",
        name: "IGF-1 LR3",
        description: "A long-lasting lab version of IGF-1, the hormone that carries out much of growth hormone's work.",
      },
      {
        slug: "epitalon",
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
        name: "Selank",
        description: "A nasal-spray peptide developed in Russia and studied for anxiety.",
      },
      {
        slug: "semax",
        name: "Semax",
        description: "A Russian nasal-spray peptide used after strokes and studied for focus and memory.",
      },
      {
        slug: "dsip",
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
 * the skin-care and nasal-spray ones swap injecting for applying or spraying). Same as the shop's page.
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

/**
 * The book's separate how-to on nasal sprays, in the order of its chapters. The last one is worded without
 * the shop (vetud.com never names it): the shop's page says "Which VETUD products…".
 */
export const NASAL_SPRAY_STEPS: string[] = [
  "The arithmetic first: how much goes into each spray and how many sprays a bottle holds",
  "The equipment you need",
  "Mixing the concentrate and moving it into the spray bottle",
  "Priming the pump and spraying technique",
  "Storage, compound by compound, and when to throw it out",
  "Troubleshooting and common mistakes",
  "Semax and Selank: the ready-made spray or mixed from a vial",
  "Which peptides work as a nasal spray, and which are better injected",
]

export const BOOK_PEPTIDE_COUNT = BOOK_TOPICS.reduce((total, topic) => total + topic.peptides.length, 0)

/** The approval status shown on each peptide: its own where set, else its guide's. */
export const bookPeptideStatus = (peptide: BookPeptide): StatusId | undefined =>
  peptide.status ?? getPeptide(peptide.slug)?.status
