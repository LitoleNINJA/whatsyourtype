export interface Quote {
    readonly text: string;
    readonly source: string;
}

export const PUBLIC_DOMAIN: readonly Quote[] = [
    {
        text: "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.",
        source: "Jane Austen, Pride and Prejudice",
    },
    {
        text: "Whenever I find myself growing grim about the mouth, I account it high time to get to sea as soon as I can.",
        source: "Herman Melville, Moby-Dick",
    },
    {
        text: "We are such stuff as dreams are made on, and our little life is rounded with a sleep.",
        source: "William Shakespeare, The Tempest",
    },
    {
        text: "Beware; for I am fearless, and therefore powerful.",
        source: "Mary Shelley, Frankenstein",
    },
    {
        text: "In the midst of chaos, there is also opportunity.",
        source: "Sun Tzu, The Art of War",
    },
    {
        text: "Two roads diverged in a wood, and I took the one less traveled by.",
        source: "Robert Frost, The Road Not Taken",
    },
    {
        text: "So we beat on, boats against the current, borne back ceaselessly into the past.",
        source: "F. Scott Fitzgerald, The Great Gatsby",
    },
    {
        text: "You see, but you do not observe.",
        source: "Arthur Conan Doyle, A Scandal in Bohemia",
    },

    // Literary famous lines (novels & plays)
    {
        text: "It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness.",
        source: "Charles Dickens, A Tale of Two Cities",
    },
    {
        text: "Marley was dead: to begin with. There is no doubt whatever about that.",
        source: "Charles Dickens, A Christmas Carol",
    },
    {
        text: "Happy families are all alike; every unhappy family is unhappy in its own way.",
        source: "Leo Tolstoy, Anna Karenina (trans. Constance Garnett)",
    },
    {
        text: "I am a sick man... I am a spiteful man. I am an unattractive man.",
        source: "Fyodor Dostoevsky, Notes from the Underground (trans. Constance Garnett)",
    },
    {
        text: "Listen to them - the children of the night. What music they make!",
        source: "Bram Stoker, Dracula",
    },
    {
        text: "Whatever our souls are made of, his and mine are the same.",
        source: "Emily Bronte, Wuthering Heights",
    },
    {
        text: "There is no such thing as a moral or an immoral book. Books are well written, or badly written. That is all.",
        source: "Oscar Wilde, The Picture of Dorian Gray (Preface)",
    },
    {
        text: "We are all in the gutter, but some of us are looking at the stars.",
        source: "Oscar Wilde, Lady Windermere's Fan",
    },
    {
        text: "There is nothing - absolute nothing - half so much worth doing as simply messing about in boats.",
        source: "Kenneth Grahame, The Wind in the Willows",
    },
    {
        text: "Fifteen men on the dead man's chest - Yo-ho-ho, and a bottle of rum!",
        source: "Robert Louis Stevenson, Treasure Island",
    },

    // Wit & humor
    {
        text: "The truth is rarely pure and never simple.",
        source: "Oscar Wilde, The Importance of Being Earnest",
    },
    {
        text: "I can resist everything except temptation.",
        source: "Oscar Wilde, Lady Windermere's Fan",
    },
    {
        text: "There is only one thing in the world worse than being talked about, and that is not being talked about.",
        source: "Oscar Wilde, The Picture of Dorian Gray",
    },
    {
        text: "Experience is the name every one gives to their mistakes.",
        source: "Oscar Wilde, Lady Windermere's Fan",
    },
    {
        text: "The only difference between the saint and the sinner is that every saint has a past, and every sinner has a future.",
        source: "Oscar Wilde, A Woman of No Importance",
    },
    {
        text: "Few things are harder to put up with than the annoyance of a good example.",
        source: "Mark Twain, Pudd'nhead Wilson",
    },
    {
        text: "When angry, count four; when very angry, swear.",
        source: "Mark Twain, Pudd'nhead Wilson",
    },
    {
        text: "Truth is the most valuable thing we have. Let us economize it.",
        source: "Mark Twain, Following the Equator",
    },
    {
        text: "Bore, n. A person who talks when you wish him to listen.",
        source: "Ambrose Bierce, The Devil's Dictionary",
    },
    {
        text: "Cynic, n. A blackguard whose faulty vision sees things as they are, not as they ought to be.",
        source: "Ambrose Bierce, The Devil's Dictionary",
    },
    {
        text: "Saint, n. A dead sinner revised and edited.",
        source: "Ambrose Bierce, The Devil's Dictionary",
    },
    {
        text: "Patience, n. A minor form of despair, disguised as a virtue.",
        source: "Ambrose Bierce, The Devil's Dictionary",
    },
    {
        text: "He that lies down with dogs shall rise up with fleas.",
        source: "Benjamin Franklin, Poor Richard's Almanack",
    },
    {
        text: "Three may keep a secret, if two of them are dead.",
        source: "Benjamin Franklin, Poor Richard's Almanack",
    },
    {
        text: "The madman is not the man who has lost his reason. The madman is the man who has lost everything except his reason.",
        source: "G.K. Chesterton, Orthodoxy",
    },
    {
        text: "The cook was a good cook, as cooks go; and as cooks go she went.",
        source: "Saki, Reginald",
    },
    {
        text: "I like work: it fascinates me. I can sit and look at it for hours.",
        source: "Jerome K. Jerome, Three Men in a Boat",
    },

    // Wisdom & philosophy (pre-1929 public-domain translations)
    {
        text: "Men are disturbed not by the things which happen, but by the opinions about the things.",
        source: "Epictetus, Enchiridion (trans. George Long)",
    },
    {
        text: "There are more things likely to frighten us than there are to crush us; we suffer more often in imagination than in reality.",
        source: "Seneca, Moral Letters to Lucilius (trans. Richard Gummere)",
    },
    {
        text: "It is with life as it is with a play - it matters not how long the action is spun out, but how good the acting is.",
        source: "Seneca, Moral Letters to Lucilius (trans. Richard Gummere)",
    },
    {
        text: "Learning without thought is labour lost; thought without learning is perilous.",
        source: "Confucius, The Analects (trans. James Legge)",
    },
    {
        text: "He who knows other men is discerning; he who knows himself is intelligent.",
        source: "Lao Tzu, Tao Te Ching (trans. James Legge)",
    },
    {
        text: "The journey of a thousand li commenced with a single step.",
        source: "Lao Tzu, Tao Te Ching (trans. James Legge)",
    },
    {
        text: "If you know the enemy and know yourself, you need not fear the result of a hundred battles.",
        source: "Sun Tzu, The Art of War (trans. Lionel Giles)",
    },
    {
        text: "Supreme excellence consists in breaking the enemy's resistance without fighting.",
        source: "Sun Tzu, The Art of War (trans. Lionel Giles)",
    },

    // Poetry lines
    {
        text: "Beauty is truth, truth beauty, - that is all ye know on earth, and all ye need to know.",
        source: "John Keats, Ode on a Grecian Urn",
    },
    {
        text: "A thing of beauty is a joy for ever: its loveliness increases; it will never pass into nothingness.",
        source: "John Keats, Endymion",
    },
    {
        text: "All that we see or seem is but a dream within a dream.",
        source: "Edgar Allan Poe, A Dream Within a Dream",
    },
    {
        text: "Because I could not stop for Death, he kindly stopped for me;",
        source: "Emily Dickinson, Because I could not stop for Death",
    },
    {
        text: "Do I contradict myself? Very well then I contradict myself, I am large, I contain multitudes.",
        source: "Walt Whitman, Song of Myself",
    },
    {
        text: "O Captain! my Captain! our fearful trip is done; the ship has weather'd every rack, the prize we sought is won.",
        source: "Walt Whitman, O Captain! My Captain!",
    },
    {
        text: "Shall I compare thee to a summer's day? Thou art more lovely and more temperate.",
        source: "William Shakespeare, Sonnet 18",
    },
    {
        text: "My name is Ozymandias, king of kings: look on my works, ye Mighty, and despair!",
        source: "Percy Bysshe Shelley, Ozymandias",
    },
    {
        text: "To strive, to seek, to find, and not to yield.",
        source: "Alfred, Lord Tennyson, Ulysses",
    },
    {
        text: "Theirs not to reason why, theirs but to do and die.",
        source: "Alfred, Lord Tennyson, The Charge of the Light Brigade",
    },

    // Science & discovery
    {
        text: "If I have seen further it is by standing on the shoulders of Giants.",
        source: "Isaac Newton, letter to Robert Hooke (1675)",
    },
    {
        text: "From so simple a beginning endless forms most beautiful and most wonderful have been, and are being, evolved.",
        source: "Charles Darwin, On the Origin of Species",
    },
    {
        text: "Man still bears in his bodily frame the indelible stamp of his lowly origin.",
        source: "Charles Darwin, The Descent of Man",
    },
    {
        text: "Ignorance more frequently begets confidence than does knowledge.",
        source: "Charles Darwin, The Descent of Man",
    },
    {
        text: "Nothing is too wonderful to be true, if it be consistent with the laws of nature.",
        source: "Michael Faraday, laboratory journal (1849)",
    },
    {
        text: "In the fields of observation, chance favors only the prepared mind.",
        source: "Louis Pasteur, lecture at Lille (1854)",
    },
    {
        text: "All my life through, the new sights of Nature made me rejoice like a child.",
        source: "Marie Curie, Pierre Curie: With Autobiographical Notes",
    },

    // Historical figures & speeches
    {
        text: "Government of the people, by the people, for the people, shall not perish from the earth.",
        source: "Abraham Lincoln, Gettysburg Address (1863)",
    },
    {
        text: "With malice toward none, with charity for all, with firmness in the right as God gives us to see the right.",
        source: "Abraham Lincoln, Second Inaugural Address (1865)",
    },
    {
        text: "A house divided against itself cannot stand.",
        source: "Abraham Lincoln, House Divided Speech (1858)",
    },
    {
        text: "If there is no struggle, there is no progress. Power concedes nothing without a demand. It never did and it never will.",
        source: "Frederick Douglass, West India Emancipation speech (1857)",
    },
    {
        text: "It is not the critic who counts; not the man who points out how the strong man stumbles.",
        source: "Theodore Roosevelt, Citizenship in a Republic (1910)",
    },
    {
        text: "The credit belongs to the man who is actually in the arena, whose face is marred by dust and sweat and blood, who strives valiantly.",
        source: "Theodore Roosevelt, Citizenship in a Republic (1910)",
    },
    {
        text: "I went to the woods because I wished to live deliberately, to front only the essential facts of life.",
        source: "Henry David Thoreau, Walden",
    },
    {
        text: "The mass of men lead lives of quiet desperation.",
        source: "Henry David Thoreau, Walden",
    },
    {
        text: "That government is best which governs least.",
        source: "Henry David Thoreau, Civil Disobedience",
    },
    {
        text: "A foolish consistency is the hobgoblin of little minds, adored by little statesmen and philosophers and divines.",
        source: "Ralph Waldo Emerson, Self-Reliance",
    },
    {
        text: "Trust thyself: every heart vibrates to that iron string.",
        source: "Ralph Waldo Emerson, Self-Reliance",
    },
];

export const WONDERLAND_QUOTES: readonly Quote[] = [
    {
        text: "Why, sometimes I've believed as many as six impossible things before breakfast.",
        source: "Lewis Carroll, Through the Looking-Glass",
    },
    {
        text: "Begin at the beginning, and go on till you come to the end: then stop.",
        source: "Lewis Carroll, Alice in Wonderland",
    },
    {
        text: "If everybody minded their own business, the world would go round a great deal faster than it does.",
        source: "Lewis Carroll, Alice in Wonderland",
    },
    {
        text: "It's no use going back to yesterday, because I was a different person then.",
        source: "Lewis Carroll, Alice in Wonderland",
    },
    {
        text: "Speak in French when you can't think of the English for a thing.",
        source: "Lewis Carroll, Through the Looking-Glass",
    },
];

export function pickQuote(pool: readonly Quote[], avoid?: Quote): Quote {
    if (pool.length === 0) throw new Error("pickQuote: empty pool");
    if (pool.length === 1) return pool[0];
    let next = pool[Math.floor(Math.random() * pool.length)];
    while (next === avoid) next = pool[Math.floor(Math.random() * pool.length)];
    return next;
}
