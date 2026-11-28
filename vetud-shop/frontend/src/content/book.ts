import type { IconName } from "@/components/brand/Icon"

/**
 * The 32 peptides in "Peptides: The Complete Guide", the $4.99 PDF book, as listed on its page in the
 * shop (/<country>/book, owner 2026-11-29). A copy of vetud.com's list (vetud-education/frontend/src/content/book.ts):
 * keep the two the same as the PDF. Each line is a plain, one-breath description for readers with no
 * science background: no doses, no promises, no personal use. Names link to the free guide on vetud.com.
 * `status` is copied from that guide (vetud.com content/learn); peptides without a guide there have none.
 */
export type StatusId = "approved" | "approved-elsewhere" | "former" | "trials" | "early"
export type BookPeptide = { slug: string; name: string; description: string; status?: StatusId }
export type BookTopic = { id: string; title: string; icon: IconName; peptides: BookPeptide[] }

export const BOOK_TOPICS: BookTopic[] = [
  {
    id: "weight",
    title: "Weight and appetite",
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
        slug: "cagrilintide",
        status: "trials",
        name: "Cagrilintide",
        description:
          "A copy of amylin, another hormone that tells you you're full. Being tested together with semaglutide.",
      },
      {
        slug: "survodutide",
        name: "Survodutide",
        description: "An experimental medicine with two hormone signals, studied for weight and for fat in the liver.",
      },
      {
        slug: "mazdutide",
        name: "Mazdutide",
        description: "A two-signal weight medicine approved in China after a 48-week trial.",
      },
      {
        slug: "aod-9604",
        status: "trials",
        name: "AOD-9604",
        description:
          "A small piece of growth hormone made to help burn fat. It was tested in people but never approved.",
      },
    ],
  },
  {
    id: "recovery",
    title: "Healing and recovery",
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
        slug: "kpv",
        status: "early",
        name: "KPV",
        description: "A tiny peptide, just three building blocks long, studied for calming inflammation in the gut.",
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
    id: "growth",
    title: "Growth hormone",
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
        slug: "sermorelin",
        status: "former",
        name: "Sermorelin",
        description: "A short copy of the same brain signal. It was once a prescription medicine for children.",
      },
      {
        slug: "tesamorelin",
        status: "approved",
        name: "Tesamorelin",
        description: "An approved medicine that raises growth hormone, used to reduce the deep fat around the organs.",
      },
      {
        slug: "ghrp-2",
        name: "GHRP-2",
        description: "A growth-hormone releaser used in Japan as a test of how well the pituitary gland works.",
      },
      {
        slug: "ghrp-6",
        name: "GHRP-6",
        description:
          "One of the first growth-hormone releasers. It works through the same switch as the hunger hormone.",
      },
      {
        slug: "igf-1-lr3",
        status: "early",
        name: "IGF-1 LR3",
        description: "A long-lasting lab version of IGF-1, the hormone that carries out much of growth hormone's work.",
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
    id: "skin",
    title: "Skin and hair",
    icon: "sun",
    peptides: [
      {
        slug: "ghk-cu",
        status: "early",
        name: "GHK-Cu",
        description: "A copper-carrying peptide the body makes, used in skin care for its anti-aging claims.",
      },
      {
        slug: "ahk-cu",
        status: "early",
        name: "AHK-Cu",
        description: "A close cousin of GHK-Cu, studied for hair growth.",
      },
      {
        slug: "matrixyl",
        name: "Matrixyl",
        description: "A common anti-wrinkle peptide in face creams, tested against a plain moisturizer.",
      },
      {
        slug: "argireline",
        status: "early",
        name: "Argireline",
        description: 'The "Botox in a jar" peptide: a cream ingredient meant to soften expression lines.',
      },
    ],
  },
  {
    id: "energy",
    title: "Energy and aging",
    icon: "flask",
    peptides: [
      {
        slug: "mots-c",
        status: "early",
        name: "MOTS-c",
        description: "A peptide made inside mitochondria, the cell's power plants, studied for metabolism.",
      },
      {
        slug: "ss-31",
        status: "approved",
        name: "SS-31",
        description: "Also called elamipretide: the first approved medicine aimed at the mitochondria.",
      },
      {
        slug: "epitalon",
        status: "early",
        name: "Epitalon",
        description: "A four-building-block peptide studied for aging, mostly in cells and animals.",
      },
      {
        slug: "glutathione",
        name: "Glutathione",
        description: "An antioxidant every cell makes from three building blocks. As a supplement, studies disagree.",
      },
    ],
  },
  {
    id: "intimacy",
    title: "Desire and immunity",
    icon: "shield",
    peptides: [
      {
        slug: "pt-141",
        status: "approved",
        name: "PT-141",
        description:
          "Also called bremelanotide: an approved medicine that works in the brain to increase sexual desire.",
      },
      {
        slug: "thymosin-alpha-1",
        status: "approved-elsewhere",
        name: "Thymosin alpha-1",
        description: "A natural immune messenger from the thymus gland, used as a medicine in some countries.",
      },
    ],
  },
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
