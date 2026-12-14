<template>
  <!-- A media's window: the media large on the left, on a dark stage, with
  arrows to the previous and next media (← → on the keyboard too); on the
  right, one panel: who and when, then its information, its discussion
  or its sharing. -->
  <div
    class="_itemModal"
    :class="{ 'is--mobileView': $root.is_mobile_view }"
    role="dialog"
    aria-modal="true"
    :aria-label="title"
  >
    <div class="_itemModal--overlay" @click="closeModal" />

    <div class="_itemModal--layout">
      <div class="_stage" @click.self="closeModal">
        <button
          v-if="previous_file"
          type="button"
          class="_stage--nav is--previous"
          :title="`${$t('previous')} (←)`"
          :aria-label="$t('previous')"
          @click="goTo(previous_file)"
        >
          <b-icon icon="chevron-left" />
        </button>

        <div
          v-if="is_marker"
          :key="file.$path"
          class="_stage--media is--marker"
        >
          <b-icon icon="flag-fill" />
          <span>{{ file.caption || $t("marker") }}</span>
        </div>
        <div
          v-else
          :key="file.$path"
          class="_stage--media"
          :class="`is--${file.$type}`"
        >
          <MediaContent
            :file="file"
            :resolution="1600"
            :context="'full'"
            :show_fs_button="true"
            :zoom_on_click="false"
            :can_edit="true"
          />
        </div>

        <button
          v-if="next_file"
          type="button"
          class="_stage--nav is--next"
          :title="`${$t('next')} (→)`"
          :aria-label="$t('next')"
          @click="goTo(next_file)"
        >
          <b-icon icon="chevron-right" />
        </button>
      </div>

      <aside class="_panel">
        <header class="_panel--header">
          <span
            class="_panel--authorDot"
            :style="{ '--author-color': author_color }"
            aria-hidden="true"
          />
          <div class="_panel--title">
            <strong>{{ title }}</strong>
            <span v-if="date_label" class="_panel--date">{{ date_label }}</span>
          </div>
          <span v-if="position_label" class="_panel--position">
            {{ position_label }}
          </span>
          <button
            type="button"
            class="u-button u-button_icon _panel--close"
            :title="$t('close')"
            :aria-label="$t('close')"
            @click="closeModal"
          >
            <b-icon icon="x-lg" />
          </button>
        </header>

        <nav class="_panel--tabs" role="tablist">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            role="tab"
            class="_panel--tab"
            :class="{ 'is--active': current_view === tab.key }"
            :aria-selected="current_view === tab.key ? 'true' : 'false'"
            @click="setView(tab.key)"
          >
            <b-icon :icon="tab.icon" />
            {{ $t(tab.label) }}
          </button>
        </nav>

        <div class="_panel--content">
          <ItemMeta
            v-if="current_view === 'informations'"
            :file="file"
            @removed="$emit('close')"
          />
          <ItemChat
            v-else-if="current_view === 'chats'"
            :key="file.$path"
            class="_panel--chat"
            :file="file"
            @close="setView('informations')"
          />
          <div v-else-if="current_view === 'qrcode'" class="_panel--share">
            <QRCodeWithLink :url="media_preview_url" />
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>
<script>
import ItemChat from "./ItemChat.vue";
import ItemMeta from "./ItemMeta.vue";
import QRCodeWithLink from "@/adc-core/ui/QRCodeWithLink.vue";
import { dateOf, formatDateTime } from "@/utils/timelineMedias.js";

export default {
  props: {
    file: {
      type: Object,
      required: true,
    },
    // the medias to go through with the arrows, in order
    files: {
      type: Array,
      default: () => [],
    },
  },
  components: {
    ItemChat,
    ItemMeta,
    QRCodeWithLink,
  },
  data() {
    return {
      current_view: "informations",
    };
  },
  mounted() {
    // Clear any existing text selection to prevent modal content from being selected
    if (window.getSelection) {
      window.getSelection().removeAllRanges();
    }
    window.addEventListener("keyup", this.handleKeyPress);
  },
  beforeDestroy() {
    window.removeEventListener("keyup", this.handleKeyPress);
  },
  computed: {
    is_marker() {
      return this.file.$type === "marker";
    },
    tabs() {
      const tabs = [
        { key: "informations", label: "informations", icon: "info-circle" },
        { key: "chats", label: "chats", icon: "chat-left-text" },
      ];
      if (!this.is_marker)
        tabs.push({ key: "qrcode", label: "share", icon: "box-arrow-up" });
      return tabs;
    },
    title() {
      if (this.is_marker) return this.$t("marker");
      const type = this.file.$type;
      if (type && this.$te(type)) return this.$t(type);
      return this.file.$media_filename || this.$t("other");
    },
    date_label() {
      return formatDateTime(dateOf(this.file), this.$i18n?.locale);
    },
    author_color() {
      return this.$getFirstAuthorColor(this.file.$authors);
    },
    index() {
      return this.files.findIndex((f) => f.$path === this.file.$path);
    },
    previous_file() {
      return this.index > 0 ? this.files[this.index - 1] : null;
    },
    next_file() {
      return this.index >= 0 && this.index < this.files.length - 1
        ? this.files[this.index + 1]
        : null;
    },
    position_label() {
      if (this.index < 0 || this.files.length < 2) return "";
      return `${this.index + 1} / ${this.files.length}`;
    },
    media_preview_url() {
      if (!this.file?.$path || !this.file?.$media_filename) return "";
      return this.makeMediaFileURL({
        $path: this.file.$path,
        $media_filename: this.file.$media_filename,
      });
    },
  },
  watch: {
    // a marker has nothing to share
    "file.$path"() {
      if (this.is_marker && this.current_view === "qrcode")
        this.current_view = "informations";
    },
  },
  methods: {
    isTyping(event) {
      const el = event.target;
      return (
        !!el &&
        (el.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))
      );
    },
    handleKeyPress($event) {
      // a field being edited, or another window above, comes first
      if (this.isTyping($event) || this.$root.opened_modals > 0) return;
      if ($event.key === "Escape") {
        this.closeModal();
        $event.stopImmediatePropagation();
      } else if ($event.key === "ArrowLeft" && this.previous_file) {
        this.goTo(this.previous_file);
      } else if ($event.key === "ArrowRight" && this.next_file) {
        this.goTo(this.next_file);
      }
    },
    goTo(file) {
      this.$emit("navigate", file.$path);
    },
    setView(view_name) {
      this.current_view = view_name;
    },
    closeModal() {
      this.$emit("close");
    },
  },
};
</script>
<style lang="scss" scoped>
._itemModal {
  --panel-width: 380px;

  position: fixed;
  inset: 0;
  z-index: 1001;
  padding: 2vmin;
  overflow: hidden;
  transition: opacity 0.3s ease;
}

