// Drafts stay in this tab, are never votes, and are removed after submission.
export function readDraft(id) {
  try {
    return JSON.parse(sessionStorage.getItem("pulse-draft:" + id) || "{}");
  } catch {
    return {};
  }
}
export function saveDraft(id, answer) {
  try {
    sessionStorage.setItem("pulse-draft:" + id, JSON.stringify(answer));
  } catch {
    /* Storage may be disabled. */
  }
}
export function clearDraft(id) {
  try {
    sessionStorage.removeItem("pulse-draft:" + id);
  } catch {
    /* Storage may be disabled. */
  }
}
