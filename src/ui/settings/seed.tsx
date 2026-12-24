/**
 * A view's seed: its swatch, its numbers, and its sliders, opened from the swatch. Its numbers are in
 * the seeds' encoding (one for them all, as an image's colours share one): the view's, else its
 * pipeline's working encoding. Left unset, it is neutral grey there.
 *
 * Text typed or pasted is taken in: as many numbers as the seeds' encoding takes, or any colour a
 * seed's text ("oklch 0.7 0.15 30") or CSS names, the same look in it. A slider for each channel over
 * what is usual for it (lightness up to eight times the white), its track painted with the colours it
 * reaches, the others held, and marked underneath where your display conversion moves them noticeably
 * (dotted) and where the view's input and output conversions do (dashed, below it).
 *
 * What it shows is what it keeps: each seed's light as the seeds' encoding decodes it, drawn from
 * that encoding through your display conversion as the stages' swatches are (display.tsx), in an
 * HDR canvas where the browser has them, so it reaches past sRGB and past SDR white as far as the
 * display does. Where the seeds' encoding isn't valid, or takes more or fewer numbers, a seed is its
 * numbers alone until that is resolved, as the view stops at its seeds.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Numbers } from "../../science/chain/chain.ts";
import {
  channelsFor,
  conversionOf,
  greyIn,
  invalidReasons,
  numbersFrom,
  numbersText,
  reencode,
  sameEncoding,
  seedFromText,
  seedIn,
  seedValueOf,
  shownNumber,
  type Channel,
} from "../../science/colour.ts";
import { decode, STEP_IDS, type Encoding, type HopChoice } from "../../science/encodings/index.ts";
import type { Vec3 } from "../../science/linear.ts";
import { isNoticeable } from "../../science/pipeline.ts";
import { contextOf, HDR_CANVASES, HdrFill, imageFor, putPixel } from "../hdr.tsx";
import { allShownOn, drawerFor, shownOn, useDisplay, type Shown } from "../display.tsx";
import { FIELD, fmt, NOTICE, NOTICE_TEXT, SWATCH } from "../look.ts";
import type { ControlProps } from "./control.ts";
import { NumberBox } from "./number.tsx";

/** Where a view's seeds are given and go: their encoding, and the view's pipeline (its working
 * encoding, its input conversion's operators) and output (the encoding, and its output conversion's
 * operators), which the picker marks where a seed is changed on the way. */
export type Seeding = { encoding: Encoding; name: string; working: Encoding; input: HopChoice; output: Encoding; outputChoice: HopChoice };
/** A view card's (views.tsx); none while what it names isn't in the library. */
export const SeedingContext = createContext<Seeding | null>(null);

/** Samples along a track. */
const STEPS = 160;
/** How long a seed rests before it is entered (ms): slid or typed. */
const SEED_WAIT = 500;
/** A channel's slider over its track: the track shows through, the thumb a frame around the colour. */
const SLIDER =
  "absolute inset-0 m-0 size-full appearance-none bg-transparent focus-visible:outline-none [&::-webkit-slider-runnable-track]:h-full [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:h-[22px] [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-[3px] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-transparent [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_var(--color-bg),inset_0_0_0_1px_var(--color-bg)] focus-visible:[&::-webkit-slider-thumb]:border-[3px]";
/** Under a track: where your display conversion moves it (dotted), where the view's do (dashed, below
 * it); as a key, in the note under the sliders. */
const UNDER = { display: "absolute -bottom-1 h-0.5 dotted-line", view: "absolute -bottom-2 h-0.5 dashed-line" };
const KEY = { display: "relative bottom-[3px] inline-block h-0.5 w-4 dotted-line", view: "relative bottom-[3px] inline-block h-0.5 w-4 dashed-line" };

/** Numbers as kept: as they are shown (shownNumber). */
const asKept = (coords: Numbers): Numbers => coords.map(shownNumber);
/** A channel's number to its decimals: as its slider and its box give it. */
const rounded = (v: number, { decimals }: Channel) => +v.toFixed(decimals);

