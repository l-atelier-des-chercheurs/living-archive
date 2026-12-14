<template>
  <!-- Ported from Les Cahiers du Studio v3 (UploadFilesModal.vue): the
  chosen files are sent one by one, each with its progress. Once sent,
  each one's date on the timeline can be changed right away. -->
  <BaseModal2
    :title="`${$t('import_medias')} · ${count_done} / ${items.length}`"
    size="large"
    :confirm_before_closing="is_busy"
    @close="close"
  >
    <!-- the name, given without an account: saved with every file, and
    remembered by this browser (utils/contributor.js) -->
    <div v-if="!connected_as" class="u-spacingBottom _upload--name">
      <DLabel :str="$t('your_name')" :instructions="$t('your_name_instructions')" />
      <input
        v-model="name"
        type="text"
        autocomplete="name"
        @change="applyName"
      />
    </div>

    <ul class="_upload--list">
      <li
        v-for="item in items"
        :key="item.id"
        class="_upload--item"
        :class="`is--${item.status}`"
        :style="{ '--progress': item.progress }"
      >
        <div class="_upload--row">
          <div class="_upload--preview">
            <img
              v-if="previewOf(item)"
              :src="previewOf(item)"
              alt=""
              loading="lazy"
            />
            <span v-else class="_upload--ext">{{ extensionOf(item.file) }}</span>
          </div>

          <div class="_upload--infos">
            <div class="_upload--filename" :title="item.file.name">
              {{ item.file.name }}
            </div>
            <div class="_upload--status">
              {{ formatBytes(item.file.size) }}
              ·
              <template v-if="item.status === 'sending'">
                {{ $t("upload_sending") }}
                {{ Math.round(item.progress * 100) }} %
              </template>
              <template v-else>{{ $t(`upload_${item.status}`) }}</template>
            </div>
          </div>

          <button
            v-if="item.status === 'failed'"
            type="button"
            class="u-button u-button_small"
            @click="retry(item)"
          >
            {{ $t("retry") }}
          </button>
          <button
            v-else
            type="button"
            class="u-button u-button_small _upload--choice"
            :class="{ 'is--active': showsCaption(item) }"
            :aria-expanded="showsCaption(item) ? 'true' : 'false'"
            @click="toggleCaption(item)"
          >
            {{ $t(item.caption.trim() ? "caption" : "add_caption") }}
          </button>
        </div>

        <p v-if="item.error" class="_upload--error">{{ item.error }}</p>

        <!-- unfolded by « Add a caption », open once written -->
        <div v-if="showsCaption(item)" class="_upload--caption">
          <textarea
            :id="`upload_caption_${uid}_${item.id}`"
            v-model="item.caption"
            rows="2"
            :aria-label="$t('caption')"
            @change="applyCaption(item)"
          />
        </div>

        <!-- keywords, suggested for every file: those already used in the
        folder or in this import are one click away. Sent with the file, or
        saved right away once it is sent -->
        <div v-if="item.status !== 'failed'" class="_upload--keywords">
          <div class="_upload--dateLabel">{{ $t("keywords") }}</div>
          <div class="_upload--choices">
            <span
              v-for="keyword in item.keywords"
              :key="keyword"
              class="_upload--keyword"
            >
              {{ keyword }}
              <button
                type="button"
                class="_upload--keywordRemove"
                :aria-label="$t('remove')"
                @click="removeKeyword(item, keyword)"
              >
                <b-icon icon="x" />
              </button>
            </span>
            <input
              v-model="item.keyword_input"
              type="text"
              class="_upload--keywordInput"
              :placeholder="$t('add_keyword')"
              :aria-label="$t('add_keyword')"
              @keydown.enter.prevent="addKeyword(item, item.keyword_input)"
              @keydown.188.prevent="addKeyword(item, item.keyword_input)"
              @blur="addKeyword(item, item.keyword_input)"
            />
          </div>
          <div
            v-if="keywordSuggestions(item).length"
            class="_upload--choices _upload--suggestions"
          >
            <button
              v-for="keyword in keywordSuggestions(item)"
              :key="keyword"
              type="button"
              class="u-button u-button_small _upload--choice"
              @click="addKeyword(item, keyword)"
            >
              + {{ keyword }}
            </button>
          </div>
        </div>

        <div v-if="item.status === 'done'" class="_upload--date">
          <div class="_upload--dateLabel">{{ $t("date_on_timeline") }}</div>
          <div class="_upload--choices">
            <button
              v-for="option in dateOptions(item)"
              :key="option.key"
              type="button"
              class="u-button u-button_small _upload--choice"
              :class="{
                'is--active':
                  !item.show_custom && isCurrentDate(item, option.date),
              }"
              :disabled="item.is_saving"
              @click="pickDate(item, option.date)"
            >
              {{ $t(option.label) }}
              <small>{{ formatDateTime(option.date) }}</small>
            </button>
            <button
              type="button"
              class="u-button u-button_small _upload--choice"
              :class="{ 'is--active': item.show_custom || isCustom(item) }"
              :aria-expanded="item.show_custom ? 'true' : 'false'"
              :disabled="item.is_saving"
              @click="item.show_custom = !item.show_custom"
            >
              {{ $t("custom_date") }}
              <small v-if="isCustom(item)">
                {{ formatDateTime(currentDate(item)) }}
              </small>
            </button>
          </div>
          <input
            v-if="item.show_custom"
            :id="`upload_custom_${uid}_${item.id}`"
            type="datetime-local"
            class="_upload--custom"
            :aria-label="$t('custom_date')"
            :value="toInputValue(currentDate(item))"
            :disabled="item.is_saving"
            @change="onCustomDate(item, $event)"
            @blur="askFar(item)"
            @keydown.enter.prevent="$event.target.blur()"
          />
          <FarDateConfirm
            v-if="item.show_far && item.far"
            :far="item.far"
            @keep="keepFar(item)"
            @fix="fixFar(item)"
          />
          <p v-if="item.date_error" class="_upload--error">
            {{ item.date_error }}
          </p>
        </div>
      </li>
    </ul>

    <template #footer>
      <div />
      <button
        type="button"
        class="u-button u-button_bleuvert"
        :disabled="is_busy || has_far_pending"
        @click="close"
      >
        {{ $t("done") }}
      </button>
    </template>
  </BaseModal2>
