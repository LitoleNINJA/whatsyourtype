import { gsap } from "gsap";
import { activeMap, MAPS, setActiveMap } from "./maps";
import { navSelectSlot, navTier } from "./nav";
import { CONFIG } from "./config";
import { FIRE_COOLDOWN, TIERS, tierById } from "./fire";
import {
    METER_FULL,
    POWERUPS,
    type PowerupKind,
    type SlotIndex,
    type SlotState,
} from "./powerups";
import { type GameEvent, type GameState, type RunState } from "./state";
import {
    ensureAudio,
    isMuted,
    playDeath,
    playIgnite,
    playRouletteDraw,
    playStageClear,
    playWagerLoad,
    setScene,
    toggleMute,
} from "./audio";

const REDUCE = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Els {
    stage: HTMLElement;
    viewMenu: HTMLElement;
    viewGame: HTMLElement;
    tierCards: HTMLElement;
    mapPicker: HTMLElement;
    hudTier: HTMLElement;
    hudStage: HTMLElement;
    hudTrivia: HTMLElement;
    clock: HTMLElement;
    statCorrect: HTMLElement;
    statWpm: HTMLElement;
    statErrors: HTMLElement;
    fuse: HTMLElement;
    lineWrap: HTMLElement;
    line: HTMLElement;
    startHint: HTMLElement;
    slots: HTMLElement;
    meter: HTMLElement;
    meterFill: HTMLElement;
    shotFlash: HTMLElement;
    overlays: Record<OverlayPhase, HTMLElement>;
}

type OverlayPhase = "SELECT" | "ROULETTE" | "STAGE_CLEAR" | "DEAD";
const OVERLAY_PHASES: readonly OverlayPhase[] = [
    "SELECT",
    "ROULETTE",
    "STAGE_CLEAR",
    "DEAD",
];

let els: Els;
let particleField: EmberField;

export function mount(dispatch: (e: GameEvent) => void): void {
    const root = document.getElementById("app");
    if (!root) throw new Error("#app not found");

    applySkin();
    root.innerHTML = skeleton();

    const $ = <T extends HTMLElement>(sel: string): T => {
        const el = root.querySelector<T>(sel);
        if (!el) throw new Error(`missing element: ${sel}`);
        return el;
    };

    els = {
        stage: $(".stage"),
        viewMenu: $(".view-menu"),
        viewGame: $(".view-game"),
        tierCards: $(".tier-cards"),
        mapPicker: $(".maps"),
        hudTier: $(".hud-tier"),
        hudStage: $(".hud-stage"),
        hudTrivia: $(".hud-trivia"),
        clock: $(".clock"),
        statCorrect: $(".stat-correct .stat-val"),
        statWpm: $(".stat-wpm .stat-val"),
        statErrors: $(".stat-errors .stat-val"),
        fuse: $(".fuse"),
        lineWrap: $(".line-wrap"),
        line: $(".line"),
        startHint: $(".start-hint"),
        slots: $(".slots"),
        meter: $(".meter"),
        meterFill: $(".meter-fill"),
        shotFlash: $(".shot-flash"),
        overlays: {
            SELECT: $('[data-overlay="SELECT"]'),
            ROULETTE: $('[data-overlay="ROULETTE"]'),
            STAGE_CLEAR: $('[data-overlay="STAGE_CLEAR"]'),
            DEAD: $('[data-overlay="DEAD"]'),
        },
    };

    els.tierCards.innerHTML = TIERS.map(
        (t) => `
      <button class="tier" data-tier="${t.id}">
        <span class="tier-name">${t.name}</span>
        <span class="tier-wpm">${t.openingWpm} wpm</span>
        <span class="tier-blurb">${t.blurb}</span>
      </button>`,
    ).join("");
    els.mapPicker.innerHTML = mapButtons();

    els.stage.addEventListener("click", (e) => {
        const target = (e.target as HTMLElement).closest<HTMLElement>(
            "[data-tier],[data-action],[data-map]",
        );
        if (!target) return;
        const map = target.dataset.map;
        if (map) {
            setActiveMap(map);
            applySkin();
            particleField?.resize();
            els.mapPicker.innerHTML = mapButtons();
            return;
        }
        const tier = target.dataset.tier;
        if (tier) {
            void ensureAudio();
            dispatch({ type: "START", tier: tierById(tier) });
            return;
        }
        switch (target.dataset.action) {
            case "commit":
                dispatch({
                    type: "SELECT_POWERUP",
                    slot: Number(target.dataset.slot) as SlotIndex,
                });
                return;
            case "draw":
                drawWager(dispatch);
                return;
            case "next":
                dispatch({ type: "NEXT_STAGE" });
                return;
            case "restart":
                dispatch({ type: "RESTART" });
                return;
        }
    });

    const muteBtn = $(".mute");
    muteBtn.classList.toggle("is-muted", isMuted());
    muteBtn.addEventListener("click", () => {
        void ensureAudio();
        muteBtn.classList.toggle("is-muted", toggleMute());
    });

    particleField = new EmberField($(".embers"));
    particleField.resize();
    window.addEventListener("resize", () => {
        particleField.resize();
        lineHeightCache = 0;
    });

    // Browsers block audio until a user gesture, so start it on the FIRST interaction of any kind
    // (not just starting a run) — that's the earliest the menu music can begin.
    const unlock = (): void => void ensureAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
}

