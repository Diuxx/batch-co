import controls from "../nz/controls.cjs";
import { initCombobox } from "./combobox.js";

export function refreshStepper(input) {
  const root = input.closest(".nz-stepper");
  controls.initializeStepper(root).refresh();
  // A positive serving must not be clamped to the technical minimum (0.000001).
  if (
    +input.min > 0 &&
    input.step === "any" &&
    +input.value <= +input.dataset.step
  )
    root.querySelector("[data-decrement]").disabled = true;
}

export function initFields(container) {
  for (const root of container.querySelectorAll(".nz-stepper")) {
    const input = root.querySelector("input");
    refreshStepper(input);
    input.addEventListener("input", () => refreshStepper(input));
  }
  for (const combo of container.querySelectorAll(".nz-combobox"))
    initCombobox(combo);
}
