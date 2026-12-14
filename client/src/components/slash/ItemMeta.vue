<template>
  <div class="_itemMeta">
    <strong class="_itemMeta--filename">
      {{ is_marker ? $t("marker") : file.$media_filename }}
    </strong>

    <hr class="_itemMeta--separator" />

    <div class="u-spacingBottom" v-if="is_marker">
      <TitleField
        :label="$t('marker_label')"
        :field_name="'caption'"
        :content="file.caption"
        :path="file.$path"
        :can_edit="true"
      />
    </div>
    <div class="u-spacingBottom" v-else-if="file.$type !== 'text'">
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

    <div class="u-spacingBottom">
      <TimelineDateField :file="file" />
    </div>

    <div class="u-spacingBottom" v-if="!is_marker">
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

    <div class="u-spacingBottom" v-if="authors_path !== 'noone'">
      <AuthorField
        :label="$t('authors')"
        :field="'$authors'"
        :authors_paths="authors_path"
        :path="file.$path"
        :can_edit="false"
        :instructions="$t('file_author_instructions')"
        :no_options="true"
      />
    </div>

    <div
      class="u-spacingBottom"
      v-if="file.$infos && file.$infos.hasOwnProperty('size')"
    >
      <SizeDisplay :size="file.$infos.size" />
    </div>

    <div
      class="u-spacingBottom"
      v-if="file.$infos && file.$infos.hasOwnProperty('duration')"
    >
      <DurationDisplay
        :title="$t('duration')"
        :duration="file.$infos.duration"
      />
    </div>

    <PositionPicker
      v-if="!is_marker"
      :label="$t('location')"
      :field_name="'$location'"
      :content="file.$location"
      :path="file.$path"
      :can_edit="true"
    />

    <div class="_itemMeta--remove">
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
  height: 100%;
  background: white;
  border-radius: var(--border-radius);
  overflow: auto;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.12);
  padding: calc(var(--spacing) * 1) calc(var(--spacing) * 1.5);
}

._itemMeta--filename {
  // font-size: var(--sl-font-size-large);
  // font-weight: 600;
  text-align: center;

  display: block;
  // padding-bottom: calc(var(--spacing) / 2);
}

._itemMeta--separator {
  // border: none;
  // border-bottom: 2px solid var(--c-gris_clair);
  margin-bottom: calc(var(--spacing));
  max-width: 50px;
  margin-left: auto;
  margin-right: auto;
}

._itemMeta--error {
  margin: calc(var(--spacing) / 4) 0 0;
  color: var(--c-rouge);
}

._itemMeta--remove {
  margin-top: auto;
  padding-top: calc(var(--spacing) * 1);
  display: flex;
  flex-flow: row wrap;
  gap: calc(var(--spacing) / 2);
  align-items: center;
}
</style>
