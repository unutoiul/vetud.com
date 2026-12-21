import type { HttpTypes } from "@medusajs/types"
import { getProductOverview } from "./product-overview"
import type { Source } from "./research/peptides"

/** Small, source-linked excerpts for the homepage; full profiles stay on the server. */
export type CollectionResearch = {
  focus: string
  headline: string
  study: string
  evidence: string
  source?: Source
}

type Brief = Omit<CollectionResearch, "source"> & { sourceIndex?: number }

// Results describe the material and population actually studied, never the shop product.
// In particular, Melanotan I and II, individual ingredients and blends are kept separate.
// Headlines say in plain words what each one is for (owner request 2026-12-21), then the proof
// (owner request 2026-11-18). Only results the linked source reports (see research/peptides.ts);
// where the evidence is thin, or comes from animals, they say so.
const BRIEFS: Record<string, Brief> = {
  retatrutide: {
    focus: "Appetite & metabolic research",
    headline: "Triple action on appetite: 24% average weight loss in 48 weeks",
    study:
      "A 2023 randomized phase 2 trial enrolled 338 adults with obesity or overweight. The highest treatment group lost 24.2% of their body weight on average, compared with 2.1% on placebo.",
    evidence: "Human trial",
  },
  tirzepatide: {
    focus: "Appetite & blood-sugar research",
    headline: "Double action on appetite: 21% average weight loss in 72 weeks",
    study:
      "SURMOUNT-1 enrolled 2,539 adults with obesity or overweight, without diabetes. The highest treatment group lost 20.9% on average, versus 3.1% on placebo, alongside lifestyle support.",
    evidence: "Human trial",
  },
  semaglutide: {
    focus: "Appetite & blood-sugar research",
    headline: "Helps the brain feel full: 15% average weight loss in 68 weeks",
    study:
      "STEP 1 enrolled 1,961 adults with obesity or overweight, without diabetes. Average weight loss was 14.9% with semaglutide versus 2.4% with placebo; both groups received lifestyle support.",
    evidence: "Human trial",
  },
  "bpc-157": {
    focus: "Tendon, muscle & tissue-repair research",
    headline: "The repair peptide: faster tendon, muscle and bone healing in animals",
    study:
      "A 2025 systematic review gathered 35 animal studies of muscle, tendon, ligament and bone injuries, in which the injured tissue healed better with BPC-157. Only one small study in people has been published.",
    evidence: "Review of animal studies",
  },
  "tb-500": {
    focus: "Cell movement & tissue-repair research",
    headline: "Built from the body's repair protein that helps cells reach a wound",
    study:
      "TB-500 is a fragment of thymosin beta-4, a protein that, in lab and animal studies, helps cells travel to wounds. The full protein has reached small human trials as eye drops and wound gels; the fragment itself hasn't been tested in people.",
    evidence: "Research review",
  },
  ipamorelin: {
    focus: "Growth-hormone signaling research",
    headline: "A growth-hormone signal with no stress-hormone spike in lab tests",
    study:
      "A 1998 study introduced ipamorelin as the first selective growth-hormone releaser: in lab and animal tests it triggered growth-hormone bursts without raising stress hormones such as cortisol, as earlier releasers did.",
    evidence: "Lab & animal study",
  },
  tesamorelin: {
    focus: "Growth-hormone & visceral-fat research",
    headline: "Targets deep belly fat: 15% less in a trial in people with HIV",
    study:
      "A randomized trial enrolled 412 adults with HIV and excess abdominal fat. Visceral fat fell 15.2% versus a 5.0% rise on placebo. This measured fat around organs, not whole-body weight loss.",
    evidence: "Human trial",
  },
  "ghk-cu": {
    focus: "Skin remodeling & collagen research",
    headline: "For firmer-looking skin and softer fine lines, in small cosmetic studies",
    study:
      "Lab studies and small cosmetic trials suggest creams with GHK-Cu can improve skin firmness and fine lines. In the lab it encourages skin cells to make collagen; the trials so far are small.",
    evidence: "Research review",
    sourceIndex: 1,
  },
  "melanotan-ii": {
    focus: "Melanin & pigmentation research",
    headline: "Wakes up skin pigment: darker skin in a first small study of three men",
    study:
      "The 1996 phase 1 pilot gave melanotan II to three men and reported increased skin pigmentation, along with nausea, tiredness and spontaneous erections. No larger trials have followed.",
    evidence: "Small human pilot",
    sourceIndex: 1,
  },
  "melanotan-i": {
    focus: "Pigmentation & light-sensitivity research",
    headline: "For sun-sensitive skin: 68% more pain-free daylight in a rare illness",
    study:
      "In a six-month US trial in people with a rare light-sensitivity disease, median pain-free daylight exposure was 69 hours with an afamelanotide implant versus 41 with placebo. This studied an implant medicine.",
    evidence: "Human trial",
  },
  "decapeptide-12": {
    focus: "Melanin & uneven skin-tone research",
    headline: "Fades brown patches: scores down 60% in a 16-week skincare routine",
    study:
      "In an open study of 33 women with melasma, a skin routine built around decapeptide-12 cream lowered melasma severity scores by 60% on average over 16 weeks. The routine also included glycolic acid and sunscreen, and there was no comparison group.",
    evidence: "Small human study",
    sourceIndex: 2,
  },
  selank: {
    focus: "Anxiety & brain-signaling research",
    headline: "The calm signal: anxiety treatment worked faster with it added",
    study:
      "In a 2015 study of 70 adults with anxiety disorders, adding Selank to phenazepam, a prescription anti-anxiety medicine, made it work sooner and with fewer side effects such as drowsiness and poor memory, the authors report.",
    evidence: "Small human study",
    sourceIndex: 1,
  },
  semax: {
    focus: "Brain signaling & stroke-recovery research",
    headline: "Brain support: better stroke recovery when added to usual care",
    study:
      "A 2018 Russian clinical study reported better recovery in people after a stroke when Semax was added to their standard care.",
    evidence: "Human study",
  },
  "mots-c": {
    focus: "Mitochondria & metabolic research",
    headline: "The metabolism peptide: kept mice on a fatty diet from gaining weight",
    study:
      "In the 2015 discovery study, MOTS-c protected mice on a high-fat diet from weight gain and insulin resistance. It hasn't been tested in human trials.",
    evidence: "Animal & cell study",
  },
  "5-amino-1mq": {
    focus: "Fat-cell metabolism research",
    headline: "Goes after a fat-cell enzyme: obese mice lost weight and body fat",
    study:
      "A 2018 study blocked the NNMT enzyme in mice made obese by a high-fat diet and reported decreases in body weight and fat. It hasn't been tested in people. This compound is not a peptide.",
    evidence: "Animal study",
  },
  "aod-9604": {
    focus: "Fat-metabolism research",
    headline: "A small piece of growth hormone, designed to work on body fat",
    study:
      "AOD-9604 is a modified fragment of growth hormone, developed in Australia as an obesity treatment and studied in fat-metabolism models. Early human trials didn't show clear enough weight loss for approval.",
    evidence: "Research review",
  },
  "ara-290": {
    focus: "Small-nerve-fiber research",
    headline: "For damaged nerves: more tiny nerve fibers after a 28-day trial",
    study:
      "In a 28-day randomized trial in people with sarcoidosis-related small-fiber neuropathy, ARA-290 increased the small nerve fibers seen in the cornea compared with placebo, and pain improved in every dose group.",
    evidence: "Human trial",
  },
  dsip: {
    focus: "Sleep & brain-signaling research",
    headline: "The sleep peptide: better sleep in some small studies, not in others",
    study:
      'Decades of DSIP research have produced mixed results: some small studies reported better sleep, others found no effect. A 2006 review called it "a still unresolved riddle".',
    evidence: "Research review",
  },
  "igf-1-lr3": {
    focus: "Growth-factor signaling research",
    headline: "A longer-lasting copy of the body's own growth signal, IGF-1",
    study:
      "IGF-1 LR3 is a long-acting analogue of IGF-1 used in cell and growth-biology research. In a 2025 study in growth-restricted unborn lambs, it did not improve growth.",
    evidence: "Animal study",
  },
  kpv: {
    focus: "Gut inflammation research",
    headline: "Calms the gut: less inflammation in mice with inflamed bowels",
    study:
      "In a 2008 study, mice with colitis (inflamed bowels) that were given KPV by mouth had less inflammation. Gut cells took the peptide up directly. It hasn't been tested in human trials.",
    evidence: "Animal & cell study",
  },
  "nad-plus": {
    focus: "Cellular energy & aging research",
    headline: "Fuel for cell energy: every cell uses it, and levels fall with age",
    study:
      "A review explains how NAD+, a coenzyme every cell uses to make energy, declines with age and in some diseases, and how researchers are trying to raise it. Studies in people are small, with mixed results. It is not a peptide.",
    evidence: "Research review",
  },
  "pt-141": {
    focus: "Sexual-desire signaling research",
    headline: "Works on desire in the brain: a lift for women with low libido in trials",
    study:
      "The RECONNECT trials enrolled 1,267 premenopausal women with low sexual desire and related distress. Bremelanotide raised desire scores and lowered distress versus placebo; the gains were modest and apply to that clinical population.",
    evidence: "Human trials",
  },
  "ss-31": {
    focus: "Mitochondrial-function research",
    headline: "For the cell's power plants: approved as a medicine for a rare disease",
    study:
      "In a 168-week extension study of 10 people with Barth syndrome, a rare disease that weakens the heart and muscles, six-minute walking distance improved by 96 meters. The FDA granted it accelerated approval for Barth syndrome in 2025.",
    evidence: "Small open-label study",
    sourceIndex: 1,
  },
  glutathione: {
    focus: "Antioxidant & oxidative-stress research",
    headline: "The body's own shield against everyday wear on its cells",
    study:
      "A 2004 review describes glutathione metabolism and its central role in protecting cells from oxidative stress.",
    evidence: "Research review",
  },
  "anua-azelaic-acid-10-hyaluron-serum": {
    focus: "Care for redness-prone skin",
    headline: "Calms the look of redness in sensitive skin",
    study: "A cosmetic serum with 10% azelaic acid and hyaluronic acid, made by Anua for skin prone to redness.",
    evidence: "Cosmetic",
  },
  "anua-niacinamide-10-txa-4-serum": {
    focus: "Dark-spot & skin-tone care",
    headline: "Fades the look of dark spots and evens out skin tone",
    study: "A cosmetic serum with 10% niacinamide and 4% tranexamic acid, made by Anua for dark spots and uneven tone.",
    evidence: "Cosmetic",
  },
}