export const particles = {
    update: (dt: number): void => particleField?.update(dt),
};

let lastBase: "MENU" | "GAME" | null = null;
let lastOverlay: OverlayPhase | null = null;
let lineText = "";
let lastErrors = 0;
let lastSlotKinds: [PowerupKind | null, PowerupKind | null] = [null, null];
let lastRouletteCoals = -1;
let lastSummaryKey = ""; // so the stage-clear/death summary is built once, not every frame
let survivedSince = 0; // performance.now() when SURVIVED began (0 = not in it); times message→armed
const SURVIVED_HOLD_MS = CONFIG.visual.survivedHoldSeconds * 1000;
let drawing = false;
let fireWasOff = true;
let prevFirePos = 0; // last rendered fire-edge position, so Wind knows where to sweep back from
let windSweep: { pos: number } | null = null; // when set, the fire edge renders from here (blow-back)
let lineHeightCache = 0; // px height of one wrapped line; recomputed on resize

function lineHeightPx(): number {
    if (!lineHeightCache) {
        // font-size is reliably px from getComputedStyle; 1.9 mirrors the .line-wrap line-height.
        lineHeightCache = parseFloat(getComputedStyle(els.line).fontSize) * 1.9 || 0;
    }
    return lineHeightCache;
}

export function render(state: GameState): void {
    const base = state.phase === "MENU" ? "MENU" : "GAME";
    const overlay = OVERLAY_PHASES.includes(state.phase as OverlayPhase)
        ? (state.phase as OverlayPhase)
        : null;

    // Music plays only on the typing screen: menu track on the menu, the slow/fast set by fire speed
    // while typing, and paused under any overlay (powerup select, the wager, stage clear, death).
    setScene(
        base === "MENU" ? "menu" : overlay ? "paused" : "typing",
        "run" in state ? state.run.fireSpeed : 0,
    );

    toggle(els.viewMenu, base === "MENU");
    toggle(els.viewGame, base === "GAME");
    for (const phase of OVERLAY_PHASES)
        toggle(els.overlays[phase], phase === overlay);
    if (overlay !== "ROULETTE") lastRouletteCoals = -1;
    if (!overlay) lastSummaryKey = "";

    if (base === "GAME" && "run" in state) {
        renderGame(state.run, state.phase);
        if (overlay) renderOverlay(overlay, state.run);
    } else {
        // MENU: drop fire sparks and clear per-run render caches so the next run starts clean.
        particleField?.setFire(null, 0, 0);
        lineText = "";
        lastErrors = 0;
        lastSlotKinds = [null, null];
        fireWasOff = true;
        windSweep = null;
        const tier = navTier();
        for (let i = 0; i < els.tierCards.children.length; i++) {
            els.tierCards.children[i].classList.toggle(
                "is-selected",
                i === tier,
            );
        }
    }

    if (base !== lastBase) {
        enter(base === "MENU" ? els.viewMenu : els.viewGame);
        lastBase = base;
    }
    if (overlay !== lastOverlay) {
        if (overlay) {
            enter(els.overlays[overlay]);
            if (overlay === "STAGE_CLEAR") playStageClear();
            else if (overlay === "ROULETTE") insertBullet();
            else if (overlay === "DEAD") {
                playDeath();
                flashShot();
            }
        }
        lastOverlay = overlay;
    }
}