</template>

<script>
import FarDateConfirm from "@/components/slash/FarDateConfirm.vue";
import {
  contributor,
  creditsMeta,
  setContributorName,
} from "@/utils/contributor.js";
import {
  farDate,
  formatDateTime,
  isSameDate,
  readDateInput,
  toInputValue,
} from "@/utils/timelineMedias.js";

// previews read from the disk: shrunk to this width, one image at a time.
// Shown as they are, a few photos from a recent phone (48 Mpx, ~190 MB
// each once decoded) can make the browser crash and reload the page.
const PREVIEW_WIDTH = 220;
// beyond this, not even read
const MAX_PREVIEW_SIZE = 40 * 1024 * 1024;

let next_id = 0;
let next_uid = 0;

// a small JPEG of an image file, or null if the browser can't read it
// (HEIC outside Safari…). An <img> rather than createImageBitmap: it
// follows the photo's EXIF orientation everywhere.
async function shrinkImage(file, width) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url;
    await img.decode();
    const scale = Math.min(1, width / img.naturalWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8)
    );
    // frees the canvas' memory right away (Safari keeps it otherwise)
    canvas.width = canvas.height = 0;
    return blob;
  } catch (err) {
    return null;
  } finally {
    img.src = "";
    URL.revokeObjectURL(url);
  }
}

