"use client";

import { Fragment } from "react";
import { Dialog, Kbd, useModKey } from "./ui";
import { useVault } from "./VaultProvider";

export function ShortcutsDialog() {
  const { ui } = useVault();
  const mod = useModKey();
  const groups: { title: string; rows: [string, string[]][] }[] = [
    {
      title: "Everywhere",
      rows: [
        ["Search the vault", [mod, "K"]],
        ["Search (when not typing)", ["/"]],
        ["Settings", [","]],
        ["Keyboard shortcuts", ["?"]],
        ["Close a dialog or menu", ["Esc"]],
      ],
    },
    {
      title: "On an entry",
      rows: [
        ["Copy", ["C"]],
        ["Add to or remove from favourites", ["F"]],
        ["Switch between preview and source", ["P"]],
        ["Previous or next entry in the category", ["[", "]"]],
      ],
    },
  ];
  return (
    <Dialog open={ui.shortcuts} onClose={() => ui.setShortcuts(false)} title="Keyboard shortcuts" center>
      <div className="v-dialog-body">
        {groups.map((g) => (
          <section key={g.title} style={{ marginBottom: 20 }}>
            <h3 className="v-eyebrow" style={{ margin: "0 0 10px" }}>{g.title}</h3>
            <dl className="v-shortcuts">
              {g.rows.map(([label, keys]) => (
                <Fragment key={label}>
                  <dt>{label}</dt>
                  <dd>{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</dd>
                </Fragment>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