const BURN_FADE = CONFIG.visual.burnFade; // chars over which a burnt letter cools from amber to char

// Hot amber at the flame, cooling to a dark char as `heat` drops (1 just behind the flame → 0).
function burnColor(heat: number): string {
    const h = Math.max(0, Math.min(1, heat));
    return `rgba(255, ${Math.round(80 + h * 100)}, ${Math.round(35 + h * 45)}, ${(0.16 + h * 0.8).toFixed(2)})`;
}

function charClass(
    i: number,
    fireEdge: number,
    cursor: number,
    mistyped: boolean,
): string {
    if (i === fireEdge) return "ch is-fire";
    if (i < cursor) return "ch is-done";
    if (i === cursor) return mistyped ? "ch is-cur is-wrong" : "ch is-cur";
    return "ch";
}

function renderGame(run: RunState, phase: GameState["phase"]): void {
    els.hudTier.textContent = run.tier.name;
    els.hudStage.textContent = `stage ${run.stageIndex + 1}`;
    els.clock.textContent = `${run.gameTime.toFixed(1)}s`;
    // Live stats — subtle, just above the line: correct (green), wpm (center), errors (red).
    els.statCorrect.textContent = String(run.typedChars);
    els.statErrors.textContent = String(run.errors);
    els.statWpm.textContent = wpmValue(run);

    const justErrored = run.errors > lastErrors;
    if (justErrored) shakeLine();
    lastErrors = run.errors;

    if (run.quote.text !== lineText) {
        lineText = run.quote.text;
        // Regular spaces (not &nbsp;) so the line can wrap at word boundaries; .line is pre-wrap.
        els.line.innerHTML = [...run.quote.text]
            .map((ch) => `<span class="ch">${ch === " " ? " " : escapeHtml(ch)}</span>`)
            .join("");
        els.hudTrivia.textContent = run.quote.source; // the "trivia" up top
    }

    // One-shot commit flourish — a Wind commit kicks off the fire blow-back sweep used just below.
    if (run.pendingEffect) {
        playEffect(run.pendingEffect, run);
        run.pendingEffect = null;
    }

    // Fire chars show while burning (TYPING) and while frozen behind the SURVIVED message. During a
    // Wind blow-back the rendered edge animates (windSweep) independently of the logical firePosition.
    const showFire = phase === "TYPING" || phase === "SURVIVED";
    const renderedFirePos = windSweep ? windSweep.pos : run.firePosition;
    const fireEdge = showFire ? Math.floor(renderedFirePos) : -1;
    prevFirePos = renderedFirePos;
    const spans = els.line.children;
    for (let i = 0; i < spans.length; i++) {
        const span = spans[i] as HTMLElement;
        if (fireEdge >= 0 && i < fireEdge) {
            // Behind the flame: a continuous amber→char fade, so burning blends into burnt with no step.
            if (i >= fireEdge - BURN_FADE) {
                span.className = "ch";
                span.style.color = burnColor(
                    (i - (fireEdge - BURN_FADE)) / BURN_FADE,
                );
            } else {
                span.style.color = "";
                span.className = "ch is-burnt";
            }
        } else {
            span.style.color = "";
            span.className = charClass(i, fireEdge, run.cursor, run.mistyped);
        }
    }

    // SURVIVED breather: hold the dimmed "live another day" message briefly, then fade back to
    // normal and wait — armed, clock and fire frozen — for a keystroke to resume.
    let survivedReady = false;
    if (phase === "SURVIVED") {
        if (survivedSince === 0) survivedSince = performance.now();
        survivedReady = performance.now() - survivedSince >= SURVIVED_HOLD_MS;
    } else {
        survivedSince = 0;
    }
    els.viewGame.classList.toggle(
        "is-survived",
        phase === "SURVIVED" && !survivedReady,
    );

    // Scroll the wrapped text so the current line sits one line below the top of the window.
    const cursorSpan = spans[
        Math.min(run.cursor, spans.length - 1)
    ] as HTMLElement | undefined;
    if (cursorSpan) {
        const lh = lineHeightPx();
        const rel =
            cursorSpan.getBoundingClientRect().top -
            els.line.getBoundingClientRect().top;
        els.line.style.transform = `translateY(${(lh - rel).toFixed(1)}px)`;
        if (justErrored) blockedBump(cursorSpan);
    }

    // Sparks only while the fire is actively advancing — not during the frozen breather.
    const fireSpan =
        phase === "TYPING" && fireEdge >= 0
            ? (spans[fireEdge] as HTMLElement | undefined)
            : undefined;
    if (fireSpan) {
        const r = fireSpan.getBoundingClientRect();
        particleField?.setFire(
            r.left + r.width / 2,
            r.top + r.height / 2,
            run.fireSpeed,
        );
    } else {
        particleField?.setFire(null, 0, 0);
    }

    // The fire "ignites" when it crosses from off-screen (lead) onto the line — pop + flash, once.
    if (phase === "FUSE") fireWasOff = true;
    else if (phase === "TYPING") {
        const off = run.firePosition < 0;
        if (fireWasOff && !off) {
            playIgnite();
            igniteFlash();
        }
        fireWasOff = off;
    }

    // Before the first keystroke: armed and waiting. After it: the fire "fuses in" from off-screen
    // (firePosition < 0) over FIRE_COOLDOWN seconds; the fuse bar shrinks as ignition nears.
    // Armed and waiting: before the first keystroke (FUSE) or after the post-wager breather fades.
    els.startHint.classList.toggle("is-on", phase === "FUSE" || survivedReady);
    const fusing = phase === "TYPING" && run.firePosition < 0;
    const fuseLeft = fusing
        ? Math.max(0, 1 - (run.gameTime - run.stageStartedAt) / FIRE_COOLDOWN)
        : 0;
    els.fuse.classList.toggle("is-on", fusing);
    els.fuse.style.setProperty("--fuse", String(fuseLeft));

    els.line.classList.toggle("is-frozen", run.frostUntil > run.gameTime);

    els.meterFill.style.transform = `scaleX(${Math.min(METER_FULL, run.meter)})`;
    els.meter.classList.toggle("is-full", run.meter >= METER_FULL);
    syncSlots(run.slots);
}

