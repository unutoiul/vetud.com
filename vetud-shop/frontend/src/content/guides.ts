import type { FaqItem } from "@/components/standards/FaqAccordion"

/**
 * Two plain information pages (owner, 2026-12-31): how to read a certificate of analysis, and how the
 * catalog is organised. The facts are the shop's own: certificates are sent on request, by lot number
 * (there is no public library of them), and nothing here gives doses or claims an effect.
 */
export type GuideItem = { title: string; text: string }

export type GuideSection = {
  id: string
  title: string
  /** Paragraphs above the list. */
  text?: string[]
  items?: GuideItem[]
  /** "cards" for separate points, "steps" for things done in order. */
  layout?: "cards" | "steps"
  link?: { label: string; href: string }
}

export type Guide = {
  path: string
  metaTitle: string
  metaDescription: string
  eyebrow: string
  title: string
  intro: string
  actions: { label: string; href: string }[]
  sections: GuideSection[]
  faq: FaqItem[]
  closing: { title: string; text: string; label: string; href: string }
}

export const COA_GUIDE: Guide = {
  path: "/research-documentation",
  metaTitle: "How to Read a Peptide Certificate of Analysis (COA) | VETUD",
  metaDescription:
    "What a peptide certificate of analysis shows: lot number, identity by mass spectrometry, purity by HPLC and net peptide content. How to match one to your vial and request it.",
  eyebrow: "Certificates",
  title: "How to read a certificate of analysis.",
  intro:
    "A certificate of analysis (COA) is the lab report for one batch. Here is what each line means, what it can't tell you, and how to get the one for your lot.",
  actions: [
    { label: "Request a certificate", href: "/contact" },
    { label: "How our catalog works", href: "/research-catalog" },
  ],
  sections: [
    {
      id: "what-it-shows",
      title: "What the report shows",
      text: [
        "The report covers the sample that was tested, from one lot. It is not an approval by any authority, and it says nothing about other lots of the same material.",
      ],
      layout: "cards",
      items: [
        {
          title: "Name, lot and date",
          text: "Which material was tested, which lot it came from, when it was tested and which laboratory did the work.",
        },
        {
          title: "Identity",
          text: "Mass spectrometry (MS) weighs the molecule. The measured mass should agree closely with the mass calculated from the peptide's sequence.",
        },
        {
          title: "Purity",
          text: "High-performance liquid chromatography (HPLC) separates what is in the sample. Purity is the main peak's share of everything detected, as a percentage.",
        },
        {
          title: "Net peptide content",
          text: "How much of the powder's weight is peptide. The rest is mostly water and salts. Not every report includes this figure.",
        },
      ],
    },
    {
      id: "purity-and-content",
      title: "Purity and content are different numbers",
      text: [
        "A powder can be 99% pure by HPLC and still be noticeably less than 99% peptide by weight. HPLC purity compares the peptide with other substances the detector sees, and it doesn't count water or salts.",
        "Purity doesn't prove identity either. A very pure sample of the wrong molecule would still show one clean peak, so a useful report has both HPLC and MS.",
      ],
    },
    {
      id: "match-your-lot",
      title: "Match the report to your vial",
      text: ["Do this before you rely on any figure in the report."],
      layout: "steps",
      items: [
        {
          title: "Compare the lot number",
          text: "It must be the same on the report and on the packaging. This is the check that matters most.",
        },
        { title: "Compare the name and amount", text: "The material and the milligrams should match the label." },
        { title: "Check the date and laboratory", text: "Write both down with your own records for that lot." },
      ],
    },
    {
      id: "warning-signs",
      title: "When to ask questions",
      text: ["These apply to a report from any supplier, including us."],
      layout: "cards",
      items: [
        { title: "No lot number", text: "Without one, the report can't be tied to the vial in front of you." },
        { title: "No laboratory or date", text: "You can't check who ran the tests or when." },
        { title: "“Pass” without figures", text: "A result should show the measured value and the method behind it." },
        {
          title: "Signs of editing",
          text: "Mixed fonts, blurred areas or covered text are good reasons to ask for the original file.",
        },
      ],
    },
    {
      id: "request",
      title: "Get the certificate for your lot",
      text: [
        "We send certificates by email on request. Use the contact form and include the product name, the amount and the lot number printed on your packaging. If you have an order number, add that too.",
      ],
      link: { label: "Open the contact form", href: "/contact" },
    },
    {
      id: "storage",
      title: "Storage in the laboratory",
      layout: "cards",
      items: [
        { title: "Keep it sealed", text: "Leave vials closed, away from light and moisture, until the work starts." },
        {
          title: "Follow the label",
          text: "Storage conditions differ between materials. The label and the lot's own records come first.",
        },
        {
          title: "Keep the lot number",
          text: "Note it where you store the vial, so the vial and its certificate stay together.",
        },
        { title: "Ask if unsure", text: "Send us the product name and lot number with any storage question." },
      ],
    },
    {
      id: "receiving",
      title: "Shipping and receiving",
      text: [
        "Paid orders ship within 1–2 business days, with a tracking link by email. When the parcel arrives, check the seals and compare each label with your order.",
        "If something is damaged, take photos and contact us with your order number.",
      ],
      link: { label: "Read the shipping policy", href: "/legal/shipping" },
    },
  ],
  faq: [
    {
      question: "How do I know a certificate belongs to my vial?",
      answer:
        "The lot number on the certificate is the same as the one on your packaging. If it differs, the report describes another batch.",
    },
    {
      question: "Does high purity mean the vial holds the right compound?",
      answer:
        "No. HPLC measures purity. Mass spectrometry supports identity by checking the mass of the molecule. You need both.",
    },
    {
      question: "How are VETUD products tested?",
      answer: "Our products are HPLC + MS verified: HPLC for purity and mass spectrometry for identity.",
    },
    {
      question: "What is net peptide content?",
      answer:
        "The share of the powder's weight that is peptide, leaving out water and salts. It is a separate figure from HPLC purity.",
    },
    {
      question: "Why does the test date matter?",
      answer:
        "Together with the lot number and the laboratory's name, it ties the report to one batch and shows when that batch was measured.",
    },
    {
      question: "What if my lot number is missing or hard to read?",
      answer: "Send us your order number, the product name and a photo of the label, and we'll try to find the lot.",
    },
    {
      question: "Can I download certificates from the website?",
      answer: "No. Send us the lot number through the contact form and we email the available certificate.",
    },
  ],
  closing: {
    title: "Have a lot number?",
    text: "Send it to us and we'll look for its certificate.",
    label: "Request a certificate",
    href: "/contact",
  },
}

