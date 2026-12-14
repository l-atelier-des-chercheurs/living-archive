<template>
  <!-- Ported from Les Cahiers du Studio v3 (AddMedias.vue): a round +
  button in the bottom right corner, that unfolds the kinds of media above
  it. Files dragged over the page bring a veil with a large zone in its
  middle: dropped there, they are imported; dropped anywhere else, nothing
  happens. -->
  <div
    class="_addMedias"
    :class="{ 'is--open': is_open }"
    @keydown.esc="is_open = false"
  >
    <transition name="fade_fast">
      <div
        v-if="is_dragover"
        class="_addMedias--dropOverlay"
        :class="{ 'is--over': is_over_zone }"
      >
        <div class="_addMedias--dropZone" @drop.prevent="onDrop">
          <b-icon icon="plus-lg" />
          <strong>
            {{ $t(is_over_zone ? "drop_release" : "drop_files_here") }}
          </strong>
        </div>
      </div>
    </transition>

    <ul :id="options_id" class="_addMedias--options">
      <li
        v-for="(option, index) in options"
        :key="option.key"
        :style="{ '--delay': (options.length - index) * 0.035 + 's' }"
      >
        <label
          v-if="option.accept !== undefined"
          class="_addMedias--option"
          :title="option.hint || undefined"
          :tabindex="is_open ? 0 : -1"
          @keydown.enter.space.prevent="$refs[`input_${option.key}`][0].click()"
        >
          <span class="_addMedias--label">{{ $t(option.label) }}</span>
          <b-icon :icon="option.icon" />
          <input
            :ref="`input_${option.key}`"
            type="file"
            multiple
            :accept="option.accept"
            tabindex="-1"
            @change="onInputChange"
          />
        </label>
        <button
          v-else
          type="button"
          class="_addMedias--option"
          :disabled="is_creating"
          :tabindex="is_open ? 0 : -1"
          @click="option.action"
        >
          <span class="_addMedias--label">{{ $t(option.label) }}</span>
          <b-icon :icon="option.icon" />
        </button>
      </li>
    </ul>

    <p v-if="error" class="_addMedias--error" role="alert">{{ error }}</p>

    <button
      type="button"
      class="_addMedias--toggle"
      :aria-expanded="is_open ? 'true' : 'false'"
      :aria-controls="options_id"
      :aria-label="$t('add_medias')"
      :title="$t('add_medias')"
      @click="is_open = !is_open"
    >
      <b-icon icon="plus-lg" />
    </button>

    <MarkerModal
      v-if="marker_date"
      :date="marker_date"
      :medias="files"
      :is_creating="is_creating"
      :error="marker_error"
      @close="marker_date = ''"
      @submit="createMarker"
    />

    <EmbedPicker
      v-if="show_embed_modal"
      @close="show_embed_modal = false"
      @embed="createEmbed"
    />

    <AudioRecorder
      v-if="show_audio_recorder"
      @file="onAudioRecorded"
      @close="show_audio_recorder = false"
    />

    <UploadFilesModal
      v-if="files_to_import.length"
      :files="files_to_import"
      :path="folder_path"
      :additional_meta="additional_meta"
      @close="onImportClosed"
    />
  </div>
</template>

<script>
import AudioRecorder from "@/components/slash/AudioRecorder.vue";
import MarkerModal from "@/components/slash/MarkerModal.vue";
import UploadFilesModal from "@/components/slash/UploadFilesModal.vue";
import EmbedPicker from "@/adc-core/modals/EmbedPicker.vue";
import { createTextMedia } from "@/utils/createTextMedia.js";
import { creditsMeta } from "@/utils/contributor.js";
import { AUDIO_ACCEPT, IS_IOS } from "@/utils/audioUtils.js";
import { TEXT_CANVAS_DEFAULT_WIDTH } from "@/utils/textCanvasUtils.js";

let instances = 0;