// Rebuild the slot pips only when they change, and pop a freshly dropped powerup in its hue.
function syncSlots(slots: SlotState): void {
    const kinds: [PowerupKind | null, PowerupKind | null] = [
        slots[0]?.kind ?? null,
        slots[1]?.kind ?? null,
    ];
    if (kinds[0] === lastSlotKinds[0] && kinds[1] === lastSlotKinds[1]) return;
    els.slots.innerHTML = [kinds[0], kinds[1]].map(slotMarkup).join("");
    for (const i of [0, 1] as const) {
        if (kinds[i] && !lastSlotKinds[i]) pulseSlot(i);
    }
    lastSlotKinds = kinds;
}

function pulseSlot(i: number): void {
    if (REDUCE) return;
    const el = els.slots.children[i] as HTMLElement | undefined;
    if (!el) return;
    gsap.fromTo(
        el,
        { scale: 1.5 },
        {
            scale: 1,
            duration: 0.45,
            ease: "back.out(2.2)",
            clearProps: "transform",
        },
    );
}

// Spin the revolver cylinder for a beat of suspense, then resolve the pull. The outcome (recoil
// back to TYPING, or a fatal shot) is the reveal — the spin and the held breath buy the moment.
export function drawWager(dispatch: (e: GameEvent) => void): void {
    if (drawing) return;
    drawing = true;
    playRouletteDraw();
    const chambers = els.overlays.ROULETTE.querySelector(
        ".chambers",
    ) as HTMLElement | null;
    const reveal = (): void => {
        drawing = false;
        dispatch({ type: "ROULETTE_DRAW" });
    };
    if (REDUCE || !chambers) {
        reveal();
        return;
    }
    gsap.set(chambers, { rotation: 0 });
    // the loaded bullet blurs away as it spins — you lose track of which chamber holds it
    const bullet = els.overlays.ROULETTE.querySelector(
        ".bullet",
    ) as HTMLElement | null;
    if (bullet) gsap.to(bullet, { opacity: 0, duration: 0.3, ease: "power1.in" });
    gsap.to(chambers, {
        rotation: 360 * 3 + Math.floor(Math.random() * 360), // a few fast turns, random stop
        duration: 1.1,
        ease: "power3.out",
        onComplete: () => gsap.delayedCall(0.22, reveal), // a held breath before the hammer falls
    });
}

