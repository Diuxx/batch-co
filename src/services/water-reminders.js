import { reminderSettings } from "../core/water-reminders.js";

export const reminderKey = (key) => "batch:water:preferences:" + key;
const historyKey = (key) => "batch:water:shown:" + key;

export function loadReminders(key) {
  const raw = localStorage.getItem(reminderKey(key));
  if (!raw) return reminderSettings(false, ["10:00", "14:00", "17:00"]);
  const { enabled, times } = JSON.parse(raw);
  return reminderSettings(enabled, times);
}

export function saveReminders(key, enabled, times) {
  localStorage.setItem(
    reminderKey(key),
    JSON.stringify(reminderSettings(enabled, times)),
  );
}

export function clearReminders(key) {
  localStorage.removeItem(reminderKey(key));
  localStorage.removeItem(historyKey(key));
}

// Web Locks serializes the read/modify/write across tabs. Keep only the current day.
export async function claimReminder(key, date, slot, canShow) {
  const name = historyKey(key);
  return navigator.locks.request(name, () => {
    if (!canShow()) return false;
    const previous = JSON.parse(localStorage.getItem(name));
    const slots = previous?.date === date ? previous.slots : [];
    if (slots.includes(slot)) return false;
    localStorage.setItem(
      name,
      JSON.stringify({ date, slots: [...slots, slot] }),
    );
    return true;
  });
}
