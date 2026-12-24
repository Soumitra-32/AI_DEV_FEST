import type { DeviceEntry } from "./device-store";

export type TipChoice = "trying" | "done" | "hidden";
export type TipChoices = Partial<Record<string, TipChoice>>;

function isChoice(value: unknown): value is TipChoice {
  return value === "trying" || value === "done" || value === "hidden";
}

export const tipChoicesEntry: DeviceEntry<TipChoices> = {
  key: "shonchoy_tip_choices",
  parse(raw) {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
    const choices: TipChoices = {};
    for (const [id, choice] of Object.entries(raw)) if (isChoice(choice)) choices[id] = choice;
    return choices;
  },
};