function renderOverlay(phase: OverlayPhase, run: RunState): void {
    const el = els.overlays[phase];
    switch (phase) {
        case "SELECT": {
            el.querySelector(".overlay-body")!.innerHTML = [0, 1]
                .map((i) => ({ i, item: run.slots[i] }))
                .filter((s) => s.item)
                .map(
                    ({ i, item }) =>
                        `<button class="card ${i === navSelectSlot() ? "is-selected" : ""}" data-action="commit" data-slot="${i}" style="--hue:${POWERUPS[item!.kind].hue}">
               <span class="card-glyph">${POWERUPS[item!.kind].glyph}</span>
               <span class="card-name">${POWERUPS[item!.kind].name}</span>
             </button>`,
                )
                .join("");
            break;
        }
        case "ROULETTE": {
            if (run.ring.coals !== lastRouletteCoals) {
                el.querySelector(".chambers")!.innerHTML = chambersMarkup(
                    run.ring.coals,
                );
                el.querySelector(".odds-n")!.textContent = String(
                    run.ring.coals,
                );
                lastRouletteCoals = run.ring.coals;
            }
            break;
        }
        case "STAGE_CLEAR":
        case "DEAD": {
            // Stats are frozen while the overlay is up — build the summary once, not every frame.
            const key = `${phase}|${run.stageIndex}|${run.typedChars}|${run.errors}`;
            if (key !== lastSummaryKey) {
                lastSummaryKey = key;
                let html: string;
                if (phase === "STAGE_CLEAR") {
                    // Just this stage: counters minus the baseline snapped at the stage's first key.
                    const correct = run.typedChars - run.stageBaseChars;
                    const errors = run.errors - run.stageBaseErrors;
                    const t = run.gameTime - run.stageBaseTime;
                    const wpm =
                        t >= 0.5 ? String(Math.round(correct / 5 / (t / 60))) : "—";
                    html = statsCard(
                        correct,
                        errors,
                        wpm,
                        `stage ${run.stageIndex + 1} · ${t.toFixed(0)}s`,
                    );
                } else {
                    // Death: the whole run.
                    html = statsCard(
                        run.typedChars,
                        run.errors,
                        wpmValue(run),
                        `reached stage ${run.stageIndex + 1} · ${run.gameTime.toFixed(0)}s`,
                    );
                }
                el.querySelector(".stats")!.innerHTML = html;
            }
            break;
        }
    }
}

function slotMarkup(kind: PowerupKind | null): string {
    if (!kind) return `<span class="slot is-empty"></span>`;
    const p = POWERUPS[kind];
    return `<span class="slot" style="--hue:${p.hue}"><span class="slot-glyph">${p.glyph}</span></span>`;
}

// One chamber hole per remaining odd (coals = chambers still in play); they spin on a pull.
// Chamber 0 sits at the top (12 o'clock), where the loaded round is seated.
function chambersMarkup(chambers: number): string {
    let out = "";
    for (let i = 0; i < chambers; i++) {
        const angle = i * (360 / chambers);
        out += `<span class="chamber" style="transform:rotate(${angle}deg) translateY(-3.35rem)"></span>`;
    }
    return out;
}

// Muzzle flash on a fatal pull.
function flashShot(): void {
    if (REDUCE) return;
    gsap.fromTo(
        els.shotFlash,
        { opacity: 0.9 },
        { opacity: 0, duration: 0.5, ease: "power2.out" },
    );
}

// Wager opens: load a bullet into the cylinder (drops in, with the load sound).
function insertBullet(): void {
    playWagerLoad();
    const bullet = els.overlays.ROULETTE.querySelector(
        ".bullet",
    ) as HTMLElement | null;
    if (!bullet) return;
    if (REDUCE) {
        gsap.set(bullet, { opacity: 1, y: 0, scale: 1 });
        return;
    }
    gsap.fromTo(
        bullet,
        { opacity: 0, y: -20, scale: 0.6 },
        { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: "back.out(2)" },
    );
}

function toggle(el: HTMLElement, on: boolean): void {
    el.classList.toggle("is-active", on);
}

