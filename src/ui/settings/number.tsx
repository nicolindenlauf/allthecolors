/** A number's control: typed, in its unit, and slid where it has a range or a usual one (a luminance
 * on a logarithmic slider). Its parts flow in the setting's row: the number boxed with its unit,
 * filling its line (the setting's own buttons after it), the slider across a line of its own under it. */
import { useEffect, useState, type InputHTMLAttributes } from "react";
import { FIELD } from "../look.ts";
import type { ControlProps } from "./control.ts";
import { NitsSlider } from "./nits.tsx";

/**
 * A number typed in a box: as typed while that reads as the value (on the way to one: "-", "-0", "",
 * "0."), else the value written (`write`); entered as soon as it reads as a number. Left, it shows
 * the value written. Every number box's.
 */
export const NumberBox = ({
  value,
  write,
  enter,
  ...input
}: { value: number | null; write: (value: number) => string; enter: (value: number) => void } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "onBlur" | "type"
>) => {
  const written = value === null ? "" : write(value);
  const [text, setText] = useState(written);
  useEffect(() => setText((typed) => (typed.trim() !== "" && Number(typed) === value ? typed : written)), [written, value]);
  return (
    <input
      {...input}
      type="number"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const typed = e.target.value.trim() === "" ? NaN : Number(e.target.value);
        if (Number.isFinite(typed)) enter(typed);
      }}
      onBlur={() => setText(written)}
    />
  );
};

const textOf = (value: number) => String(+value.toPrecision(7));

export const NumberControl = ({ type, label, value, enter }: ControlProps<"number">) => {
  const { min, max, step, unit } = type;
  const range = min !== undefined && max !== undefined ? ([min, max] as const) : type.usual;
  const at = typeof value === "number" ? value : (range?.[0] ?? 0);
  return (
    <>
      <label className={`boxed ${FIELD}`}>
        <NumberBox
          aria-label={label}
          // Unset, with nothing standing in.
          placeholder="—"
          value={typeof value === "number" ? value : null}
          write={textOf}
          enter={enter}
          min={min}
          max={max}
          step={step ?? "any"}
        />
        {unit !== undefined && <small className="text-muted">{unit}</small>}
      </label>
      {/* Under the number's line, the setting's button and all. */}
      {range !== undefined && (
        <span className="order-last w-full">
          {unit === "cd/m²" ? (
            <NitsSlider label={label} value={at} min={range[0]} max={range[1]} step={step} enter={enter} />
          ) : (
            <input
              type="range"
              className="w-full"
              aria-label={`${label} slider`}
              min={range[0]}
              max={range[1]}
              step={step ?? "any"}
              value={at}
              onChange={(e) => enter(e.target.valueAsNumber)}
            />
          )}
        </span>
      )}
    </>
  );
};