export default {
  props: {
    // the folder, e.g. "folders/my-folder"
    path: { type: String, required: true },
    files: { type: Array, required: true },
    // added to every file's meta (its place on the canvas)
    additional_meta: { type: Object, default: () => ({}) },
  },
  components: { FarDateConfirm },
  data() {
    return {
      uid: next_uid++,
      items: this.files.map((file) => ({
        id: next_id++,
        file,
        // pending, sending, done, failed
        status: "pending",
        progress: 0,
        error: "",
        // the meta sent back by the server
        meta: undefined,
        preview_url: undefined,
        is_saving: false,
        // typed here, sent with the file, or saved once it is sent
        caption: "",
        show_caption: false,
        sent_caption: "",
        // same: sent with the file, or saved once it is sent
        keywords: [],
        keyword_input: "",
        // the date field, behind « Custom date »
        show_custom: false,
        date_error: "",
        // a date typed far from the folder's medias: not saved until kept,
        // asked about when leaving the field
        far_date: "",
        far: null,
        show_far: false,
      })),
      is_running: false,
    };
  },
  computed: {
    name: {
      get() {
        return contributor.name;
      },
      set(value) {
        setContributorName(value);
      },
    },
    is_busy() {
      return this.items.some((item) =>
        ["pending", "sending"].includes(item.status)
      );
    },
    has_far_pending() {
      return this.items.some((item) => !!item.far_date);
    },
    count_done() {
      return this.items.filter((item) => item.status === "done").length;
    },
    folder_files() {
      return this.$api.store[this.path]?.$files || [];
    },
    // keywords used in the folder and in this import, most used first
    known_keywords() {
      const counts = new Map();
      const count = (keywords) => {
        if (!Array.isArray(keywords)) return;
        for (const k of keywords)
          if (typeof k === "string" && k.trim())
            counts.set(k.trim(), (counts.get(k.trim()) || 0) + 1);
      };
      this.folder_files.forEach((f) => count(f.keywords));
      this.items.forEach((item) => count(item.keywords));
      return [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([k]) => k);
    },
  },
  watch: {
    // closing or reloading the tab while files are sent: the browser asks
    is_busy: {
      immediate: true,
      handler(busy) {
        if (busy) window.addEventListener("beforeunload", this.onBeforeUnload);
        else window.removeEventListener("beforeunload", this.onBeforeUnload);
      },
    },
  },
  created() {
    this.abort_controller = new AbortController();
    // leaving the folder while files are sent would stop them: asked first
    this.remove_route_guard = this.$router.beforeEach((to, from, next) => {
      if (to.path === from.path || !this.is_busy) return next();
      if (window.confirm(this.$t("uploads_leave"))) return next();
      next(false);
    });
    this.run();
    this.makePreviews();
  },
  beforeDestroy() {
    window.removeEventListener("beforeunload", this.onBeforeUnload);
    this.remove_route_guard?.();
    this.abort_controller.abort();
    for (const item of this.items)
      if (item.preview_url) URL.revokeObjectURL(item.preview_url);
  },
  methods: {
    toInputValue,
    formatDateTime(date) {
      return formatDateTime(date, this.$i18n?.locale);
    },

    /* UPLOAD, ONE FILE AFTER THE OTHER */

    async run() {
      if (this.is_running) return;
      this.is_running = true;
      let item;
      while ((item = this.items.find((i) => i.status === "pending")))
        await this.send(item);
      this.is_running = false;
    },
    async send(item) {
      item.status = "sending";
      item.progress = 0;
      item.error = "";
      try {
        const additional_meta = {
          ...this.additional_meta,
          // the capture date, read by the server from the file (EXIF,
          // creation_time…), is only known once sent: until then, its
          // modification date, which the server falls back on
          date_timeline: new Date(item.file.lastModified).toISOString(),
          $client_file_last_modified: item.file.lastModified,
          ...creditsMeta(),
        };
        if (this.connected_as?.$path)
          additional_meta.$authors = [this.connected_as.$path];
        if (item.caption.trim()) additional_meta.caption = item.caption.trim();
        if (item.keywords.length) additional_meta.keywords = [...item.keywords];

        const { uploaded_meta } = await this.$api.uploadFile({
          path: this.path,
          filename: item.file.name,
          file: item.file,
          additional_meta,
          onProgress: (e) => {
            if (e.total) item.progress = e.loaded / e.total;
          },
          abort_signal: this.abort_controller.signal,
        });
        item.meta = uploaded_meta;
        item.progress = 1;
        item.status = "done";
        item.sent_caption = uploaded_meta.caption || "";
        // typed while the file was on its way
        await this.applyCaption(item);
        await this.applyKeywords(item);
        // by default, the capture date
        if (
          !isSameDate(uploaded_meta.date_timeline, uploaded_meta.$date_created)
        )
          await this.setDate(item, uploaded_meta.$date_created);
      } catch (err) {
        if (err?.code === "ERR_CANCELED") return;
        item.status = "failed";
        item.progress = 0;
        item.error = this.errorMessage(err);
      }
    },
    showsCaption(item) {
      return item.show_caption || !!item.caption.trim();
    },
    toggleCaption(item) {
      const open = !this.showsCaption(item);
      item.show_caption = open;
      if (open)
        this.$nextTick(() =>
          document.getElementById(`upload_caption_${this.uid}_${item.id}`)?.focus()
        );
    },
    // the caption of a file already sent; the others take it when sent
    async applyCaption(item) {
      const caption = item.caption.trim();
      if (item.status !== "done" || caption === item.sent_caption) return;
      try {
        await this.$api.updateMeta({
          path: item.meta.$path,
          new_meta: { caption },
        });
        item.sent_caption = caption;
      } catch (err) {
        item.error = this.errorMessage(err);
      }
    },
    /* KEYWORDS */

    // the ones not on this file yet that start like what is typed
    keywordSuggestions(item) {
      const typed = item.keyword_input.trim().toLowerCase();
      return this.known_keywords
        .filter(
          (k) =>
            !item.keywords.includes(k) &&
            (!typed || k.toLowerCase().startsWith(typed))
        )
        .slice(0, 8);
    },
    addKeyword(item, value) {
      const keyword = String(value || "")
        .replace(/,/g, " ")
        .trim();
      item.keyword_input = "";
      if (!keyword || item.keywords.includes(keyword)) return;
      item.keywords.push(keyword);
      this.applyKeywords(item);
    },
    removeKeyword(item, keyword) {
      item.keywords = item.keywords.filter((k) => k !== keyword);
      this.applyKeywords(item);
    },
    // the keywords of a file already sent; the others take them when sent
    async applyKeywords(item) {
      if (item.status !== "done") return;
      const keywords = [...item.keywords];
      const saved = item.meta.keywords || [];
      if (
        keywords.length === saved.length &&
        keywords.every((k, i) => k === saved[i])
      )
        return;
      try {
        await this.$api.updateMeta({
          path: item.meta.$path,
          new_meta: { keywords },
        });
        item.meta = { ...item.meta, keywords };
      } catch (err) {
        item.error = this.errorMessage(err);
      }
    },
    // a name given once some files are sent: on them too
    async applyName() {
      const $credits = this.name.trim();
      for (const item of this.items)
        if (item.status === "done" && (item.meta.$credits || "") !== $credits)
          try {
            await this.$api.updateMeta({
              path: item.meta.$path,
              new_meta: { $credits },
            });
            item.meta = { ...item.meta, $credits };
          } catch (err) {
            item.error = this.errorMessage(err);
          }
    },
    retry(item) {
      item.status = "pending";
      this.run();
    },
    errorMessage(err) {
      if (err?.code === "file_size_limit_exceeded")
        return this.$t("file_size_limit_exceeded", {
          maxSize: err.err_infos?.upload_max_file_size_in_mo,
        });
      if (err?.code === "ERR_NETWORK") return this.$t("network_error");
      return this.$t("error_with_code", {
        code: err?.code || err?.message || "",
      });
    },

    /* DATE ON THE TIMELINE */

    // the meta as kept up to date by the folder's room, or as sent back
    liveMeta(item) {
      return (
        this.folder_files.find((f) => f.$path === item.meta.$path) || item.meta
      );
    },
    currentDate(item) {
      return this.liveMeta(item).date_timeline;
    },
    // the dates this file offers: without duplicates
    dateOptions(item) {
      const options = [
        {
          key: "file",
          label: this.fileDateLabel(item),
          date: item.meta.$date_created,
        },
        // the server found a date inside the file (EXIF, video…): the date
        // the file was last modified is another one
        {
          key: "modified",
          label: "date_of_modification",
          date: item.file.lastModified
            ? new Date(item.file.lastModified).toISOString()
            : "",
        },
        {
          key: "import",
          label: "date_of_import",
          date: item.meta.$date_uploaded,
        },
      ];
      return options.filter(
        (option, index) =>
          option.date &&
          !options
            .slice(0, index)
            .some((o) => o.date && isSameDate(o.date, option.date))
      );
    },
    // a photo, a video, a sound: its $date_created is when it was taken
    // (EXIF, creation_time), or its modification date if it holds none
    fileDateLabel(item) {
      return ["image", "video", "audio"].includes(item.meta.$type)
        ? "captured_on"
        : "date_of_file";
    },
    isCurrentDate(item, date) {
      return isSameDate(this.currentDate(item), date);
    },
    isCustom(item) {
      return !this.dateOptions(item).some((o) =>
        this.isCurrentDate(item, o.date)
      );
    },
    // saved at each change, unless far: a year being typed (0002, 0020…)
    // is, and is asked about only if still there when leaving the field
    onCustomDate(item, event) {
      const date = readDateInput(event.target.value);
      item.show_far = false;
      item.far = date ? farDate(date, this.folder_files, item.meta?.$path) : null;
      item.far_date = item.far ? date : "";
      if (date && !item.far) this.setDate(item, date);
    },
    askFar(item) {
      if (item.far_date) item.show_far = true;
    },
    keepFar(item) {
      const date = item.far_date;
      this.clearFar(item);
      this.setDate(item, date);
    },
    fixFar(item) {
      item.show_far = false;
      document.getElementById(`upload_custom_${this.uid}_${item.id}`)?.focus();
    },
    clearFar(item) {
      item.far_date = "";
      item.far = null;
      item.show_far = false;
    },
    pickDate(item, date) {
      this.clearFar(item);
      item.show_custom = false;
      this.setDate(item, date);
    },
    async setDate(item, date) {
      if (!date) return;
      item.is_saving = true;
      item.date_error = "";
      try {
        await this.$api.updateMeta({
          path: item.meta.$path,
          new_meta: { date_timeline: new Date(date).toISOString() },
        });
        // until the room's fileUpdated event
        item.meta = { ...item.meta, date_timeline: date };
      } catch (err) {
        item.date_error = this.errorMessage(err);
      } finally {
        item.is_saving = false;
      }
    },

    /* DISPLAY */

    // one image after the other, until the window closes; the ones already
    // sent show the server's thumb instead
    async makePreviews() {
      const signal = this.abort_controller.signal;
      for (const item of this.items) {
        if (signal.aborted) return;
        if (
          item.meta ||
          !item.file.type.startsWith("image/") ||
          item.file.size > MAX_PREVIEW_SIZE
        )
          continue;
        const blob = await shrinkImage(item.file, PREVIEW_WIDTH);
        if (!blob || signal.aborted) continue;
        item.preview_url = URL.createObjectURL(blob);
      }
    },
    previewOf(item) {
      const live = item.meta && this.liveMeta(item);
      const thumb =
        live?.$thumbs &&
        this.getFirstThumbURLForMedia({ file: live, resolution: 320 });
      return thumb || item.preview_url;
    },
    extensionOf(file) {
      return file.name.includes(".") ? file.name.split(".").pop() : "?";
    },

    /* CLOSE */

    onBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    },
    // with the files sent, for the timeline to scroll to them
    close() {
      this.abort_controller.abort();
      this.$emit(
        "close",
        this.items
          .filter((item) => item.status === "done")
          .map((item) => item.meta.$path)
      );
    },
  },
};
</script>