function enter(el: HTMLElement): void {
    // clearProps hands the resting/exit state back to CSS; a lingering inline opacity:1 would
    // override the .is-active toggle and keep a "hidden" view painted on top.
    if (REDUCE) return;
    gsap.fromTo(
        el,
        { opacity: 0, y: 8, scale: 0.992 },
        {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.45,
            ease: "power2.out",
            clearProps: "all",
        },
    );
}

// Just the number (or an em dash before there's enough signal) — the stat's label says "wpm".
function wpmValue(run: RunState): string {
    if (run.typingStartedAt === null) return "—";
    const elapsed = run.gameTime - run.typingStartedAt;
    if (elapsed < 0.5) return "—";
    return String(Math.round(run.typedChars / 5 / (elapsed / 60)));
}

// A tidy 2×2 stat card (used per-stage on clear, run-total on death) plus a context caption.
function statsCard(
    correct: number,
    errors: number,
    wpm: string,
    caption: string,
): string {
    const total = correct + errors;
    const acc = total > 0 ? Math.round((correct / total) * 100) : 100;
    const tile = (val: string, lbl: string, cls = ""): string =>
        `<div class="sum"><span class="sum-val ${cls}">${val}</span><span class="sum-lbl">${lbl}</span></div>`;
    return (
        `<div class="summary">` +
        tile(wpm, "wpm", "sum-wpm") +
        tile(`${acc}%`, "accuracy") +
        tile(String(correct), "correct", "sum-good") +
        tile(String(errors), "errors", "sum-bad") +
        `</div>` +
        `<p class="summary-cap">${caption}</p>`
    );
}

// Error/effect flourishes live on the window (.line-wrap), not .line — the rAF scroll owns .line's
// transform every frame and would clobber any GSAP tween on it.
function shakeLine(): void {
    if (REDUCE) return;
    gsap.fromTo(
        els.lineWrap,
        { x: -5 },
        {
            x: 0,
            duration: 0.5,
            ease: "elastic.out(1.1, 0.35)",
            clearProps: "transform",
        },
    );
}

// The current char lurches forward and elastically snaps back — it tried to advance and got blocked.
// Uses `left` on the relatively-positioned cursor char (not a transform): a purely visual offset
// that reserves its original space, so it never reflows the line / re-wraps the text.
function blockedBump(span: HTMLElement): void {
    if (REDUCE) return;
    gsap.fromTo(
        span,
        { left: 7 },
        {
            left: 0,
            duration: 0.45,
            ease: "elastic.out(1.3, 0.3)",
            clearProps: "left",
        },
    );
}

function igniteFlash(): void {
    if (REDUCE) return;
    gsap.fromTo(
        els.lineWrap,
        { scale: 1.03 },
        { scale: 1, duration: 0.4, ease: "power2.out", clearProps: "scale" },
    );
}

// Flourish on powerup commit: Wind blows the fire back (edge sweep + leftward ember gust), Leap
// throws the line forward, Frost pops it.
function playEffect(kind: PowerupKind, run: RunState): void {
    if (REDUCE) return;
    if (kind === "wind") {
        // Animate the visible fire edge rushing back from where it was to its recoiled spot.
        const sweep = { pos: prevFirePos };
        windSweep = sweep;
        gsap.to(sweep, {
            pos: run.firePosition,
            duration: 0.38,
            ease: "power2.out",
            onComplete: () => {
                windSweep = null;
            },
        });
        const cur = els.line.children[run.cursor] as HTMLElement | undefined;
        if (cur) {
            const r = cur.getBoundingClientRect();
            particleField?.gust(r.left + r.width / 2, r.top + r.height / 2);
        }
        gsap.fromTo(
            els.lineWrap,
            { x: -10 },
            { x: 0, duration: 0.5, ease: "power3.out", clearProps: "x" },
        );
    } else if (kind === "leap") {
        gsap.fromTo(
            els.lineWrap,
            { x: 16 },
            { x: 0, duration: 0.45, ease: "power3.out", clearProps: "x" },
        );
    } else {
        gsap.fromTo(
            els.lineWrap,
            { scale: 1.04 },
            {
                scale: 1,
                duration: 0.55,
                ease: "power2.out",
                clearProps: "scale",
            },
        );
    }
}

function mapButtons(): string {
    return MAPS.map(
        (m) =>
            `<button class="map ${m.id === activeMap().id ? "is-active" : ""}" data-map="${m.id}">${m.name}</button>`,
    ).join("");
}

