<template>
  <!-- a date far from the folder's medias, about to be saved: kept, or
  fixed in its field (see farDate in utils/timelineMedias.js) -->
  <div class="_farDate" role="alert">
    <p>{{ message }}</p>
    <button
      type="button"
      class="u-button u-button_small"
      @click="$emit('fix')"
    >
      {{ $t("far_date_fix") }}
    </button>
    <button
      type="button"
      class="u-button u-button_small u-button_bleuvert"
      @click="$emit('keep')"
    >
      {{ $t("far_date_keep", { year: far.year }) }}
    </button>
  </div>
</template>

<script>
export default {
  props: {
    // from farDate: { year, years, before, from_today }
    far: { type: Object, required: true },
  },
  computed: {
    message() {
      const { year, years, before, from_today } = this.far;
      const key = `far_date_${before ? "before" : "after"}${
        from_today ? "_today" : ""
      }`;
      return this.$t(key, { year, years });
    },
  },
};
</script>

<style lang="scss" scoped>
._farDate {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(var(--spacing) / 4);
  margin-top: calc(var(--spacing) / 4);
  padding: calc(var(--spacing) / 2);
  background: var(--c-jaune, #fff3a0);
  color: var(--c-noir, black);

  p {
    flex: 1 0 100%;
    margin: 0;
  }
}
</style>