<style lang="scss" scoped>
._upload--name input {
  width: 100%;
}

._upload--list {
  display: flex;
  flex-flow: column nowrap;
  gap: calc(var(--spacing) / 2);
  margin: 0;
  padding: 0;
  list-style: none;
}

._upload--item {
  position: relative;
  padding: calc(var(--spacing) / 2);
  background-color: var(--c-gris_clair, #f2f2f2);
  overflow: hidden;

  // the progress, as a line under the item
  &::after {
    content: "";
    position: absolute;
    left: 0;
    bottom: 0;
    width: 100%;
    height: 3px;
    background-color: var(--c-slash-blue, var(--c-bleuvert));
    transform: scaleX(var(--progress, 0));
    transform-origin: left;
    transition: transform 0.2s linear;
  }
  &.is--done::after {
    opacity: 0;
    transition: opacity 1s 0.5s;
  }
  &.is--pending {
    opacity: 0.6;
  }
  &.is--failed {
    outline: 1px solid var(--c-rouge);
  }
}

._upload--row {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) / 2);
}

._upload--preview {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.5rem;
  height: 3.5rem;
  background-color: white;
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

._upload--ext {
  font-size: var(--sl-font-size-x-small, 0.75rem);
  text-transform: uppercase;
}

._upload--infos {
  flex: 1 1 auto;
  min-width: 0;
}

._upload--filename {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

._upload--status {
  font-size: var(--sl-font-size-small, 0.875rem);
  opacity: 0.7;
}

._upload--caption {
  margin-top: calc(var(--spacing) / 2);

  textarea {
    width: 100%;
  }
}

._upload--keywords {
  margin-top: calc(var(--spacing) / 2);
}

._upload--suggestions {
  margin-top: calc(var(--spacing) / 4);
}

._upload--keyword {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0.15rem 0.2rem 0.15rem 0.5rem;
  background-color: var(--c-slash-blue, var(--c-bleuvert));
  color: white;
  font-size: var(--sl-font-size-small, 0.875rem);
}

._upload--keywordRemove {
  display: inline-flex;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

._upload--keywordInput {
  flex: 1 1 10rem;
  width: auto;
  min-width: 8rem;
}

._upload--error {
  margin: calc(var(--spacing) / 4) 0 0;
  color: var(--c-rouge);
  font-size: var(--sl-font-size-small, 0.875rem);
}

._upload--date {
  margin-top: calc(var(--spacing) / 2);
  padding-top: calc(var(--spacing) / 2);
  border-top: 1px solid white;
}

._upload--dateLabel {
  margin-bottom: calc(var(--spacing) / 4);
  font-size: var(--sl-font-size-small, 0.875rem);
  opacity: 0.7;
}

._upload--choices {
  display: flex;
  flex-wrap: wrap;
  gap: calc(var(--spacing) / 4);
}

._upload--choice {
  flex-flow: column nowrap;
  align-items: flex-start;
  line-height: 1.25;
  text-align: left;

  small {
    opacity: 0.8;
  }

  &.is--active {
    background-color: var(--c-slash-blue, var(--c-bleuvert));
    color: white;
  }
}

._upload--custom {
  width: auto;
  margin-top: calc(var(--spacing) / 4);
}
</style>