function applySkin(): void {
    const s = activeMap().skin;
    const root = document.documentElement.style;
    root.setProperty("--bg", s.bg);
    root.setProperty("--ink", s.ink);
    root.setProperty("--ink-dim", s.inkDim);
    root.setProperty("--ember", s.ember);
    root.setProperty("--glow", s.glow);
}

function escapeHtml(ch: string): string {
    return ch === "<"
        ? "&lt;"
        : ch === ">"
          ? "&gt;"
          : ch === "&"
            ? "&amp;"
            : ch;
}

function skeleton(): string {
    return `
    <canvas class="embers"></canvas>
    <main class="stage">
      <section class="view view-menu">
        <h1 class="title">What's Your Type</h1>
        <p class="tagline">Type ahead of the fire.</p>
        <div class="tiers">
          <span class="axis axis-a">marathon</span>
          <div class="tier-cards"></div>
          <span class="axis axis-b">sprint</span>
        </div>
        <div class="maps"></div>
      </section>

      <section class="view view-game">
        <header class="hud">
          <span class="hud-tier"></span>
          <span class="hud-trivia"></span>
          <span class="hud-stage"></span>
        </header>
        <div class="livestats">
          <span class="stat stat-correct"><span class="stat-val"></span><span class="stat-lbl">correct</span></span>
          <span class="stat stat-wpm"><span class="stat-val"></span><span class="stat-lbl">wpm</span></span>
          <span class="stat stat-errors"><span class="stat-val"></span><span class="stat-lbl">errors</span></span>
        </div>
        <div class="line-wrap">
          <span class="fuse"></span>
          <p class="line"></p>
        </div>
        <p class="start-hint">press any key to start typing</p>
        <div class="slots"></div>
        <div class="meter"><span class="meter-fill"></span></div>
        <div class="survived">
          <p class="survived-text">So you live to type another day</p>
        </div>
        <span class="clock"></span>
      </section>

      <div class="overlay" data-overlay="SELECT">
        <div class="panel">
          <h2>Commit a powerup</h2>
          <p class="muted"><kbd>Tab</kbd> cycle · <kbd>Enter</kbd> commit — no cancel.</p>
          <div class="overlay-body"></div>
        </div>
      </div>

      <div class="overlay" data-overlay="ROULETTE">
        <div class="panel">
          <h2>The fire burned you</h2>
          <div class="cylinder">
            <div class="chambers"></div>
            <span class="bullet"></span>
            <div class="cyl-hub"><span class="odds-label">1 in</span><span class="odds-n"></span></div>
          </div>
          <p class="muted">Fancy your odds ?</p>
          <button class="btn btn-draw" data-action="draw">Pull the trigger</button>
        </div>
      </div>

      <div class="overlay" data-overlay="STAGE_CLEAR">
        <div class="panel">
          <h2>Stage cleared</h2>
          <div class="stats"></div>
          <button class="btn" data-action="next">Continue</button>
        </div>
      </div>

      <div class="overlay" data-overlay="DEAD">
        <div class="panel">
          <h2>The fire wins</h2>
          <div class="stats"></div>
          <button class="btn" data-action="restart">Try again</button>
        </div>
      </div>
    </main>
    <button class="mute" aria-label="Toggle sound" title="Toggle sound">♪</button>
    <div class="shot-flash"></div>
  `;
}

interface Ember {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    life: number;
    max: number;
}

/** Ambient ember drift on a canvas behind the text. This is mood, not the fire mechanic (step 3+). */
class EmberField {
    private ctx: CanvasRenderingContext2D;
    private embers: Ember[] = [];
    private w = 0;
    private h = 0;
    private dpr = 1;
    private sparks: Ember[] = [];
    private fireX: number | null = null;
    private fireY = 0;
    private fireSpeed = 0;
    private sparkAccum = 0;

    constructor(private canvas: HTMLCanvasElement) {
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("2d context unavailable");
        this.ctx = ctx;
    }

    resize(): void {
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.w = window.innerWidth;
        this.h = window.innerHeight;
        this.canvas.width = this.w * this.dpr;
        this.canvas.height = this.h * this.dpr;
        this.canvas.style.width = `${this.w}px`;
        this.canvas.style.height = `${this.h}px`;
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        const target = REDUCE
            ? 0
            : Math.round(this.w * activeMap().particle.density * 0.12);
        this.embers = Array.from({ length: target }, () => this.spawn(true));
    }

