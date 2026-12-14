import Vue from "vue";

// The name someone gives without an account: saved with each media they
// add, as $credits, and remembered in this browser for their next
// contributions (UploadFilesModal.vue, AddMediasButton.vue).
const STORAGE_KEY = "slash.contributor_name";

function read() {
  try {
    return localStorage.getItem(STORAGE_KEY) || "";
  } catch (err) {
    return "";
  }
}

export const contributor = Vue.observable({ name: read() });

export function setContributorName(name) {
  contributor.name = name;
  try {
    const trimmed = String(name || "").trim();
    if (trimmed) localStorage.setItem(STORAGE_KEY, trimmed);
    else localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    // ignore storage errors
  }
}

// to add to a new media's meta
export function creditsMeta() {
  const name = String(contributor.name || "").trim();
  return name ? { $credits: name } : {};
}
