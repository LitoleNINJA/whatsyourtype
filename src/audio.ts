import { wpmToCharsPerSec } from "./fire";
import { CONFIG } from "./config";

const STORAGE_KEY = "wyt:muted";

// Music files
const MUSIC: Record<"menu" | "slow" | "fast", readonly string[]> = {
    menu: ["/audio/menu-1.mp3", "/audio/menu-2.mp3"],
    slow: ["/audio/slow-calm.ogg", "/audio/slow-video-game.mp3"],
    fast: [
        "/audio/fast-eye-of-the-storm.mp3",
        "/audio/fast-battle-in-the-winter.mp3",
    ],
};
const FAST_THRESHOLD = wpmToCharsPerSec(CONFIG.audio.fastBandWpm);

type SfxName =
    | "tick"
    | "chime"
    | "draw"
    | "error"
    | "stageClear"
    | "death"
    | "ignite"
    | "tierSelect"
    | "load";

// Sound effects
const SFX_SAMPLES: Record<SfxName, string | null> = {
    tick: null, // per-keystroke tap
    chime: null, // powerup earned
    draw: "/audio/revolver_spin.mp3", // wager: cylinder spin
    error: "/audio/error.mp3", // typo
    stageClear: null, // line cleared
    death: "/audio/gun_shot.mp3", // run ends / fatal pull
    ignite: "/audio/fire_start.mp3", // fire starts
    tierSelect: "/audio/fire_transition.mp3",
    load: "/audio/reload.mp3", // wager: bullet loaded into the chamber
};

const SFX_GAINS: Partial<Record<SfxName, number>> = {
    tierSelect: 0.3,
    error: 0.5,
    ignite: 0.6,
    draw: 0.6, // cylinder spin
    death: 0.75, // the shot — let it land
    load: 0.6, // bullet seated
};

const TYPING_SAMPLE = "/audio/keyboard-typing.mp3";

let started = false;
let muted = loadMuted();
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicEl: HTMLAudioElement | null = null;
let musicUrl: string | null = null;
let currentMusicKey = "";
const buffers: Partial<Record<SfxName, AudioBuffer>> = {};
const sampleStart: Partial<Record<SfxName, number>> = {};
let typingBuffer: AudioBuffer | null = null;
let tickSlices: { offset: number; duration: number }[] = [];

export async function ensureAudio(): Promise<void> {
    if (started) return;
    started = true;

    const Ctor =
        window.AudioContext ||
        (
            window as typeof window & {
                webkitAudioContext: typeof AudioContext;
            }
        ).webkitAudioContext;
    ctx = new Ctor();
    await ctx.resume();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : CONFIG.audio.sfxGain;
    master.connect(ctx.destination);

    for (const name of Object.keys(SFX_SAMPLES) as SfxName[]) {
        const url = SFX_SAMPLES[name];
        if (!url) continue;
        fetch(url)
            .then((res) => res.arrayBuffer())
            .then((data) => ctx!.decodeAudioData(data))
            .then((buf) => {
                buffers[name] = buf;
                sampleStart[name] = findOnset(buf);
            })
            .catch(() => {
                // missing / unsupported file
            });
    }

    // Decode the typing recording and locate its keystrokes for per-keypress ticks (see playTick).
    if (TYPING_SAMPLE)
        fetch(TYPING_SAMPLE)
            .then((res) => res.arrayBuffer())
            .then((data) => ctx!.decodeAudioData(data))
            .then((buf) => {
                typingBuffer = buf;
                tickSlices = detectKeystrokes(buf);
                if (import.meta.env.DEV)
                    console.log(
                        `[audio] keystrokes detected: ${tickSlices.length}`,
                    );
            })
            .catch(() => {});

    musicEl = new Audio();
    musicEl.loop = true;
    musicEl.volume = muted ? 0 : CONFIG.audio.musicVolume;
}