._itemModal--overlay {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: color-mix(
    in srgb,
    var(--c-slash-blue, var(--c-bleuvert)) 30%,
    rgb(12 14 20 / 94%)
  );
  cursor: pointer;
}

._itemModal--layout {
  display: flex;
  flex-flow: row nowrap;
  gap: 2vmin;
  height: 100%;
}

/* STAGE: the media */

._stage {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 3.5rem;
}

._stage--media {
  position: relative;
  width: 100%;
  height: 100%;

  ::v-deep ._mediaContent {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;

    ._mediaContent--image {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      max-width: none;
    }
  }

  // a text reads on a page
  &.is--text {
    max-width: 52rem;
    background: white;
    box-shadow: 0 2px 24px rgb(0 0 0 / 30%);

    ::v-deep ._mediaContent {
      padding: calc(var(--spacing) * 2);
      overflow: auto;
      align-items: flex-start;
    }
  }

  // a link, a PDF, a 3D model: on a light card
  &.is--url,
  &.is--pdf,
  &.is--stl,
  &.is--obj {
    background: white;
  }

  // a sound: its player, in the middle
  &.is--audio {
    height: auto;
    max-width: 52rem;

    ::v-deep ._mediaContent {
      position: relative;
    }
  }

  &.is--marker {
    display: flex;
    flex-flow: column nowrap;
    align-items: center;
    justify-content: center;
    gap: var(--spacing);
    color: var(--c-slash-mint, #e5ffdb);
    font-size: 1.75rem;
    text-align: center;

    .b-icon {
      font-size: 3.5rem;
      color: var(--c-slash-burgundy, var(--c-rouge));
    }
  }
}

._stage--nav {
  position: absolute;
  top: 50%;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgb(255 255 255 / 12%);
  color: white;
  font-size: 1.5rem;
  transform: translateY(-50%);
  cursor: pointer;
  transition: background-color 0.15s;

  &:hover,
  &:focus-visible {
    background: rgb(255 255 255 / 28%);
  }

  &.is--previous {
    left: 0;
  }
  &.is--next {
    right: 0;
  }
}

/* PANEL: who, when, information */

._panel {
  flex: 0 0 var(--panel-width);
  display: flex;
  flex-flow: column nowrap;
  min-height: 0;
  background: white;
  box-shadow: 0 2px 24px rgb(0 0 0 / 25%);
}

._panel--header {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) / 2);
  padding: calc(var(--spacing) / 2) calc(var(--spacing) / 2)
    calc(var(--spacing) / 2) var(--spacing);
  border-bottom: 1px solid var(--c-gris_clair, #eee);
}

._panel--authorDot {
  flex: 0 0 auto;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 50%;
  background: var(--author-color, var(--c-gris, #ccc));
}

._panel--title {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-flow: column nowrap;
  line-height: 1.25;

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

._panel--date {
  font-size: var(--sl-font-size-small, 0.875rem);
  opacity: 0.7;
}

._panel--position {
  flex: 0 0 auto;
  font-family: var(--sl-font-mono, monospace);
  font-size: var(--sl-font-size-small, 0.875rem);
  font-variant-numeric: tabular-nums;
  opacity: 0.6;
}

._panel--close {
  flex: 0 0 auto;
}

._panel--tabs {
  display: flex;
  border-bottom: 1px solid var(--c-gris_clair, #eee);
}

._panel--tab {
  flex: 1 1 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4em;
  padding: calc(var(--spacing) / 2);
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: inherit;
  font-size: var(--sl-font-size-small, 0.875rem);
  opacity: 0.6;
  cursor: pointer;

  &:hover {
    opacity: 1;
  }
  &.is--active {
    border-bottom-color: var(--c-slash-blue, var(--c-bleuvert));
    opacity: 1;
  }
}

._panel--content {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-flow: column nowrap;

  > * {
    flex: 1 1 auto;
    min-height: 0;
  }
}

._panel--chat {
  background: var(--c-noir);
}

._panel--share {
  overflow: auto;
  padding: var(--spacing);
}

/* PHONES: the media above, the panel below */

._itemModal.is--mobileView {
  padding: 0;

  ._itemModal--layout {
    flex-direction: column;
    gap: 0;
    overflow-y: auto;
  }

  ._stage {
    flex: 0 0 55vh;
    padding: 0 2.75rem;
  }

  ._stage--nav {
    width: 2.25rem;
    height: 2.25rem;
    font-size: 1.1rem;
  }

  ._panel {
    flex: 1 0 auto;
    min-height: 45vh;
  }
}
</style>
