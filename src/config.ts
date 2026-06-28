// GAME CONFIGS

export const CONFIG = {
    fire: {
        // Seconds the fire starts behind the line; the gap you get after the first keystroke ("fuse").
        leadSeconds: 1.25,
        // Accelerating-additive stage ramp, in WPM: first step +firstStep, then +growth more each stage.
        scaling: { firstStep: 3, growth: 2 },
        // Fire speed (WPM) at/above which punctuation, then capitals, become required to type.
        strictPunctuationWpm: 90,
        strictCapitalsWpm: 90,
    },

    meter: {
        // Meter value that triggers a powerup drop.
        full: 1,
        // max combo
        maxCombo: 3,
        // Combo grows by this each clean keystroke (resets to 0 on a typo / new stage).
        comboPerChar: 0.2,
        // Meter gained per clean keystroke = combo × chargePerCombo (then capped at `full`).
        chargePerCombo: 0.005,
        // Meter lost on a typo.
        typoPenalty: 0.002,
    },

    powerups: {
        // Leap: cursor jumps this many seconds of fire ahead.
        leapSeconds: 3,
        // Wind: fire is kicked back this many seconds of fire.
        windSeconds: 2,
        // Frost: fire freezes for this many seconds.
        frostSeconds: 2,
    },

    wager: {
        // Coals in the ring (one is live); +1 is restored per stage cleared, capped at this.
        ringSize: 6,
        // Surviving a draw recoils the fire this many seconds.
        recoilSeconds: 3,
    },

    slowmo: {
        // Committing a powerup resumes the fire from this fraction of full speed…
        start: 0.2,
        // …ramping back to full over roughly this many seconds.
        rampSeconds: 1,
    },

    visual: {
        // Characters over which a burnt letter cools from amber down to dark char.
        burnFade: 2,
        // After surviving the wager, how long the "live another day" message holds before it
        // auto-fades and typing resumes.
        survivedHoldSeconds: 2,
    },

    audio: {
        // Master level for sound effects (0-1)
        sfxGain: 0.7,
        // Background-music level (0..1); kept low so it sits under the text.
        musicVolume: 0.4,
        // Fire speed (WPM) at/above which music switches from the slow set to the fast set.
        fastBandWpm: 60,
    },
};
