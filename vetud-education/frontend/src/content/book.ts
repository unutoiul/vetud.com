import type { IconName } from "@/components/brand/Icon"

/**
 * The seven topics of "Peptides: The Complete Guide", the $4.99 PDF book, and how many guides each has. They
 * follow the PDF itself (repo book/index.html), so update the counts when the book changes. The compounds are
 * not named here: several are prescription medicines, which a page that ads lead to may not name (see
 * BOOK_CHAPTERS).
 */
export type BookTopic = { id: string; title: string; icon: IconName; guides: number }

export const BOOK_TOPICS: BookTopic[] = [
  { id: "weight", title: "Weight and metabolism", icon: "scale", guides: 7 },
  { id: "recovery", title: "Recovery and performance", icon: "heart", guides: 3 },
  { id: "skin", title: "Skin, hair and regeneration", icon: "sun", guides: 4 },
  { id: "growth", title: "Growth hormone and longevity", icon: "wave", guides: 6 },
  { id: "brain", title: "Brain, mood and sleep", icon: "brain", guides: 3 },
  { id: "intimacy", title: "Sexual health and hormones", icon: "heart", guides: 1 },
  { id: "immunity", title: "Immunity, inflammation and wellness", icon: "shield", guides: 2 },
]

export const BOOK_PEPTIDE_COUNT = BOOK_TOPICS.reduce((total, topic) => total + topic.guides, 0)

/**
 * What every guide in the book covers, for the book's page. The page is where our Google, Facebook and
 * Instagram ads lead, so it follows their rules (owner, 2026-12-30): no medicine or compound names, no
 * promised effects, no how-to. It must still tell buyers truthfully what they get, practical part included.
 */
export const BOOK_CHAPTERS: { title: string; text: string }[] = [
  { title: "What it is", text: "Where the compound comes from and what it does in the body, in plain words." },
  { title: "What studies found", text: "What has been tested, in whom, and where the evidence stops." },
  {
    title: "Side effects and cautions",
    text: "What trials reported, what is less certain, who should take extra care and which signs need medical help.",
  },
  {
    title: "Approval and legal status",
    text: "Whether it is an approved medicine, still being tested, or not approved for people.",
  },
  {
    title: "Practical background",
    text: "The amounts used in studies and in practice, and how each form is prepared, stored and used.",
  },
  {
    title: "Glossary, questions and sources",
    text: "Plain-English definitions, common questions and the studies behind the numbers.",
  },
]
