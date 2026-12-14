<template>
  <!-- Where a media sits on the timeline (date_timeline), changed with
  shortcuts or a date and time field. A date far from the folder's medias
  is confirmed before it is saved. -->
  <div class="_timelineDate">
    <DLabel :str="$t('date_on_timeline')" />
    <div class="_timelineDate--value">
      {{ formatDateTime(current_date) || "–" }}
      <EditBtn v-if="can_edit && !edit_mode" @click="edit_mode = true" />
    </div>

    <div v-if="can_edit && edit_mode" class="_timelineDate--edit">
      <div class="_timelineDate--choices">
        <button
          v-for="option in options"
          :key="option.key"
          type="button"
          class="u-button u-button_small _timelineDate--choice"
          :class="{ 'is--active': isSameDate(current_date, option.date) }"
          :disabled="is_saving"
          @click="save(option.date)"
        >
          {{ $t(option.label) }}
          <small v-if="option.key !== 'now'">
            {{ formatDateTime(option.date) }}
          </small>
        </button>
      </div>
      <input
        ref="input"
        type="datetime-local"
        :value="toInputValue(current_date)"
        :disabled="is_saving"
        @change="onInput"
        @blur="askFar"
        @keydown.enter.prevent="$event.target.blur()"
      />
      <FarDateConfirm
        v-if="show_far && far"
        :far="far"
        @keep="keepFar"
        @fix="fixFar"
      />
      <p v-if="error" class="_timelineDate--error">{{ error }}</p>
      <button
        type="button"
        class="u-button u-button_small"
        @click="edit_mode = false"
      >
        {{ $t("close") }}
      </button>
    </div>
  </div>
</template>

<script>
import FarDateConfirm from "@/components/slash/FarDateConfirm.vue";
import {
  dateOf,
  farDate,
  formatDateTime,
  isSameDate,
  readDateInput,
  toInputValue,
} from "@/utils/timelineMedias.js";

export default {
  props: {
    file: { type: Object, required: true },
    can_edit: { type: Boolean, default: true },
  },
  components: { FarDateConfirm },
  data() {
    return {
      edit_mode: false,
      is_saving: false,
      error: "",
      // a date typed far from the folder's medias: not saved until kept
      far_date: "",
      far: null,
      show_far: false,
    };
  },
  computed: {
    current_date() {
      return dateOf(this.file);
    },
    folder_files() {
      const folder_path = this.file.$path.split("/").slice(0, -1).join("/");
      return this.$api.store[folder_path]?.$files || [];
    },
    options() {
      const options = [];
      if (this.file.$date_created)
        options.push({
          key: "created",
          label: ["image", "video", "audio"].includes(this.file.$type)
            ? "captured_on"
            : "date_of_file",
          date: this.file.$date_created,
        });
      if (
        this.file.$date_uploaded &&
        !isSameDate(this.file.$date_uploaded, this.file.$date_created)
      )
        options.push({
          key: "import",
          label: "date_of_import",
          date: this.file.$date_uploaded,
        });
      options.push({ key: "now", label: "now", date: "" });
      return options;
    },
  },
  watch: {
    "file.$path"() {
      this.edit_mode = false;
      this.clearFar();
      this.error = "";
    },
  },
  methods: {
    isSameDate,
    toInputValue,
    formatDateTime(date) {
      return formatDateTime(date, this.$i18n?.locale);
    },
    onInput(event) {
      const date = readDateInput(event.target.value);
      this.show_far = false;
      this.far = date ? farDate(date, this.folder_files, this.file.$path) : null;
      this.far_date = this.far ? date : "";
      if (date && !this.far) this.save(date);
    },
    askFar() {
      if (this.far_date) this.show_far = true;
    },
    keepFar() {
      const date = this.far_date;
      this.clearFar();
      this.save(date);
    },
    fixFar() {
      this.show_far = false;
      this.$refs.input?.focus();
    },
    clearFar() {
      this.far_date = "";
      this.far = null;
      this.show_far = false;
    },
    // "" is now
    async save(date) {
      this.clearFar();
      this.is_saving = true;
      this.error = "";
      try {
        await this.$api.updateMeta({
          path: this.file.$path,
          new_meta: {
            date_timeline: (date ? new Date(date) : new Date()).toISOString(),
          },
        });
      } catch (err) {
        this.error = this.$t("error_with_code", {
          code: err?.code || err?.message || "",
        });
      } finally {
        this.is_saving = false;
      }
    },
  },
};
</script>

<style lang="scss" scoped>
._timelineDate--value {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) / 2);
}

._timelineDate--edit {
  display: flex;
  flex-flow: column nowrap;
  align-items: flex-start;
  gap: calc(var(--spacing) / 4);
  margin-top: calc(var(--spacing) / 4);
}

._timelineDate--choices {
  display: flex;
  flex-wrap: wrap;
  gap: calc(var(--spacing) / 4);
}

._timelineDate--choice {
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

._timelineDate--error {
  margin: 0;
  color: var(--c-rouge);
}
</style>
