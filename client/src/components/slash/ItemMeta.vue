<template>
  <div class="_itemMeta">
    <div class="_itemMeta--fields">
      <div class="_itemMeta--field" v-if="is_marker">
        <TitleField
          :label="$t('marker_label')"
          :field_name="'caption'"
          :content="file.caption"
          :path="file.$path"
          :can_edit="true"
        />
      </div>
      <div class="_itemMeta--field" v-else-if="file.$type !== 'text'">
        <TitleField
          :label="$t('caption')"
          :field_name="'caption'"
          :content="file.caption"
          :path="file.$path"
          :input_type="'editor'"
          :custom_formats="['bold', 'italic', 'link', 'emoji']"
          :can_edit="true"
        />
      </div>

      <div class="_itemMeta--field">
        <TimelineDateField :file="file" />
      </div>

      <div class="_itemMeta--field" v-if="!is_marker">
        <DLabel :str="$t('keywords')" />
        <KeywordsPicker
          :value="keywords"
          :used="used_keywords"
          @input="saveKeywords"
        />
        <p v-if="keywords_error" class="_itemMeta--error">
          {{ keywords_error }}
        </p>
      </div>

      <div class="_itemMeta--field" v-if="authors_path !== 'noone'">
        <AuthorField
          :label="$t('authors')"
          :field="'$authors'"
          :authors_paths="authors_path"
          :path="file.$path"
          :can_edit="false"
          :no_options="true"
        />
      </div>

      <!-- what the file is: folded, rarely needed -->
      <details v-if="!is_marker" class="_itemMeta--details">
        <summary>{{ $t("details") }}</summary>
        <dl class="_itemMeta--list">
          <template v-if="file.$media_filename">
            <dt>{{ $t("filename") }}</dt>
            <dd class="u-filename">{{ file.$media_filename }}</dd>
          </template>
          <template v-if="dimensions">
            <dt>{{ $t("dimensions") }}</dt>
            <dd>{{ dimensions }}</dd>
          </template>
          <template v-if="file.$infos && file.$infos.size">
            <dt>{{ $t("size") }}</dt>
            <dd>{{ formatBytes(file.$infos.size) }}</dd>
          </template>
          <template v-if="file.$infos && file.$infos.duration">
            <dt>{{ $t("duration") }}</dt>
            <dd>
              {{ formatDurationToHoursMinutesSeconds(file.$infos.duration) }}
            </dd>
          </template>
          <template v-if="file.$date_created">
            <dt>{{ $t("date_created") }}</dt>
            <dd>{{ formatDateTime(file.$date_created) }}</dd>
          </template>
          <template v-if="file.$date_uploaded">
            <dt>{{ $t("date_uploaded") }}</dt>
            <dd>{{ formatDateTime(file.$date_uploaded) }}</dd>
          </template>
        </dl>
        <PositionPicker
          :label="$t('location')"
          :field_name="'$location'"
          :content="file.$location"
          :path="file.$path"
          :can_edit="true"
        />
      </details>
    </div>

    <div class="_itemMeta--actions">
      <DownloadFile v-if="!is_marker" :file="file" />
      <button
        type="button"
        class="u-button u-button_red u-button_small"
        @click="show_remove_menu = true"
      >
        <b-icon icon="trash" />
        {{ $t("remove") }}
      </button>
    </div>

    <RemoveMenu2
      v-if="show_remove_menu"
      :path="file.$path"
      :modal_title="$t('remove_media')"
      @close="show_remove_menu = false"
      @removedSuccessfully="onRemovedSuccessfully"
    />
  </div>
</template>
<script>
import PositionPicker from "@/adc-core/inputs/PositionPicker.vue";
import RemoveMenu2 from "@/adc-core/fields/RemoveMenu2.vue";
import TimelineDateField from "@/components/slash/TimelineDateField.vue";
import KeywordsPicker from "@/components/slash/KeywordsPicker.vue";
import { rankKeywords } from "@/utils/keywords.js";
import { formatDateTime } from "@/utils/timelineMedias.js";

export default {
  props: {
    file: {
      type: Object,
      required: true,
    },
  },
  components: {
    PositionPicker,
    RemoveMenu2,
    TimelineDateField,
    KeywordsPicker,
  },
  data() {
    return {
      show_remove_menu: false,
      // shown at once, until the server's answer comes back in the file
      pending_keywords: null,
      keywords_error: "",
    };
  },
  computed: {
    // a marker on the timeline: no media, only a label and a date
    is_marker() {
      return this.file.$type === "marker";
    },
    keywords() {
      if (this.pending_keywords) return this.pending_keywords;
      return Array.isArray(this.file.keywords) ? this.file.keywords : [];
    },
    // the keywords of the folder's medias, most used first
    used_keywords() {
      const folder_path = this.file.$path.split("/").slice(0, -1).join("/");
      return rankKeywords(this.$api.store[folder_path]?.$files || []);
    },
    dimensions() {
      const { width, height } = this.file.$infos || {};
      return width && height ? `${width} × ${height}` : "";
    },
    authors_path() {
      return this.file.$authors || "noone";
    },
  },
  watch: {
    "file.$path"() {
      this.pending_keywords = null;
      this.keywords_error = "";
    },
  },
  methods: {
    formatDateTime(date) {
      return formatDateTime(date, this.$i18n?.locale);
    },
    async saveKeywords(keywords) {
      this.pending_keywords = keywords;
      this.keywords_error = "";
      try {
        await this.$api.updateMeta({
          path: this.file.$path,
          new_meta: { keywords },
        });
      } catch (err) {
        this.keywords_error = this.$t("error_with_code", {
          code: err?.code || err?.message || "",
        });
      } finally {
        if (this.pending_keywords === keywords) this.pending_keywords = null;
      }
    },
    onRemovedSuccessfully() {
      this.show_remove_menu = false;
      this.$emit("removed");
    },
  },
};
</script>
<style lang="scss" scoped>
._itemMeta {
  display: flex;
  flex-flow: column nowrap;
  height: 100%;
  min-height: 0;
}

._itemMeta--fields {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: var(--spacing);
}

._itemMeta--field {
  margin-bottom: calc(var(--spacing) * 1.25);
}

._itemMeta--error {
  margin: calc(var(--spacing) / 4) 0 0;
  color: var(--c-rouge);
}

._itemMeta--details {
  padding-top: calc(var(--spacing) / 2);
  border-top: 1px solid var(--c-gris_clair, #eee);

  summary {
    cursor: pointer;
    font-size: var(--sl-font-size-small, 0.875rem);
    opacity: 0.7;

    &:hover {
      opacity: 1;
    }
  }
}

._itemMeta--list {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: calc(var(--spacing) / 4) var(--spacing);
  margin: calc(var(--spacing) / 2) 0 var(--spacing);
  font-size: var(--sl-font-size-small, 0.875rem);

  dt {
    opacity: 0.6;
  }
  dd {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
}

// always in reach, under the fields
._itemMeta--actions {
  flex: 0 0 auto;
  display: flex;
  flex-flow: row wrap;
  align-items: center;
  justify-content: space-between;
  gap: calc(var(--spacing) / 2);
  padding: calc(var(--spacing) / 2) var(--spacing);
  border-top: 1px solid var(--c-gris_clair, #eee);
}
</style>