export default {
  props: {
    // the folder, e.g. "folders/my-folder"
    folder_path: { type: String, required: true },
    // its medias: a marker's date far from them is confirmed first
    files: { type: Array, default: () => [] },
    // on the canvas: where new medias are placed ({ x, y, width })
    additional_meta: { type: Object, default: () => ({}) },
    // markers only show on the timeline: offered there only
    show_marker: { type: Boolean, default: false },
  },
  components: { AudioRecorder, MarkerModal, UploadFilesModal, EmbedPicker },
  data() {
    return {
      options_id: `add_medias_options_${++instances}`,
      is_open: false,
      is_dragover: false,
      // the files are over the drop zone: let go, they are imported
      is_over_zone: false,
      is_creating: false,
      error: "",
      show_embed_modal: false,
      show_audio_recorder: false,
      // a marker asked for, at this date, waiting for its label
      marker_date: "",
      marker_error: "",
      files_to_import: [],
    };
  },
  computed: {
    // top to bottom. With `accept`: a file picker; the media's type is
    // found from the file, whichever picker it came from
    // (the icons of the former menu, top left, for the same actions)
    options() {
      return [
        {
          key: "text",
          label: "text",
          icon: "text-paragraph",
          action: this.createText,
        },
        this.show_marker && {
          key: "marker",
          label: "marker",
          icon: "flag-fill",
          action: this.openMarkerModal,
        },
        {
          key: "embed",
          label: "link",
          icon: "link-45deg",
          action: this.openEmbedModal,
        },
        {
          key: "record",
          label: "record_audio",
          icon: "record-circle-fill",
          action: this.openAudioRecorder,
        },
        {
          key: "audio",
          label: "import_audio",
          icon: "file-earmark-music",
          accept: AUDIO_ACCEPT,
          hint: IS_IOS ? this.$t("ios_voice_memos_hint") : "",
        },
        {
          key: "image",
          label: "photo_video",
          icon: "image",
          accept: "image/*,video/*",
        },
        { key: "file", label: "file", icon: "file-earmark", accept: "" },
      ].filter(Boolean);
    },
  },
  mounted() {
    document.addEventListener("pointerdown", this.onDocumentPointerDown);
    document.addEventListener("dragover", this.onDocumentDragOver);
    document.addEventListener("drop", this.onDocumentDrop);
  },
  beforeDestroy() {
    document.removeEventListener("pointerdown", this.onDocumentPointerDown);
    document.removeEventListener("dragover", this.onDocumentDragOver);
    document.removeEventListener("drop", this.onDocumentDrop);
    clearTimeout(this.dragover_timeout);
    clearTimeout(this.error_timeout);
  },
  methods: {
    // meta of every new media: by its author, placed on the timeline now,
    // with the name given without an account (utils/contributor.js)
    newMediaMeta() {
      const meta = {
        ...this.additional_meta,
        date_timeline: new Date().toISOString(),
        ...creditsMeta(),
      };
      if (this.connected_as?.$path) meta.$authors = [this.connected_as.$path];
      return meta;
    },
    // makeMedia returns the path of the media made
    async create(makeMedia) {
      if (this.is_creating) return false;
      this.is_creating = true;
      this.showError("");
      try {
        const path = await makeMedia();
        this.is_open = false;
        this.$emit("created", path);
        return true;
      } catch (err) {
        this.showError(
          this.$t("error_with_code", {
            code: err?.code || err?.message || "",
          })
        );
        return false;
      } finally {
        this.is_creating = false;
      }
    },

    /* TEXT, MARKER, LINK, SOUND */

    createText() {
      this.is_open = false;
      return this.create(() =>
        createTextMedia(this, {
          folder_path: this.folder_path,
          additional_meta: {
            ...this.newMediaMeta(),
            width: this.additional_meta.width ?? TEXT_CANVAS_DEFAULT_WIDTH,
          },
        })
      );
    },
    // the time of the click: what the marker marks, unless changed in the
    // window
    openMarkerModal() {
      this.marker_error = "";
      this.marker_date = new Date().toISOString();
      this.is_open = false;
    },
    // only a .meta.txt; the label is optional
    async createMarker({ label, date }) {
      this.marker_error = "";
      const created = await this.create(async () => {
        const { meta_filename } = await this.$api.uploadFile({
          path: this.folder_path,
          additional_meta: {
            ...this.newMediaMeta(),
            date_timeline: new Date(date || this.marker_date).toISOString(),
            ...(label && { caption: label }),
            $type: "marker",
            requested_slug: "marker",
          },
        });
        return `${this.folder_path}/${meta_filename}`;
      });
      if (created) this.marker_date = "";
      else {
        this.marker_error = this.error;
        this.showError("");
      }
    },
    openEmbedModal() {
      this.show_embed_modal = true;
      this.is_open = false;
    },
    // a .txt holding the URL, whose thumb the server makes from the page's
    // og:image
    async createEmbed(url) {
      const created = await this.create(async () => {
        const { meta_filename } = await this.$api.uploadText({
          path: this.folder_path,
          filename: "link.txt",
          content: url,
          additional_meta: { ...this.newMediaMeta(), $type: "url" },
        });
        return `${this.folder_path}/${meta_filename}`;
      });
      this.show_embed_modal = false;
      return created;
    },
    openAudioRecorder() {
      this.show_audio_recorder = true;
      this.is_open = false;
    },
    onAudioRecorded(file) {
      this.show_audio_recorder = false;
      this.importFiles([file]);
    },

    /* FILES */

    onInputChange(event) {
      this.importFiles(event.target.files);
      // the same file can be chosen again
      event.target.value = "";
    },
    onDrop(event) {
      this.endDrag();
      this.importFiles(event.dataTransfer?.files);
    },
    endDrag() {
      clearTimeout(this.dragover_timeout);
      this.is_dragover = false;
      this.is_over_zone = false;
    },
    importFiles(file_list) {
      const files = Array.from(file_list || []);
      if (!files.length) return;
      this.is_open = false;
      this.files_to_import = files;
    },
    onImportClosed(paths) {
      this.files_to_import = [];
      if (paths?.length) this.$emit("imported", paths);
    },

    /* DOCUMENT EVENTS */

    // dragover fires continuously while dragging: the veil stays until it
    // stops for a moment (dragged out of the window, Escape)
    onDocumentDragOver(event) {
      if (!event.dataTransfer?.types?.includes("Files")) return;
      // an import window is already open: let it be
      if (this.files_to_import.length) return;
      // files dropped outside the zone would be opened by the browser
      event.preventDefault();
      this.is_over_zone = !!event.target.closest?.("._addMedias--dropZone");
      // the cursor says it too: a + over the zone, "not allowed" elsewhere
      event.dataTransfer.dropEffect = this.is_over_zone ? "copy" : "none";
      this.is_dragover = true;
      clearTimeout(this.dragover_timeout);
      this.dragover_timeout = setTimeout(this.endDrag, 300);
    },
    // outside the zone: nothing happens
    onDocumentDrop(event) {
      if (!event.dataTransfer?.types?.includes("Files")) return;
      event.preventDefault();
      this.endDrag();
    },
    onDocumentPointerDown(event) {
      if (this.is_open && !this.$el.contains(event.target))
        this.is_open = false;
    },

    showError(message) {
      this.error = message;
      clearTimeout(this.error_timeout);
      if (message)
        this.error_timeout = setTimeout(() => (this.error = ""), 6000);
    },
  },
};
</script>