/** A colour typed or pasted, as numbers in the seeds' encoding: as many as it takes as they are, else
 * any colour a seed's text or CSS names, the same look in it (only between valid encodings); null
 * where it is none. */
const coordsOf = (text: string, e: Encoding): Numbers | null => {
  const numbers = numbersFrom(text);
  if (numbers !== null) return numbers.length === channelsFor(e).length ? seedIn(e, numbers).coords : null;
  const seed = seedFromText(text, e);
  if (seed === null) return null;
  if (sameEncoding(seed.encoding, e)) return seed.coords;
  return invalidReasons(seed.encoding) === null && invalidReasons(e) === null ? reencode(seed, e).coords : null;
};

/** A seed: its swatch, its numbers in the seeds' encoding, and its sliders, opened from the swatch.
 * `value` is what the setting holds (none: unset, grey); `enter` is handed its numbers once they rest. */
export const SeedControl = ({ label, value, enter }: ControlProps<"seed">) => {
  const seeding = useContext(SeedingContext);
  const e = seeding?.encoding;
  const coords = useMemo(() => seedValueOf(value) ?? (e === undefined || invalidReasons(e) !== null ? null : greyIn(e)), [value, e]);
  if (seeding === null || coords === null) return <span className="text-muted">…</span>;
  return <SeedField label={label} seeding={seeding} coords={coords} enter={enter} />;
};

const SeedField = ({ label, seeding, coords, enter }: { label: string; seeding: Seeding; coords: Numbers; enter: (coords: Numbers) => void }) => {
  const e = seeding.encoding;
  const shown = numbersText(coords);
  const [draft, setDraft] = useState(shown);
  const typing = useRef(false);
  const timer = useRef<number | null>(null);
  // The field follows the seed (reset, another view's edit), except while it is being typed in.
  useEffect(() => {
    if (!typing.current) setDraft(shown);
  }, [shown]);
  useEffect(() => () => void (timer.current !== null && clearTimeout(timer.current)), []);
  const drafted = useMemo(() => coordsOf(draft, e), [draft, e]);

  const commit = (next: Numbers | null) => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    if (next !== null && numbersText(next) !== numbersText(coords)) enter(next);
  };
  const later = (next: Numbers | null) => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => commit(next), SEED_WAIT);
  };
  const slide = (next: Numbers) => {
    const kept = asKept(next);
    setDraft(numbersText(kept));
    later(kept);
  };

  const display = useDisplay();
  // An encoding that isn't valid decodes nothing: the seed is its numbers alone until it is resolved,
  // as the view stops at its seeds (pipeline.ts seedsStage).
  const valid = useMemo(() => invalidReasons(e) === null, [e]);
  const light = useMemo(() => (drafted === null || !valid ? null : shownOn(decode(e, drafted), e, display)), [drafted, valid, e, display]);
  const channels = useMemo(() => channelsFor(e).map(({ name }) => name), [e]);
  const notDrawn =
    drafted === null || light !== null
      ? null
      : !valid
        ? "the seeds' encoding isn't valid"
        : (drawerFor(e, display).why ?? "it stands for more light than can be calculated with");
  const [open, setOpen] = useState(false);
  return (
    <span className={`${FIELD} flex flex-col gap-1`}>
      <span className="flex items-center gap-1.5">
        <button
          type="button"
          className={`${SWATCH} size-6.5 cursor-pointer border-0 p-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink disabled:cursor-default ${drafted === null ? "hatched-far!" : light === null ? "hatched" : ""} ${open ? "before:shadow-[inset_0_0_0_2px_var(--color-ink),inset_0_0_0_3px_var(--color-bg)]!" : ""}`}
          style={{ backgroundColor: light?.css }}
          aria-label={`${label}: sliders`}
          aria-expanded={open && valid}
          disabled={!valid}
          aria-description={!valid ? "" : open ? "Close the sliders" : "Open the sliders"}
          onClick={() => setOpen((o) => !o)}
        >
          <HdrFill pq={light?.pq ?? null} />
        </button>
        <input
          className={`min-w-0 flex-1 font-mono text-[12.5px] ${drafted === null ? "border-far" : ""}`}
          aria-label={label}
          aria-invalid={drafted === null}
          placeholder={channels.join(" ")}
          value={draft}
          onFocus={() => (typing.current = true)}
          onChange={(ev) => {
            setDraft(ev.target.value);
            later(coordsOf(ev.target.value, e));
          }}
          onBlur={(ev) => {
            typing.current = false;
            const next = coordsOf(ev.target.value, e);
            commit(next);
            if (next !== null) setDraft(numbersText(next));
          }}
        />
      </span>
      {drafted === null && (
        <small className={`${NOTICE_TEXT} ${NOTICE.invalid}`} aria-description="">
          Not a colour ({channels.length} numbers, {channels.join(", ")}, or any colour CSS names)
          {draft !== shown && ": kept as it was"}
        </small>
      )}
      {notDrawn !== null && <small className="text-muted">Not drawn: {notDrawn}</small>}
      {open && valid && drafted !== null && <SeedSliders label={label} seeding={seeding} coords={drafted} change={slide} />}
    </span>
  );
};

