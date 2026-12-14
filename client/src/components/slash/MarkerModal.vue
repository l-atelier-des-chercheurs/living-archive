<template>
  <!-- A marker splits a day of the timeline into parts: an optional label,
  and the time it marks (the click on the + button, by default). Closing
  the window cancels it. -->
  <BaseModal2 :title="$t('add_marker')" @close="$emit('close')">
    <form class="_markerModal" @submit.prevent="submit">
      <div class="u-spacingBottom">
        <DLabel :str="$t('marker_label')" />
        <input
          ref="label"
          v-model="label"
          type="text"
          maxlength="120"
          autofocus
        />
      </div>
      <div class="u-spacingBottom">
        <DLabel :str="$t('date_on_timeline')" />
        <input
          type="datetime-local"
          :value="input_value"
          @change="onDateChange"
          @blur="askFar"
        />
        <FarDateConfirm
          v-if="show_far && far"
          :far="far"
          @keep="keepFar"
          @fix="show_far = false"
        />
      </div>
      <p v-if="error" class="_markerModal--error">{{ error }}</p>
    </form>

    <template #footer>
      <button type="button" class="u-button" @click="$emit('close')">
        {{ $t("cancel") }}
      </button>
      <button
        type="button"
        class="u-button u-button_bleuvert"
        :disabled="is_creating || !!far_date"
        @click="submit"
      >
        <b-icon icon="flag-fill" />
        {{ $t("add") }}
      </button>
    </template>
  </BaseModal2>
</template>

<script>
import FarDateConfirm from "@/components/slash/FarDateConfirm.vue";
import {
  farDate,
  readDateInput,
  toInputValue,
} from "@/utils/timelineMedias.js";

export default {
  props: {
    // when the + button was clicked, ISO
    date: { type: String, required: true },
    // the folder's medias: a date far from them is confirmed first
    medias: { type: Array, default: () => [] },
    is_creating: { type: Boolean, default: false },
    error: { type: String, default: "" },
  },
  components: { FarDateConfirm },
  data() {
    return {
      label: "",
      current_date: this.date,
      far_date: "",
      far: null,
      show_far: false,
    };
  },
  computed: {
    input_value() {
      return toInputValue(this.current_date);
    },
  },
  methods: {
    onDateChange(event) {
      const date = readDateInput(event.target.value);
      this.show_far = false;
      this.far = date ? farDate(date, this.medias) : null;
      this.far_date = this.far ? date : "";
      if (date && !this.far) this.current_date = date;
    },
    askFar() {
      if (this.far_date) this.show_far = true;
    },
    keepFar() {
      this.current_date = this.far_date;
      this.far_date = "";
      this.far = null;
      this.show_far = false;
    },
    submit() {
      if (this.is_creating || this.far_date) return;
      this.$emit("submit", {
        label: this.label.trim(),
        date: this.current_date,
      });
    },
  },
};
</script>

<style lang="scss" scoped>
._markerModal input {
  width: 100%;
}
._markerModal--error {
  color: var(--c-rouge);
}
</style>
