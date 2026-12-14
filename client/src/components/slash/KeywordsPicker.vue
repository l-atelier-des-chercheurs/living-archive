<template>
  <!-- A media's keywords: those chosen (× removes one), a free field
  (Enter or comma adds what is typed), then suggestions one click away:
  the fixed list (config/slash_keywords.js), and the keywords most used in
  the folder (5 at most until something is typed). Used by the import
  window and a media's window. -->
  <div class="_keywordsPicker" :class="{ 'is--disabled': disabled }">
    <div class="_keywordsPicker--row">
      <span
        v-for="keyword in value"
        :key="keyword"
        class="_keywordsPicker--chosen"
      >
        {{ keyword }}
        <button
          v-if="!disabled"
          type="button"
          class="_keywordsPicker--remove"
          :aria-label="$t('remove_keyword', { keyword })"
          :title="$t('remove_keyword', { keyword })"
          @click="remove(keyword)"
        >
          <b-icon icon="x" />
        </button>
      </span>
      <input
        v-if="!disabled"
        v-model="typed"
        type="text"
        class="_keywordsPicker--input"
        :placeholder="$t('add_keyword')"
        :aria-label="$t('add_keyword')"
        @keydown.enter.prevent="add(typed)"
        @keydown="onKeydown"
        @blur="add(typed)"
      />
    </div>

    <div
      v-if="!disabled && (suggestions.fixed.length || suggestions.folder.length)"
      class="_keywordsPicker--row _keywordsPicker--suggestions"
    >
      <button
        v-for="keyword in suggestions.fixed"
        :key="`f-${keyword}`"
        type="button"
        class="_keywordsPicker--suggestion"
        @mousedown.prevent
        @click="add(keyword)"
      >
        + {{ keyword }}
      </button>
      <button
        v-for="keyword in suggestions.folder"
        :key="`u-${keyword}`"
        type="button"
        class="_keywordsPicker--suggestion is--fromFolder"
        :title="$t('keyword_used_in_folder')"
        @mousedown.prevent
        @click="add(keyword)"
      >
        + {{ keyword }}
      </button>
    </div>
  </div>
</template>

<script>
import { cleanKeyword, keywordSuggestions } from "@/utils/keywords.js";

export default {
  props: {
    // the keywords chosen
    value: { type: Array, default: () => [] },
    // keywords used in the folder, most used first (rankKeywords)
    used: { type: Array, default: () => [] },
    disabled: { type: Boolean, default: false },
  },
  data() {
    return {
      typed: "",
    };
  },
  computed: {
    suggestions() {
      return keywordSuggestions({
        chosen: this.value,
        used: this.used,
        typed: this.typed,
      });
    },
  },
  methods: {
    onKeydown(event) {
      if (event.key === ",") {
        event.preventDefault();
        this.add(this.typed);
      }
    },
    add(value) {
      const keyword = cleanKeyword(value);
      this.typed = "";
      if (!keyword || this.value.includes(keyword)) return;
      this.$emit("input", [...this.value, keyword]);
    },
    remove(keyword) {
      this.$emit(
        "input",
        this.value.filter((k) => k !== keyword)
      );
    },
  },
};
</script>

<style lang="scss" scoped>
._keywordsPicker {
  display: flex;
  flex-flow: column nowrap;
  gap: calc(var(--spacing) / 4);
}

._keywordsPicker--row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(var(--spacing) / 4);
}

._keywordsPicker--chosen {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0.15rem 0.2rem 0.15rem 0.5rem;
  background-color: var(--c-slash-blue, var(--c-bleuvert));
  color: white;
  font-size: var(--sl-font-size-small, 0.875rem);
  line-height: 1.25;

  .is--disabled & {
    padding-right: 0.5rem;
  }
}

._keywordsPicker--remove {
  display: inline-flex;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

._keywordsPicker--input {
  flex: 1 1 10rem;
  width: auto;
  min-width: 8rem;
}

._keywordsPicker--suggestion {
  padding: 0.15rem 0.5rem;
  border: 1px solid
    color-mix(in srgb, var(--c-slash-blue, #4980c8) 35%, transparent);
  border-radius: 0;
  background: white;
  color: var(--c-slash-blue, var(--c-bleuvert));
  font-size: var(--sl-font-size-small, 0.875rem);
  line-height: 1.25;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--c-slash-blue, var(--c-bleuvert));
    color: white;
  }

  // used in this folder: dashed, to tell them from the fixed list
  &.is--fromFolder {
    border-style: dashed;
  }
}
</style>
