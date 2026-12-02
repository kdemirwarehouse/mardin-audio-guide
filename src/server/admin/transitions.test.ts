import { describe, expect, test } from "vitest";
import { ContentStatus } from "../../generated/prisma/enums";
import { allowedTargets, checkTransition } from "./transitions";

const { DRAFT, IN_REVIEW, PUBLISHED, ARCHIVED } = ContentStatus;
const text = { title: "Başlık", body: "Hikâye" };

describe("allowed transitions", () => {
  test("the full matrix", () => {
    expect(allowedTargets(DRAFT)).toEqual([IN_REVIEW]);
    expect(allowedTargets(IN_REVIEW)).toEqual([DRAFT, PUBLISHED]);
    expect(allowedTargets(PUBLISHED)).toEqual([DRAFT, ARCHIVED]);
    expect(allowedTargets(ARCHIVED)).toEqual([DRAFT]);
  });

  test.each([
    [DRAFT, IN_REVIEW],
    [IN_REVIEW, DRAFT],
    [IN_REVIEW, PUBLISHED],
    [PUBLISHED, DRAFT],
    [PUBLISHED, ARCHIVED],
    [ARCHIVED, DRAFT],
  ] as const)("%s -> %s is allowed (with a source)", (from, to) => {
    expect(checkTransition({ from, to, sourceCount: 1, ...text })).toBeNull();
  });

  test.each([
    [DRAFT, PUBLISHED], // must go through review
    [DRAFT, ARCHIVED],
    [DRAFT, DRAFT],
    [IN_REVIEW, ARCHIVED],
    [IN_REVIEW, IN_REVIEW],
    [PUBLISHED, IN_REVIEW],
    [PUBLISHED, PUBLISHED],
    [ARCHIVED, PUBLISHED],
    [ARCHIVED, IN_REVIEW],
  ] as const)("%s -> %s is rejected", (from, to) => {
    expect(checkTransition({ from, to, sourceCount: 5, ...text })).toMatchObject({
      ok: false,
      code: "INVALID_TRANSITION",
    });
  });
});

describe("publish guard", () => {
  test("a place with no source cannot be published", () => {
    expect(checkTransition({ from: IN_REVIEW, to: PUBLISHED, sourceCount: 0, ...text })).toMatchObject({
      ok: false,
      code: "NO_SOURCES",
    });
  });

  test("blank title or body cannot be published", () => {
    expect(checkTransition({ from: IN_REVIEW, to: PUBLISHED, sourceCount: 1, title: "  ", body: "x" })).toMatchObject({
      code: "INCOMPLETE_TEXT",
    });
    expect(checkTransition({ from: IN_REVIEW, to: PUBLISHED, sourceCount: 1, title: "x", body: "\n " })).toMatchObject({
      code: "INCOMPLETE_TEXT",
    });
  });

  test("moves that do not publish do not need a source", () => {
    expect(checkTransition({ from: DRAFT, to: IN_REVIEW, sourceCount: 0, title: "", body: "" })).toBeNull();
    expect(checkTransition({ from: PUBLISHED, to: DRAFT, sourceCount: 0, ...text })).toBeNull();
  });
});