function detectKeystrokes(
    buf: AudioBuffer,
): { offset: number; duration: number }[] {
    const data = buf.getChannelData(0);
    const sr = buf.sampleRate;
    const win = Math.max(1, Math.floor(sr * 0.005));
    const nWin = Math.floor(data.length / win);

    const env = new Float32Array(nWin);
    let peak = 0;
    for (let w = 0; w < nWin; w++) {
        let m = 0;
        const base = w * win;
        for (let i = 0; i < win; i++) {
            const a = Math.abs(data[base + i]);
            if (a > m) m = a;
        }
        env[w] = m;
        if (m > peak) peak = m;
    }
    if (peak === 0) return [];

    const thresh = peak * 0.18;
    const quietWindows = 10;
    const slices: { offset: number; duration: number }[] = [];
    let quiet = quietWindows;
    for (let w = 0; w < nWin; w++) {
        if (env[w] < thresh) {
            quiet++;
            continue;
        }
        if (quiet >= quietWindows) {
            const offset = Math.max(0, (w * win) / sr - 0.004);
            const duration = Math.min(0.11, buf.duration - offset);
            if (duration > 0.02) slices.push({ offset, duration });
        }
        quiet = 0;
    }
    return slices;
}

export function setScene(
    scene: "menu" | "typing" | "paused",
    fireSpeed = 0,
): void {
    if (!musicEl) return;
    if (scene === "paused") {
        musicEl.pause(); // an overlay (wager, powerup select, …) hushes the stage music
        return;
    }
    const key =
        scene === "menu"
            ? "menu"
            : fireSpeed >= FAST_THRESHOLD
              ? "fast"
              : "slow";
    if (key !== currentMusicKey) {
        currentMusicKey = key;
        applyMusic(pickFrom(MUSIC[key]));
    } else if (musicEl.paused) {
        void musicEl.play().catch(() => {}); // resume the same track after an overlay
    }
}

function pickFrom(list: readonly string[]): string | null {
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}

function applyMusic(url: string | null): void {
    if (!musicEl || url === musicUrl) return;
    musicUrl = url;
    if (!url) {
        musicEl.pause();
        musicEl.removeAttribute("src");
        return;
    }
    musicEl.src = url;
    musicEl.currentTime = 0;
    void musicEl.play().catch(() => {});
}

export function toggleMute(): boolean {
    muted = !muted;
    try {
        localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
    } catch {
        // storage unavailable
    }
    if (ctx && master)
        master.gain.linearRampToValueAtTime(
            muted ? 0 : CONFIG.audio.sfxGain,
            ctx.currentTime + 0.3,
        );
    if (musicEl) musicEl.volume = muted ? 0 : CONFIG.audio.musicVolume;
    return muted;
}

export function isMuted(): boolean {
    return muted;
}

function loadMuted(): boolean {
    try {
        return localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
        return false;
    }
}

function findOnset(buf: AudioBuffer): number {
    const data = buf.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
        const a = Math.abs(data[i]);
        if (a > peak) peak = a;
    }
    if (peak === 0) return 0;
    const thresh = peak * 0.2;
    for (let i = 0; i < data.length; i++) {
        if (Math.abs(data[i]) >= thresh)
            return Math.max(0, i / buf.sampleRate - 0.015);
    }
    return 0;
}
function play(name: SfxName): void {
    const buf = buffers[name];
    if (!ctx || !master || !buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const offset = sampleStart[name] ?? 0;
    const level = SFX_GAINS[name] ?? 1;
    const t = ctx.currentTime;
    if (level !== 1 || offset > 0) {
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(level, t + 0.004);
        src.connect(g).connect(master);
    } else {
        src.connect(master);
    }
    src.start(t, offset);
}

export function playTierSelect(): void {
    play("tierSelect");
}

export function playTick(): void {
    if (ctx && master && typingBuffer && tickSlices.length) {
        const s = tickSlices[Math.floor(Math.random() * tickSlices.length)];
        const src = ctx.createBufferSource();
        src.buffer = typingBuffer;
        const g = ctx.createGain();
        const t = ctx.currentTime;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.7, t + 0.002); // 2ms fade-in
        g.gain.setValueAtTime(0.7, t + s.duration - 0.015);
        g.gain.linearRampToValueAtTime(0, t + s.duration); // 15ms fade-out
        src.connect(g).connect(master);
        src.start(t, s.offset, s.duration);
        return;
    }
    play("tick");
}

export function playChime(): void {
    play("chime");
}

export function playRouletteDraw(): void {
    play("draw");
}

/** Wager: a bullet is loaded into the chamber. */
export function playWagerLoad(): void {
    play("load");
}

export function playError(): void {
    play("error");
}

export function playStageClear(): void {
    play("stageClear");
}

export function playDeath(): void {
    play("death");
}

export function playIgnite(): void {
    play("ignite");
}
