<template>
  <div
    class="_dropMenu--panelWrapper"
    :class="{ 'is--stacked': stacked }"
  >
    <div
      v-for="(row, index) in typeRows"
      :key="row.id"
      class="_dropMenu--item"
      :style="{
        '--transition-delay': `${(typeRows.length - 1 - index) * 20}ms`,
      }"
    >
      <template v-if="row.accept">
        <label
          :for="inputId(row)"
          class="u-button u-button_icon _dropMenu--btn"
          :title="row.title || row.label"
        >
          <b-icon :icon="row.icon" class="_dropMenu--icon" />
          <span v-if="show_labels" class="_dropMenu--label">{{
            row.label
          }}</span>
        </label>
        <input
          :id="inputId(row)"
          type="file"
          class="_dropMenu--fileInput"
          :accept="row.accept"
          multiple
          @change="onFileSelect($event, row)"
        />
        <p v-if="stacked && row.hint" class="_dropMenu--hint">
          {{ row.hint }}
        </p>
      </template>
      <button
        v-else
        type="button"
        class="u-button u-button_icon _dropMenu--btn"
        :title="row.title || row.label"
        @click.prevent="handleLabelClick(row)"
      >
        <b-icon :icon="row.icon" class="_dropMenu--icon" />
        <span v-if="show_labels" class="_dropMenu--label">{{ row.label }}</span>
      </button>
    </div>

    <AudioRecorder
      v-if="show_audio_recorder"
      @file="onAudioRecorded"
      @close="show_audio_recorder = false"
    />

    <UploadFilesModal
      v-if="files_to_import.length > 0"
      :files="files_to_import"
      :path="folder_path"
      :additional_meta="additional_meta"
      @close="onImportClosed"
    />
  </div>
</template>
<script>
import { TEXT_CANVAS_DEFAULT_WIDTH } from "@/utils/textCanvasUtils.js";
import AudioRecorder from "@/components/slash/AudioRecorder.vue";
import UploadFilesModal from "@/components/slash/UploadFilesModal.vue";
import { AUDIO_ACCEPT, IS_IOS } from "@/utils/audioUtils.js";
import { createTextMedia } from "@/utils/createTextMedia.js";
import { creditsMeta } from "@/utils/contributor.js";

export default {
  name: "DropMenuPanel",
  components: { AudioRecorder, UploadFilesModal },
  props: {
    folder_path: {
      type: String,
      default: "",
    },
    additional_meta: {
      type: Object,
      default: () => ({}),
    },
    show_labels: {
      type: Boolean,
      default: true,
    },
    stacked: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      panel_uid: `dropmenu-${Math.random().toString(36).slice(2, 10)}`,
      typeRows: [
        // { id: "text", label: this.$t("text"), icon: "file-earmark-text" },
        // { id: "embed", label: this.$t("embed"), icon: "puzzle" },
        {
          id: "record",
          label: this.$t("record_audio"),
          icon: "record-circle-fill",
        },
        {
          id: "audio",
          label: this.$t("import_audio"),
          icon: "file-earmark-music",
          accept: AUDIO_ACCEPT,
          hint: IS_IOS ? this.$t("ios_voice_memos_hint") : null,
        },
        {
          id: "file",
          label: this.$t("file"),
          icon: "file-earmark",
          accept: "*/*",
        },
        {
          id: "text",
          label: this.$t("text"),
          icon: "text-paragraph",
          title: "For longer text content",
        },
        // {
        //   id: "video",
        //   label: this.$t("video"),
        //   icon: "play-fill",
        //   accept: "video/*",
        // },
        // {
        //   id: "image",
        //   label: this.$t("image"),
        //   icon: "image",
        //   accept: "image/*",
        // },
      ],
      files_to_import: [],
      show_audio_recorder: false,
    };
  },
  methods: {
    inputId(row) {
      return `_dropMenu--file-${this.panel_uid}-${row.id}`;
    },
    onFileSelect($event, row) {
      const files = Array.from($event.target.files || []);
      $event.target.value = "";
      if (files.length) {
        this.files_to_import = files;
      }
    },
    onAudioRecorded(file) {
      this.show_audio_recorder = false;
      this.files_to_import = [file];
    },
    async handleLabelClick(row) {
      if (row.id === "record") {
        this.show_audio_recorder = true;
        return;
      }
      if (row.id === "text") {
        const additional_meta = {
          x: this.additional_meta?.x,
          y: this.additional_meta?.y,
          width: this.additional_meta?.width ?? TEXT_CANVAS_DEFAULT_WIDTH,
          date_timeline: new Date().toISOString(),
          ...creditsMeta(),
        };
        if (this.connected_as?.$path) {
          additional_meta.$authors = [this.connected_as.$path];
        }

        await createTextMedia(this, {
          folder_path: this.folder_path,
          additional_meta,
        });

        this.$emit("close");
      }
    },
    // paths of the medias imported
    onImportClosed(paths) {
      this.files_to_import = [];
      this.$emit("importedMedias", paths || []);
      this.$emit("close");
    },
  },
};
</script>
<style lang="scss" scoped>
._dropMenu--panelWrapper {
  display: flex;
  flex-flow: row nowrap;
  align-items: flex-end;
  gap: calc(var(--spacing) / 4);
  user-select: none;

  &.is--stacked {
    flex-flow: column nowrap;
    align-items: stretch;
    gap: calc(var(--spacing) / 1.25);

    ._dropMenu--item {
      width: 100%;
    }

    ._dropMenu--btn {
      width: 100%;
      justify-content: flex-start;
      gap: calc(var(--spacing));
      padding: calc(var(--spacing) * 1.1) calc(var(--spacing) * 1.25);
    }
  }
}

._dropMenu--panel {
}

._dropMenu--row {
  opacity: 0;
  transition-property: opacity;
  transition-duration: 0.3s;
  transition-timing-function: ease;
  transition-delay: var(--transition-delay);
  opacity: 1;
}

._dropMenu--btn {
  position: relative;
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) / 2);

  cursor: pointer;
}

._dropMenu--icon {
  display: block;
}

._dropMenu--hint {
  margin: calc(var(--spacing) / 2) 0 0;
  font-size: var(--sl-font-size-small);
  line-height: 1.35;
  opacity: 0.8;
}

._dropMenu--fileInput {
  position: absolute;
  width: 0;
  height: 0;
  opacity: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  pointer-events: none;
}
</style>
