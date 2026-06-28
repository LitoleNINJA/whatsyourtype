import type { Quote } from "./quotes";

/**
 * Weird-fact pools for the "Curious" map.
 *
 * ┌─────────────────────────────────────────────────────────────────────────┐
 * │  ADD FACTS HERE. Each category is one topic; its `name` shows as the      │
 * │  trivia heading at the top of the screen. A stage is a "reel" — several   │
 * │  facts from one category joined into a single typing block.               │
 * │                                                                           │
 * │  To add content, just drop one-line facts into a category's `facts`       │
 * │  array (end each with a period), or add a whole new category object.      │
 * │  Keep them ASCII (no emoji), reasonably short, and verified-true.         │
 * └─────────────────────────────────────────────────────────────────────────┘
 */
export interface FactCategory {
    readonly name: string;
    readonly facts: readonly string[];
}

export const CURIOUS_FACTS: readonly FactCategory[] = [
    {
        name: "Animal Oddities",
        facts: [
            "Octopuses have three hearts and blue blood.",
            "A group of flamingos is called a flamboyance.",
            "Wombats produce cube-shaped droppings.",
            "Sloths can hold their breath longer than dolphins can.",
            "Cows have best friends and get stressed when they are separated.",
            // ADD MORE ANIMAL FACTS HERE
        ],
    },
    {
        name: "Out in Space",
        facts: [
            "A day on Venus is longer than a year on Venus.",
            "It rains diamonds on Neptune and Uranus.",
            "A teaspoon of a neutron star would weigh about a billion tons.",
            "The footprints left on the Moon will likely last for millions of years.",
            "There are more stars in the universe than grains of sand on every beach on Earth.",
            // ADD MORE SPACE FACTS HERE
        ],
    },
    {
        name: "The Human Body",
        facts: [
            "Your stomach grows a new lining every few days so it does not digest itself.",
            "You are about a centimeter taller in the morning than at night.",
            "Babies are born with around a hundred more bones than adults have.",
            "Tooth enamel is the hardest substance the human body produces.",
            "For its size, the jaw muscle is one of the strongest in your body.",
            // ADD MORE BODY FACTS HERE
        ],
    },
    // ADD A NEW CATEGORY HERE:
    // { name: "Your Topic", facts: ["A fact.", "Another fact."] },
];

// A stage bundles several facts, and the bundle grows as stages climb (3 up to 6).
function reelSize(stageIndex: number): number {
    return Math.min(6, 3 + Math.floor(stageIndex / 2));
}

/**
 * Build one stage from the fact pools: pick a category (avoiding an immediate repeat of the
 * last stage's), then join N distinct facts from it into a single block. `source` becomes the
 * trivia heading. Returns a normal Quote so the rest of the engine is unchanged.
 */
export function assembleReel(
    categories: readonly FactCategory[],
    stageIndex: number,
    avoid?: Quote,
): Quote {
    const usable = categories.filter((c) => c.facts.length > 0);
    if (usable.length === 0)
        return { text: "Add some facts to get curious.", source: "Curious" };

    let cat = usable[Math.floor(Math.random() * usable.length)];
    for (
        let i = 0;
        usable.length > 1 && avoid && cat.name === avoid.source && i < 8;
        i++
    )
        cat = usable[Math.floor(Math.random() * usable.length)];

    const pool = [...cat.facts];
    const n = Math.min(reelSize(stageIndex), pool.length);
    const picked: string[] = [];
    while (picked.length < n)
        picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);

    return { text: picked.join(" "), source: cat.name };
}
