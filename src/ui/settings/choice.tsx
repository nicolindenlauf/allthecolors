/** The controls of what is chosen from a list: a choice's options, an item of the library, each its id
 * on hover. Nothing is taken off the list: an option that would break a rule, or do nothing, is greyed
 * and marked (why: the setting's notes, once it is chosen; what each does: its ⓘ). Leaving it unset is
 * the setting's button, as for any other control; while nothing stands in, the list shows "—".
 *
 * A choice that takes chromaticities as numbers too (a display's measured white or gamut) ends its
 * list with "measured…": chosen, it holds the numbers of what was chosen (else of what is taken for
 * it), each then typed in a box of its own. */
import { byName, definitionOf } from "../../library/families.ts";
import { measuredText, numbersIn, primariesXy, whiteXy, type Measured, type Status } from "../../science/encodings/index.ts";
import { useFamily } from "../kept.ts";
import { FIELD } from "../look.ts";
import { rawText } from "../raw.ts";
import { useWords } from "../words.ts";
import type { ControlProps } from "./control.ts";
import { NumberBox } from "./number.tsx";

/** What an option, or leaving a setting unset (its button), would be, chosen: marked where it is
 * locked out, breaks a rule, or is unusual. */
export const OPTION_MARKS: Record<Status, string> = { ok: "", inapplicable: "", locked: " 🔒", invalid: " ⚠", unusual: " (unusual)" };
/** Greyed: an option that breaks a rule or does nothing; slanted: an unusual one. */
const LOOKS: Record<Status, string> = {
  ok: "",
  inapplicable: "text-muted",
  locked: "text-muted",
  invalid: "text-muted",
  unusual: "italic",
};
/** What the list shows while nothing stands in (no option's id is empty). */
const NOTHING = "";

const Select = ({ label, value, options: states, enter, list }: Omit<ControlProps, "type"> & { list: { id: string; name: string }[] }) => {
  const chosen = value === undefined || value === null ? NOTHING : String(value);
  return (
    <select className={FIELD} aria-label={label} value={chosen} onChange={(e) => enter(e.target.value)}>
      {chosen === NOTHING && (
        <option value={NOTHING} disabled>
          —
        </option>
      )}
      {chosen !== NOTHING && !list.some(({ id }) => id === chosen) && <option value={chosen}>{chosen} (gone)</option>}
      {list.map(({ id, name }) => {
        const { status } = states.get(id) ?? { status: "ok" };
        return (
          <option key={id} value={id} className={LOOKS[status]} title={rawText(id)}>
            {name}
            {OPTION_MARKS[status]}
          </option>
        );
      })}
    </select>
  );
};

export const ChoiceControl = ({ type, ...rest }: ControlProps<"choice">) => {
  const words = useWords();
  const list = type.options.map(({ id, name }) => ({ id, name: words.of(name) }));
  return type.measured === undefined ? <Select {...rest} list={list} /> : <MeasuredChoice {...rest} kind={type.measured} list={list} />;
};

/** The list's entry for numbers given (no option's id has a space in it). */
const MEASURED = "measured …";
/** What each number of a white, and of three primaries, is. */
const THREE = ["red", "green", "blue"].map((row) => ({ row, xy: `${row} ` }));
const NUMBERS: Record<Measured, { row: string; xy: string }[]> = { white: [{ row: "", xy: "" }], gamut: THREE, primaries: THREE };
/** Real colours' lie from 0 to 1; primaries may be imaginary. */
const RANGE: Record<Measured, { min?: number; max?: number }> = { white: { min: 0, max: 1 }, gamut: { min: 0, max: 1 }, primaries: {} };
const chromaticities = (kind: Measured, value: unknown) => {
  const xy = kind === "white" ? whiteXy(value) : primariesXy(value);
  return xy === null ? null : measuredText(xy);
};
/** Where nothing chosen has chromaticities: D65, BT.709's primaries. */
const FIRST: Record<Measured, string> = { white: "d65", gamut: "bt709", primaries: "bt709" };

const MeasuredChoice = ({
  kind,
  label,
  value,
  taken,
  enter,
  options,
  list,
}: Omit<ControlProps<"choice">, "type"> & { kind: Measured; list: { id: string; name: string }[] }) => {
  const numbers = numbersIn(value);
  const choose = (id: unknown) =>
    enter(id !== MEASURED ? id : (chromaticities(kind, value) ?? chromaticities(kind, taken) ?? chromaticities(kind, FIRST[kind])));
  return (
    <>
      <Select
        label={label}
        value={numbers === null ? value : MEASURED}
        enter={choose}
        options={options}
        list={[...list, { id: MEASURED, name: "measured …" }]}
      />
      {numbers !== null && (
        // Under the list's line, the setting's button and all.
        <span className="order-last grid w-full grid-cols-[auto_repeat(2,auto_minmax(4rem,7rem))] items-center justify-start gap-x-1.5 gap-y-1">
          {NUMBERS[kind].map(({ row, xy }, r) => (
            <span key={row} className="contents">
              <small className="text-muted">{row}</small>
              {["x", "y"].map((axis, i) => (
                <span key={axis} className="contents">
                  <b className="font-mono text-xs">{axis}</b>
                  <NumberBox
                    className="w-full"
                    aria-label={`${label}: ${xy}${axis}`}
                    value={numbers[2 * r + i] ?? null}
                    write={String}
                    enter={(v) => enter(measuredText(numbers.map((n, k) => (k === 2 * r + i ? v : n))))}
                    {...RANGE[kind]}
                    step="any"
                  />
                </span>
              ))}
            </span>
          ))}
        </span>
      )}
    </>
  );
};

export const ItemControl = ({ type, ...rest }: ControlProps<"item">) => {
  const { there } = useFamily(type.family);
  return <Select {...rest} list={definitionOf(type.family).byName ? byName(there) : there} />;
};
