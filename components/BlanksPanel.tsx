"use client";

import { useId } from "react";
import { Lock, Sliders } from "@/icons";

export interface BlankField { name: string; label: string; hint: string; /** Show its name as it is in the text. */ code?: boolean; long?: boolean }

export function BlanksPanel({ fields, values, note, onChange, onClear }: { fields: BlankField[]; values: Record<string, string>; note?: string; onChange: (name: string, v: string) => void; onClear: () => void }) {
  const id = useId();
  const filled = fields.filter((f) => values[f.name]?.trim()).length;
  return (
    <section className="v-panel" aria-labelledby={`${id}-h`}>
      <div className="v-panel-head">
        <Sliders size={16} />
        <h2 id={`${id}-h`}>Fill in the blanks</h2>
        <span className="end">
          {filled}/{fields.length}
          {filled > 0 && <button type="button" className="v-btn v-btn-ghost v-btn-sm" style={{ height: 26, padding: "0 8px" }} onClick={onClear}>Clear</button>}
        </span>
      </div>
      <div className="v-panel-body">
        <div className="v-progress" role="progressbar" aria-label="Blanks filled" aria-valuemin={0} aria-valuemax={fields.length} aria-valuenow={filled}>
          <span style={{ width: `${(filled / fields.length) * 100}%` }} />
        </div>
        {note && <p className="v-note-status" style={{ margin: 0 }}>{note}</p>}
        {fields.map((f) => {
          const props = { id: `${id}-${f.name}`, value: values[f.name] ?? "", placeholder: f.hint, autoComplete: "off", spellCheck: false };
          return (
            <div className="v-field" key={f.name}>
              <label htmlFor={props.id}>{f.label} {f.code && <code>{`{{${f.name}}}`}</code>}</label>
              {f.long
                ? <textarea {...props} className="v-textarea v-textarea-short" onChange={(e) => onChange(f.name, e.target.value)} />
                : <input {...props} className="v-input" onChange={(e) => onChange(f.name, e.target.value)} />}
            </div>
          );
        })}
        <p className="v-note-status" style={{ margin: 0 }}><Lock size={12} /> Saved on this device for next time.</p>
      </div>
    </section>
  );
}