const BLENDS: Record<string, { focus: string; headline: string }> = {
  "cjc-1295-ipamorelin": {
    focus: "Growth-hormone signaling research",
    headline: "Two growth-hormone signals in one vial",
  },
  "glow-blend": {
    focus: "Skin & tissue-repair research",
    headline: "The skin trio: three peptides studied for skin and repair",
  },
  "klow-blend": {
    focus: "Inflammation & tissue-repair research",
    headline: "Four in one: studied for skin, repair and calming inflammation",
  },
  "wolverine-blend": {
    focus: "Tissue-repair research",
    headline: "The recovery duo: two peptides studied for tissue repair",
  },
}

/** Called on the server so the carousel receives only its short research excerpts. */
export function getCollectionResearch(product: HttpTypes.StoreProduct): CollectionResearch {
  const overview = getProductOverview(product)
  const handle = product.handle ?? ""
  const brief = BRIEFS[handle]
  if (brief) {
    const { sourceIndex = 0, ...copy } = brief
    return { ...copy, source: overview?.guides[0]?.sources[sourceIndex] ?? overview?.sources[sourceIndex] }
  }
  if (BLENDS[handle] || (overview?.guides.length ?? 0) > 1) {
    return {
      focus: BLENDS[handle]?.focus ?? "Peptide-combination research",
      headline: BLENDS[handle]?.headline ?? "Several studied peptides combined in one product",
      study:
        "This combination brings together ingredients investigated across complementary research pathways. Explore the individual product profiles for each material's research context.",
      evidence: "Ingredient research",
    }
  }
  if (handle === "bacteriostatic-water") {
    return {
      focus: "Laboratory preparation",
      headline: "Laboratory diluent for material preparation",
      study:
        "Used to prepare compatible laboratory materials. Consult its product details for composition and handling guidance.",
      evidence: "Laboratory supply",
    }
  }
  return {
    focus: "Research overview",
    headline: overview?.summary || "Explore this material and its documentation",
    study:
      overview?.findings[0] ||
      overview?.sections.find((section) => section.title === "How it works")?.text ||
      "Open the product page to explore this material's research context and documentation.",
    evidence: "Research summary",
    source: overview?.sources[0],
  }
}