/** Runs of samples marked true, as [from, to) sample indices. */
const runsOf = (marked: boolean[]) => {
  const runs: [number, number][] = [];
  marked.forEach((b, i) => {
    if (!b) return;
    const last = runs[runs.length - 1];
    if (last && last[1] === i) last[1] = i + 1;
    else runs.push([i, i + 1]);
  });
  return runs;
};

/** A channel's track: the colours it reaches (hatched where they can't be drawn), and where your display
 * conversion moves them noticeably (`moved`) and where the view's conversions do (`movedOnward`; null: a
 * seed of no view's). */
const Track = ({ colours, moved, movedOnward }: { colours: (Shown | null)[]; moved: boolean[]; movedOnward: boolean[] | null }) => {
  const hdr = HDR_CANVASES;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = contextOf(canvas, hdr);
    if (hdr) {
      // The PQ signal itself, as a swatch's (hdr.tsx).
      const image = imageFor(colours.length, 1, true);
      colours.forEach((colour, i) => colour !== null && putPixel(image, i, colour.pq, true));
      context.putImageData(image, 0, 0);
    } else {
      // A colour that can't be drawn is none (as the HDR image's), not the one before it.
      context.clearRect(0, 0, canvas.width, canvas.height);
      colours.forEach((colour, i) => {
        if (colour === null) return;
        context.fillStyle = colour.css;
        context.fillRect(i, 0, 1, 1);
      });
    }
  }, [colours, hdr]);
  const n = moved.length;
  const at = ([a, b]: [number, number]) => ({ left: `${(100 * a) / n}%`, width: `${(100 * (b - a)) / n}%` });
  return (
    // Inset by half the thumb, so its ends sit under the thumb's centre at min and max.
    <span className="absolute inset-x-1.25 top-1 h-3" aria-hidden>
      <canvas
        key={hdr ? "hdr" : "sdr"}
        ref={ref}
        width={colours.length}
        height={1}
        className={`absolute inset-0 size-full rounded-xs [image-rendering:pixelated] ${colours.includes(null) ? "hatched" : ""}`}
      />
      {runsOf(moved).map((run) => (
        <span key={`s${run[0]}`} className={UNDER.display} style={at(run)} />
      ))}
      {movedOnward && runsOf(movedOnward).map((run) => <span key={`d${run[0]}`} className={UNDER.view} style={at(run)} />)}
    </span>
  );
};