export const CATALOG_GUIDE: Guide = {
  path: "/research-catalog",
  metaTitle: "Research Peptide Catalog: Formats, Amounts and Records | VETUD",
  metaDescription:
    "How the VETUD research catalog is organised: vials, dual-chamber vials, pen kit boxes and nasal sprays, what the milligrams mean, lot records and checks on arrival.",
  eyebrow: "The catalog",
  title: "How our catalog is organized.",
  intro:
    "What the formats are, what the milligrams on the label mean and which records go with each lot. Everything is sold for laboratory research, not for human or veterinary use.",
  actions: [
    { label: "Browse the catalog", href: "/shop" },
    { label: "How to read a certificate", href: "/research-documentation" },
  ],
  sections: [
    {
      id: "formats",
      title: "The formats",
      text: [
        "Most materials come in more than one format. Each product page shows only the ones available for that material.",
      ],
      layout: "cards",
      items: [
        { title: "Vial", text: "A sealed research vial. No diluent or supplies are included." },
        {
          title: "Dual-chamber vial",
          text: "Freeze-dried powder and bacteriostatic water in one cartridge, kept in separate chambers. It fits the reusable pen.",
        },
        {
          title: "Pen kit box",
          text: "The reusable pen with one dual-chamber vial, 12 needles and a booklet, in the VETUD box.",
        },
        { title: "Nasal spray", text: "A 10 ml spray bottle in the VETUD box, for the few materials sold this way." },
        { title: "Set of 10", text: "Bacteriostatic water also comes as ten 10 ml vials in a tray." },
        {
          title: "Blends",
          text: "Some items combine two or more peptides in one vial. The product page names each one.",
        },
      ],
      link: { label: "Compare the formats in detail", href: "/dual-chamber-pen" },
    },
    {
      id: "amounts",
      title: "What the milligrams mean",
      text: [
        "The amount in milligrams (mg) is how much material the vial or cartridge is labelled to hold. Each amount is listed with its own price and stock.",
        "The amount is not a purity figure. Purity is measured for each lot and appears on its certificate of analysis.",
      ],
      link: { label: "How to read a certificate", href: "/research-documentation" },
    },
    {
      id: "product-page",
      title: "What each product page tells you",
      layout: "cards",
      items: [
        { title: "Specifications", text: "Product code, physical form, purity target and storage conditions." },
        { title: "Price and stock", text: "Every available amount, priced for your country, with live stock." },
        {
          title: "What the research says",
          text: "What has been studied, how strong the evidence is and what is still unknown.",
        },
        {
          title: "Approval status",
          text: "Whether the compound is an approved medicine anywhere, or still experimental.",
        },
      ],
    },
    {
      id: "lot-records",
      title: "Records for each lot",
      text: [
        "Records belong to a lot, not to a product name. A certificate for one lot doesn't cover the next one, so always go by the lot number.",
      ],
    },
    {
      id: "on-arrival",
      title: "When your order arrives",
      layout: "steps",
      items: [
        {
          title: "Check the parcel",
          text: "Packaging and seals should be undamaged. If they aren't, take photos and contact us with your order number.",
        },
        { title: "Compare the labels", text: "Product name, format and amount should match your order." },
        { title: "Write down the lot number", text: "You need it to request the certificate of analysis." },
        {
          title: "Store it as the label says",
          text: "Storage conditions differ between materials, so follow the ones on the label.",
        },
      ],
      link: { label: "Read the shipping policy", href: "/legal/shipping" },
    },
    {
      id: "find-a-certificate",
      title: "How to get the certificate for an item",
      layout: "steps",
      items: [
        { title: "Find the lot number", text: "It is printed on the packaging, with the product name and amount." },
        { title: "Send it to us", text: "Use the contact form, and add your order number if you have one." },
        {
          title: "Check it against the vial",
          text: "We email the available certificate. Its lot number should match yours.",
        },
      ],
      link: { label: "Request a certificate", href: "/contact" },
    },
  ],
  faq: [
    {
      question: "Can I see the catalog without an account?",
      answer: "Yes. Products, prices and stock are open to everyone.",
    },
    {
      question: "Who is the catalog for?",
      answer:
        "Qualified researchers and laboratories. The materials are not for human or veterinary use, and we give no dosing or usage guidance.",
    },
    {
      question: "Why does the same compound have several prices?",
      answer:
        "Each format and amount is a separate item. A pen kit box includes the reusable pen and needles, so it costs more than a single vial.",
    },
    {
      question: "Where do orders ship from?",
      answer: "We have warehouses in the EU and the US. Orders to the United States ship from the US warehouse.",
    },
  ],
  closing: {
    title: "Ready to look?",
    text: "Every product page lists its formats, amounts and current stock.",
    label: "Browse the catalog",
    href: "/shop",
  },
}
