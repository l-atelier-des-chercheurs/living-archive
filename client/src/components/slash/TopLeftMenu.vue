<template>
  <div class="_dropMenu">
    <div class="_dropMenu--content u-overlayPanel">
      <div class="_dropMenu--main">
        <div class="_dropMenu--folderLabelWrapper">
          <button
            type="button"
            class="u-button u-button_transparent u-button_icon _dropMenu--foldersButton"
            title="All folders"
            aria-label="All folders"
            @click="$emit('toggleFoldersSidebar')"
          >
            <b-icon icon="folder2" class="_dropMenu--foldersIcon" />
          </button>
          <button
            type="button"
            class="u-button u-button_transparent _dropMenu--folderLabel"
            @click="$emit('openCurrentFolderSettings')"
          >
            <span class="_dropMenu--folderLabel__title">{{
              current_folder_title || "Untitled folder"
            }}</span>
            <b-icon icon="three-dots" class="_dropMenu--folderLabel__dots" />
          </button>
        </div>

        <div class="_dropMenu--identity">
          <div class="_dropMenu--identityUser">
            <FolderContributorsList v-if="folder" :folder="folder" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<script>
import FolderContributorsList from "@/components/slash/FolderContributorsList.vue";

export default {
  components: {
    FolderContributorsList,
  },
  props: {
    folder: Object,
    folder_path: String,
    current_folder_title: {
      type: String,
      default: "",
    },
  },
};
</script>
<style lang="scss" scoped>
._dropMenu {
  position: absolute;
  top: var(--fixed-ui-margins);
  left: var(--fixed-ui-margins);
  z-index: 900;
}

._dropMenu--content {
}

._dropMenu--main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: calc(var(--spacing) / 3);
}

._dropMenu--identity {
  display: flex;
  flex-flow: row nowrap;
  align-items: flex-start;
  gap: calc(var(--spacing) / 2);
}

._dropMenu--identityUser {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: calc(var(--spacing) / 6);
}


._dropMenu--folderLabelWrapper {
  display: flex;
  flex-flow: row nowrap;
  align-items: center;
  gap: calc(var(--spacing) / 4);
}

._dropMenu--foldersButton {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: calc(var(--spacing) / 2);
  color: var(--c-slash-burgundy, var(--c-rouge));
}

._dropMenu--foldersIcon {
  display: block;
  font-size: 1.5rem;
}

._dropMenu--folderLabel {
  display: inline-flex;
  flex-flow: row nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: calc(var(--spacing) / 3);
  max-width: 220px;
  font-size: var(--sl-font-size-medium);
  font-weight: 700;
  line-height: 1;
  padding: calc(var(--spacing) / 2);
  margin-right: calc(var(--spacing) * 2);
  white-space: nowrap;
}

._dropMenu--folderLabel__title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

._dropMenu--folderLabel__dots {
  flex-shrink: 0;
  line-height: 0;
}

</style>
