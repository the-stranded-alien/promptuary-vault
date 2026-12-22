import { describe, expect, it } from "vitest";
import { extractVars, fillVars, fillVarsForPreview, varLabel } from "@/lib/vars";

const text = "Fix {{ERROR_MESSAGE}} in {{ENV}}. Again: {{ERROR_MESSAGE}}. Not {{lower}}.";

describe("variables", () => {
  it("finds each variable once, in order", () => expect(extractVars(text)).toEqual(["ERROR_MESSAGE", "ENV"]));
  it("labels in sentence case", () => expect(varLabel("ERROR_MESSAGE")).toBe("Error message"));
  it("fills known values and keeps blanks visible", () => {
    expect(fillVars(text, { ERROR_MESSAGE: "boom", ENV: " " })).toBe("Fix boom in {{ENV}}. Again: boom. Not {{lower}}.");
  });
  it("marks values bold and blanks as code in the preview, escaping Markdown", () => {
    expect(fillVarsForPreview("A {{X}} B {{Y}}", { X: "a*b" })).toBe("A **a\\*b** B `{{Y}}`");
  });
});
