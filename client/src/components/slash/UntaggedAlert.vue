<template>
  <!-- For contributors: the folder's documents without any keyword. An
  alert, top right, opens their list; each one opens in the media window
  (where keywords are added), and the list comes back once it closes. -->
  <div class="_untagged" :class="{ 'is--mobileView': $root.is_mobile_view }">
    <button
      type="button"
      class="_untagged--alert"
      :title="$t('untagged_alert_instructions')"
      @click="show_list = true"
    >
      <b-icon icon="exclamation-triangle" />
      <span>{{ $tc("untagged_documents", files.length, { count: files.length }) }}</span>
      <span class="_untagged--see">{{ $t("see_list") }}</span>
    </button>

    <BaseModal2
      v-if="show_list"
      :title="$tc('untagged_documents', files.length, { count: files.length })"
      @close="show_list = false"
    >
      <p class="u-instructions _untagged--lead">
        {{ $t("untagged_alert_instructions") }}
      </p>
      <ul class="_untagged--list">
        <li v-for="file in files" :key="file.$path">
          <button
            type="button"
            class="_untagged--row"
            @click="open(file)"
          >
            <span
              class="_untagged--thumb"
              :style="{ '--author-color': $getFirstAuthorColor(file.$authors) }"
            >
              <img
                v-if="thumbOf(file)"
                :src="thumbOf(file)"
                alt=""
                loading="lazy"
              />
              <b-icon v-else :icon="iconOf(file)" />
            </span>
            <span class="_untagged--infos">
              <span class="_untagged--name">{{ nameOf(file) }}</span>
              <span class="_untagged--meta">
                {{ typeOf(file) }} · {{ dateLabel(file) }}
              </span>
            </span>
            <b-icon icon="chevron-right" class="_untagged--chevron" />
          </button>
        </li>
      </ul>
    </BaseModal2>
  </div>
</template>

<script>
import { dateOf, formatDateTime } from "@/utils/timelineMedias.js";

const ICONS = {
  image: "image",
  video: "camera-video",
  audio: "soundwave",
  text: "text-paragraph",
  pdf: "file-earmark-pdf",
  url: "link-45deg",
};

export default {
  props: {
    // the documents without keywords, in the order to go through them
    files: { type: Array, required: true },
  },
  data() {
    return {
      show_list: false,
    };
  },
  methods: {
    // emits the paths of the list as it is now: the media window goes
    // through them with its arrows, even once tagged
    open(file) {
      this.show_list = false;
      this.$emit(
        "open",
        file.$path,
        this.files.map((f) => f.$path)
      );
    },
    // after the media window closes, if some are still untagged
    reopen() {
      if (this.files.length) this.show_list = true;
    },
    thumbOf(file) {
      if (!file.$thumbs) return "";
      return this.getFirstThumbURLForMedia({ file, resolution: 320 }) || "";
    },
    iconOf(file) {
      return ICONS[file.$type] || "file-earmark";
    },
    typeOf(file) {
      return file.$type && this.$te(file.$type)
        ? this.$t(file.$type)
        : this.$t("other");
    },
    // its caption, without its formatting, else its file name
    nameOf(file) {
      const caption = String(file.caption || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return caption || file.$media_filename || this.typeOf(file);
    },
    dateLabel(file) {
      return formatDateTime(dateOf(file), this.$i18n?.locale);
    },
  },
};
</script>

<style lang="scss" scoped>
._untagged {
  position: absolute;
  top: var(--fixed-ui-margins);
  right: var(--fixed-ui-margins);
  z-index: 950;

  &.is--mobileView {
    // under the view switcher, top right on phones
    top: calc(var(--fixed-ui-margins) + 3.5rem);
  }
}

._untagged--alert {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--spacing) / 2);
  padding: calc(var(--spacing) / 2) calc(var(--spacing) * 0.75);
  border: none;
  border-radius: 0;
  background: var(--c-jaune, #ffe66d);
  color: var(--c-noir, black);
  box-shadow: 0 4px 18px color-mix(in srgb, black 18%, transparent);
  font-size: var(--sl-font-size-small, 0.875rem);
  font-weight: 600;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: color-mix(in srgb, var(--c-jaune, #ffe66d) 80%, white);
  }
}

._untagged--see {
  font-weight: normal;
  text-decoration: underline;
}

._untagged--lead {
  margin-top: 0;
}

._untagged--list {
  display: flex;
  flex-flow: column nowrap;
  gap: calc(var(--spacing) / 4);
  margin: 0;
  padding: 0;
  list-style: none;
}

._untagged--row {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) / 2);
  width: 100%;
  padding: calc(var(--spacing) / 4);
  border: none;
  background: var(--c-gris_clair, #f2f2f2);
  color: inherit;
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: color-mix(in srgb, var(--c-slash-blue, #4980c8) 15%, white);
  }
}

._untagged--thumb {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  overflow: hidden;
  background: var(--author-color, white);
  font-size: 1.25rem;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

._untagged--infos {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-flow: column nowrap;
  line-height: 1.3;
}

._untagged--name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

._untagged--meta {
  font-size: var(--sl-font-size-small, 0.875rem);
  opacity: 0.7;
}

._untagged--chevron {
  flex: 0 0 auto;
  opacity: 0.5;
}
</style>