<style lang="scss" scoped>
._addMedias {
  --am-bg: var(--c-slash-mint, #e5ffdb);
  --am-fg: var(--c-slash-burgundy, var(--c-rouge));

  position: absolute;
  right: max(var(--fixed-ui-margins, 1rem), env(safe-area-inset-right, 0px));
  bottom: max(var(--fixed-ui-margins, 1rem), env(safe-area-inset-bottom, 0px));
  z-index: 900;
  display: flex;
  flex-flow: column nowrap;
  align-items: flex-end;
  gap: calc(var(--spacing) / 2);
  // only the buttons catch clicks: the page stays usable around them
  pointer-events: none;
}

._addMedias--options {
  display: flex;
  flex-flow: column nowrap;
  align-items: center;
  gap: calc(var(--spacing) / 2);
  // centered above the 64px toggle
  width: 64px;
  margin: 0;
  padding: 0;
  list-style: none;

  > li {
    opacity: 0;
    transform: translateY(5px) scale(0.8);
    transition: opacity 0.4s cubic-bezier(0.19, 1, 0.22, 1),
      transform 0.4s cubic-bezier(0.19, 1, 0.22, 1);
    transition-delay: var(--delay);

    .is--open & {
      opacity: 1;
      transform: none;
      pointer-events: auto;
    }
  }
}

._addMedias--option,
._addMedias--toggle {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  border-radius: 50%;
  background-color: var(--am-bg);
  color: var(--am-fg);
  box-shadow: 0 4px 18px color-mix(in srgb, black 18%, transparent);
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background-color: white;
  }
  &:active {
    background-color: var(--am-fg);
    color: var(--am-bg);
  }
  &:focus-visible {
    outline: 2px solid var(--am-fg);
    outline-offset: 2px;
  }
}