/** A seed's sliders, on the seeds' encoding: one a channel, its track the colours it reaches. */
const SeedSliders = ({ label, seeding, coords: given, change }: { label: string; seeding: Seeding; coords: Numbers; change: (coords: Numbers) => void }) => {
  const e = seeding.encoding;
  const display = useDisplay();
  const model = String(e.colourModel);
  const channels = useMemo(() => channelsFor(e), [e]);
  // The sliders' numbers: the seed's, except the ones a slider just wrote it from (a hue slid to 360
  // is kept as 0 and stays at 360 here).
  const key = numbersText(given);
  const [slid, setSlid] = useState<{ key: string; coords: Numbers } | null>(null);
  const coords = slid !== null && slid.key === key ? slid.coords : given;

  const set = (i: number, v: number) => {
    if (!Number.isFinite(v)) return;
    const next = coords.map((c, k) => (k === i ? rounded(v, channels[i]) : c));
    const out = seedIn(e, next).coords;
    setSlid({ key: numbersText(asKept(out)), coords: next });
    change(out);
  };

  const light = useMemo(() => decode(e, coords), [e, coords]);
  // Each colour a track reaches, through the conversions it goes through: your display conversion
  // (drawn, and marked where it moves it noticeably), and the view's input and output conversions
  // (marked where they do). The conversions' engine, as every conversion.
  const movesOnward = useMemo(() => {
    try {
      const input = conversionOf("input", e, seeding.working, seeding.input);
      const out = conversionOf("output", seeding.working, seeding.output, seeding.outputChoice);
      return (light: Vec3) => {
        const into = input.runLight(light);
        return [into.record, out.run(into.coords).record].some(
          ({ steps, stored }) => isNoticeable(stored) || STEP_IDS.some((step) => isNoticeable(steps[step].moved)),
        );
      };
    } catch {
      return null;
    }
  }, [e, seeding]);
  const tracks = useMemo(
    () =>
      channels.map((ch, i) => {
        const lights = Array.from({ length: STEPS }, (_, s) => {
          const c = [...coords];
          c[i] = ch.min + ((ch.max - ch.min) * s) / (STEPS - 1);
          return decode(e, c);
        });
        const colours = allShownOn(lights, e, display);
        return {
          colours,
          moved: colours.map((colour) => colour !== null && isNoticeable(colour.moved)),
          movedOnward: movesOnward && lights.map(movesOnward),
        };
      }),
    [channels, coords, e, display, movesOnward],
  );

  return (
    // Not the seed's value as it is, which the field around it shows on hover.
    <span className="flex max-w-120 flex-col gap-1.5" role="group" aria-label={`${label}: sliders`} aria-description="">
      <span className="grid grid-cols-[auto_minmax(120px,1fr)_auto] items-center gap-x-2 gap-y-1">
        {channels.map((ch, i) => (
          <span key={`${model}-${ch.name}`} className="contents">
            <b className="font-mono text-xs">{ch.name}</b>
            {/* Room under the track for both lines. */}
            <span className="relative h-6.5">
              <Track {...tracks[i]} />
              <input
                type="range"
                className={SLIDER}
                aria-label={`${label}: ${ch.name}`}
                min={ch.min}
                max={ch.max}
                step={`1e-${ch.decimals}`}
                value={Math.min(ch.max, Math.max(ch.min, coords[i]))}
                onChange={(ev) => set(i, ev.target.valueAsNumber)}
              />
            </span>
            <NumberBox
              className="w-20"
              aria-label={`${label}: ${ch.name}, number`}
              step={`1e-${ch.decimals}`}
              value={coords[i]}
              write={(v) => String(rounded(v, ch))}
              enter={(v) => set(i, v)}
            />
          </span>
        ))}
      </span>
      <small className="text-muted">
        {`Y ${fmt(light[1], 1)} cd/m² · by ΔE ITP 1 or more: `}
        <span className={KEY.display} /> moved for {display.name}
        {movesOnward && (
          <>
            {" · "}
            <span className={KEY.view} /> moved on the way to {seeding.name}
          </>
        )}
      </small>
    </span>
  );
};
