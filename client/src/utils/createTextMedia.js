// A new text in a folder, opened in its window with its editor on
// (DropMenuPanel.vue, AddMediasButton.vue). vm: the calling component, for
// $api and $eventHub. Returns the text's path.
export async function createTextMedia(vm, { folder_path, additional_meta }) {
  const filename = `text-${+new Date()}.txt`;
  const { meta_filename } = await vm.$api.uploadText({
    path: folder_path,
    filename,
    additional_meta,
  });

  const path = `${folder_path}/${meta_filename}`;
  vm.$eventHub.$emit("canvasItem.openWithTransition", path);
  vm.$nextTick(() => {
    // Trigger once when modal is likely mounted, then retry once for safety.
    setTimeout(() => {
      vm.$eventHub.$emit(`media.enableEditor.${path}`);
    }, 350);
    setTimeout(() => {
      vm.$eventHub.$emit(`media.enableEditor.${path}`);
    }, 900);
  });
  return path;
}