._addMedias--option {
  width: 48px;
  height: 48px;
  margin: 0;
  font-size: 1.25rem;
  transition: background-color 0.25s ease-out;

  input[type="file"] {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

// on the left of each option, on hover; always shown on touch screens
._addMedias--label {
  position: absolute;
  top: 50%;
  right: calc(100% + 12px);
  padding: 3px 6px;
  background-color: var(--am-fg);
  color: var(--am-bg);
  box-shadow: 2px 4px 13px rgb(0 0 0 / 20%);
  font-size: var(--sl-font-size-small, 0.875rem);
  line-height: 1.25;
  white-space: nowrap;
  transform: translateY(-50%);
  opacity: 0;
  transition: opacity 0.08s;
  pointer-events: none;

  ._addMedias--option:hover &,
  ._addMedias--option:focus-visible & {
    opacity: 1;
  }

  @media (hover: none) {
    opacity: 1;
  }
}

._addMedias--toggle {
  width: 64px;
  height: 64px;
  font-size: 1.5rem;
  pointer-events: auto;

  .b-icon {
    transition: transform 0.8s cubic-bezier(0.19, 1, 0.22, 1);
  }
  .is--open & .b-icon {
    transform: rotate(225deg);
  }
}

/* DROPPING FILES */

// the whole window: dropped here, outside the zone, nothing happens
._addMedias--dropOverlay {
  position: fixed;
  inset: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--spacing);
  background-color: rgb(0 0 0 / 50%);
  backdrop-filter: blur(3px);
  pointer-events: auto;
}

// in the middle, large: dropped here, the files are imported. Dashed and
// breathing while waiting; filled and a little bigger once over it
._addMedias--dropZone {
  display: flex;
  flex-flow: column nowrap;
  align-items: center;
  justify-content: center;
  gap: var(--spacing);
  width: min(36rem, 100%);
  height: min(24rem, 60vh);
  padding: var(--spacing);
  border: 3px dashed var(--am-bg);
  background-color: rgb(255 255 255 / 8%);
  color: var(--am-bg);
  font-size: 1.25rem;
  text-align: center;
  animation: addMedias-breathe 1.6s ease-in-out infinite;
  transition: background-color 0.2s ease-out, color 0.2s ease-out,
    transform 0.3s cubic-bezier(0.19, 1, 0.22, 1);

  .b-icon {
    font-size: 3rem;
    transition: transform 0.3s cubic-bezier(0.19, 1, 0.22, 1);
  }

  .is--over & {
    border-style: solid;
    background-color: var(--am-bg);
    color: var(--am-fg);
    transform: scale(1.03);
    animation: none;

    .b-icon {
      transform: scale(1.25) rotate(90deg);
    }
  }
}

@keyframes addMedias-breathe {
  50% {
    border-color: rgb(255 255 255 / 55%);
  }
}

@media (prefers-reduced-motion: reduce) {
  ._addMedias--dropZone {
    animation: none;
  }
}

._addMedias--error {
  max-width: 16rem;
  margin: 0;
  padding: 3px 6px;
  background-color: var(--c-rouge);
  color: white;
  font-size: var(--sl-font-size-small, 0.875rem);
  pointer-events: auto;
}
</style>
