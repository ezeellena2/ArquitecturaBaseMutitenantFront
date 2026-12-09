import { describe, expect, it } from "vitest";
import type { FormPublicationState } from "../api/types";
import { isPublicationInProgress } from "./formPublication";

describe("isPublicationInProgress", () => {
  it.each<FormPublicationState>(["Accepted", "Preparing", "Publishing", "ActivationPending"])("sigue escuchando avisos en estado %s", (state) => {
    expect(isPublicationInProgress(state)).toBe(true);
  });

  it.each<FormPublicationState | null>(["Published", "Failed", null])("detiene el seguimiento en estado %s", (state) => {
    expect(isPublicationInProgress(state)).toBe(false);
  });
});