    private spawn(scatter: boolean): Ember {
        const max = 3 + Math.random() * 5;
        return {
            x: Math.random() * this.w,
            y: scatter ? Math.random() * this.h : this.h + 8,
            vx: (Math.random() - 0.5) * 6,
            vy: -(activeMap().particle.rise + Math.random() * 14),
            size: 0.6 + Math.random() * 1.6,
            life: scatter ? Math.random() * max : 0,
            max,
        };
    }

    /** Where the fire's leading edge is on screen (canvas px), and how fast it's burning. */
    setFire(x: number | null, y: number, speed: number): void {
        this.fireX = x;
        this.fireY = y;
        this.fireSpeed = speed;
    }

    /** A wind burst: a fan of embers blown hard leftward from (x, y) — the fire getting shoved back. */
    gust(x: number, y: number): void {
        if (REDUCE) return;
        for (let i = 0; i < 64; i++) {
            this.sparks.push({
                x: x - Math.random() * 30,
                y: y + (Math.random() - 0.5) * 26,
                vx: -170 - Math.random() * 230,
                vy: (Math.random() - 0.5) * 90,
                size: 1 + Math.random() * 2.4,
                life: 0,
                max: 0.45 + Math.random() * 0.45,
            });
        }
    }

    update(dt: number): void {
        const { ctx, w, h } = this;
        ctx.clearRect(0, 0, w, h);
        ctx.globalCompositeOperation = "lighter";
        const hue = activeMap().particle.hue;
        for (const e of this.embers) {
            e.life += dt;
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            if (e.life >= e.max || e.y < -8)
                Object.assign(e, this.spawn(false));
            const fade = Math.sin((e.life / e.max) * Math.PI);
            ctx.fillStyle = `hsla(${hue}, 90%, 60%, ${0.5 * fade})`;
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
            ctx.fill();
        }
        this.updateSparks(dt, hue);
        ctx.globalCompositeOperation = "source-over";
    }

    // Sparks thrown off the fire's leading edge — denser the faster it burns.
    private updateSparks(dt: number, hue: number): void {
        if (REDUCE) {
            this.sparks.length = 0;
            return;
        }
        const { ctx } = this;
        if (this.fireX !== null) {
            // A hot glow at the base, so the burning edge reads as molten, not just dotted.
            const glow = ctx.createRadialGradient(
                this.fireX, this.fireY, 0,
                this.fireX, this.fireY, 24,
            );
            glow.addColorStop(0, `hsla(${hue + 14}, 100%, 66%, 0.5)`);
            glow.addColorStop(1, `hsla(${hue}, 100%, 50%, 0)`);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(this.fireX, this.fireY, 24, 0, Math.PI * 2);
            ctx.fill();

            this.sparkAccum += this.fireSpeed * 9 * dt;
            while (this.sparkAccum >= 1 && this.sparks.length < 180) {
                this.sparkAccum -= 1;
                this.sparks.push({
                    x: this.fireX + (Math.random() - 0.5) * 10,
                    y: this.fireY + (Math.random() - 0.5) * 6,
                    vx: (Math.random() - 0.5) * 30,
                    vy: -55 - Math.random() * 115,
                    size: 1 + Math.random() * 2.2,
                    life: 0,
                    max: 0.4 + Math.random() * 0.5,
                });
            }
        }
        for (let i = this.sparks.length - 1; i >= 0; i--) {
            const s = this.sparks[i];
            s.life += dt;
            if (s.life >= s.max) {
                this.sparks.splice(i, 1);
                continue;
            }
            s.vy += 48 * dt; // buoyancy bleeds off as it rises
            s.vx *= 0.96; // lateral drift settles
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            const t = s.life / s.max;
            const fade = 1 - t;
            // Young = near-white-hot yellow, aging through orange to a dull red as it cools.
            ctx.fillStyle = `hsla(${(hue + 20 - t * 22).toFixed(0)}, 100%, ${(78 - t * 42).toFixed(0)}%, ${(fade * 0.9).toFixed(3)})`;
            ctx.beginPath();
            // Taller than wide, tapering as it rises — a little flame tongue.
            ctx.ellipse(s.x, s.y, s.size * (0.45 + fade * 0.4), s.size * (1 + fade), 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}
