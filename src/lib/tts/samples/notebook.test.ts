// Guards the Colab notebook (T15b): it cannot be run in CI (needs a GPU), so we at least check that it stays valid and
// keeps its safety rails and its link to the ear-test paragraphs.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { SAMPLE_TEXT } from "./paragraphs";

interface Cell {
  cell_type: "code" | "markdown";
  source: string[];
  outputs?: unknown[];
}
interface Notebook {
  nbformat: number;
  metadata: { accelerator?: string; colab?: { gpuType?: string } };
  cells: Cell[];
}

async function loadNotebook(): Promise<{ nb: Notebook; code: string; markdown: string }> {
  const raw = await readFile(path.join(process.cwd(), "docs", "tts", "voxcpm2-colab.ipynb"), "utf8");
  const nb = JSON.parse(raw) as Notebook;
  const join = (type: Cell["cell_type"]) =>
    nb.cells
      .filter((cell) => cell.cell_type === type)
      .map((cell) => cell.source.join(""))
      .join("\n");
  return { nb, code: join("code"), markdown: join("markdown") };
}

describe("docs/tts/voxcpm2-colab.ipynb", () => {
  test("is a valid notebook for a Colab T4 GPU, with no stored outputs", async () => {
    const { nb } = await loadNotebook();
    expect(nb.nbformat).toBe(4);
    expect(nb.metadata.accelerator).toBe("GPU");
    expect(nb.metadata.colab?.gpuType).toBe("T4");
    for (const cell of nb.cells.filter((c) => c.cell_type === "code")) expect(cell.outputs).toEqual([]);
  });

  test("uses the documented VoxCPM2 API", async () => {
    const { code } = await loadNotebook();
    expect(code).toContain("pip install -q voxcpm");
    expect(code).toContain('VoxCPM.from_pretrained("openbmb/VoxCPM2"');
    expect(code).toContain("model.tts_model.sample_rate");
    expect(code).toContain("reference_wav_path");
  });

  test("never clones a voice unless the user confirms permission, and warns about it", async () => {
    const { code, markdown } = await loadNotebook();
    expect(code).toMatch(/^IZIN_VAR = False\b/m);
    expect(code).toMatch(/if not IZIN_VAR:\s*\n\s*raise/);
    expect(markdown).toMatch(/kendi sesinizi/);
    expect(markdown).toMatch(/izin/);
  });

  test("reads the same Turkish placeholder paragraphs as `npm run tts:samples`", async () => {
    const { code } = await loadNotebook();
    expect(code).toContain(`TR_METIN = """${SAMPLE_TEXT}"""`);
  });

  test("keeps the MP3 under the admin's 4 MB limit", async () => {
    const { code } = await loadNotebook();
    const match = /HEDEF_BAYT = ([\d_]+)/.exec(code);
    expect(match).not.toBeNull();
    expect(Number(match![1].replaceAll("_", ""))).toBeLessThan(4 * 1024 * 1024);
  });
});
