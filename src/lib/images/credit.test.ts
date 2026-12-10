import { describe, expect, it } from "vitest";
import { localizeCredit } from "./credit";

describe("localizeCredit", () => {
  it("shows Photo: on an English page and keeps Foto: on a Turkish one", () => {
    const stored = "Foto: Ayşe Yılmaz, CC BY-SA 4.0, Wikimedia Commons";
    expect(localizeCredit(stored, "en")).toBe("Photo: Ayşe Yılmaz, CC BY-SA 4.0, Wikimedia Commons");
    expect(localizeCredit(stored, "tr")).toBe(stored);
  });

  it("handles the Commons form without an author", () => {
    expect(localizeCredit("Foto: Wikimedia Commons, CC0", "en")).toBe("Photo: Wikimedia Commons, CC0");
  });

  it("accepts other spellings of the label, case and spacing", () => {
    expect(localizeCredit("foto : A B", "en")).toBe("Photo: A B");
    expect(localizeCredit("Fotoğraf: A B", "en")).toBe("Photo: A B");
    expect(localizeCredit("Photo: A B", "tr")).toBe("Foto: A B");
  });

  it("changes only the leading label, never a word inside the line", () => {
    expect(localizeCredit("Foto: Foto Stüdyo, Foto: bir not", "en")).toBe("Photo: Foto Stüdyo, Foto: bir not");
  });

  it("leaves a credit without a known label as typed", () => {
    expect(localizeCredit("Ayşe Yılmaz, CC BY 4.0", "en")).toBe("Ayşe Yılmaz, CC BY 4.0");
    expect(localizeCredit("Fotoğrafçı: A B", "en")).toBe("Fotoğrafçı: A B");
  });

  it("does not change the stored string", () => {
    const stored = "Foto: A B";
    localizeCredit(stored, "en");
    expect(stored).toBe("Foto: A B");
  });
});
