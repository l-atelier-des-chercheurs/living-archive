<template>
  <div v-if="folder" class="_folderView">
    <SiteHeader />
    <div class="_mainContent">
      <div class="_viewArea">
        <TopLeftMenu
          :folder="folder"
          :folder_path="folder.$path"
          :current_folder_title="folder_display_title"
          @toggleFoldersSidebar="$emit('toggleFoldersSidebar')"
          @openCurrentFolderSettings="openCurrentFolderSettings"
        />
        <ViewModeBar
          :value="view_mode"
          :canvas_zoom="canvas_zoom"
          :zoom_range="zoom_range"
          @input="switchViewMode"
          @update:canvas_zoom="canvas_zoom = $event"
        />
        <LargeCanvas
          v-if="view_mode === 'canvas'"
          ref="largeCanvas"
          :files="canvas_files"
          :all_files="canvas_files"
          :zoom="canvas_zoom"
          :zoom_range="zoom_range"
          :folder_path="folder.$path"
          :show_media_list_sidebar="show_publications_sidebar"
          :media_list_paths="media_list_paths"
          :selected_files="selected_files"
          @update:selected_files="selected_files = $event"
          @update:interaction_mode="canvas_interaction_mode = $event"
          @remove-selected="removeSelectedFiles"
          @update:zoom="canvas_zoom = $event"
          @update:scroll="canvas_scroll = $event"
        />
        <GeoMapView v-if="view_mode === 'map'" :files="view_files" />
        <TimelineView
          v-if="view_mode === 'timeline'"
          :key="timeline_key"
          class="has--phasesBar"
          :files="timeline_shown_files"
          :folder_path="folder_path"
          :can_edit="can_contribute_current_folder"
          :scroll_to="timeline_scroll_to"
          :show_media_list_sidebar="show_publications_sidebar"
          :media_list_paths="media_list_paths"
          :selected_files="selected_files"
          @select="handleItemSelect"
          @scrolled="timeline_scroll_to = ''"
        />
        <PhasesBar
          v-if="view_mode === 'timeline'"
          v-model="timeline_range"
          :files="view_files"
        />
        <MediaGridView
          v-if="view_mode === 'grid'"
          :files="view_files"
          :show_media_list_sidebar="show_publications_sidebar"
          :media_list_paths="media_list_paths"
          :selected_files="selected_files"
          @select="handleItemSelect"
        />

        <transition name="fade">
          <CanvasSelectionBar
            v-if="show_selection_bar"
            :class="{ 'is--abovePhasesBar': view_mode === 'timeline' }"
            :selection_count="selected_files.length"
            :is_downloading="is_downloading_sources"
            :show_stroke_controls="show_shape_stroke_controls"
            :shape_stroke_width="selection_shape_stroke_width"
            @download="downloadSelectedFiles"
            @remove="removeSelectedFiles"
            @clear="selected_files = []"
            @update:shape_stroke_width="onShapeStrokeWidthUpdate"
          />
        </transition>

        <UntaggedAlert
          v-if="show_untagged_alert"
          ref="untaggedAlert"
          :files="untagged_files"
          @open="openFromUntaggedList"
        />

        <AddMediasButton
          v-if="show_add_medias_button"
          :folder_path="folder_path"
          :files="sorted_files"
          :additional_meta="add_medias_meta"
          :show_marker="view_mode === 'timeline'"
          @created="onMediaCreated"
          @imported="onMediasImported"
        />

        <button
          v-if="show_contribute_fab"
          type="button"
          class="u-button _contributeFab"
          @click="onContributeFabClick"
        >
          <b-icon icon="plus-lg" />
          {{ $t("contribute") }}
        </button>
      </div>

      <transition name="mediaListSidebarSlide">
        <PublicationsSidebar
          v-show="show_publications_sidebar"
          ref="publicationsSidebar"
          :folder_path="folder_path"
          :files="sorted_files"
          :can_edit="can_contribute_current_folder"
          @update:media_list_paths="onMediaListPathsUpdate"
          @close="closePublicationsSidebar"
        />
      </transition>
    </div>

    <ContributeModal
      v-if="show_contribute_modal"
      :folder_title="folder_display_title"
      :folder_path="folder_path"
      :additional_meta="contribute_additional_meta"
      @close="show_contribute_modal = false"
    />

    <ItemModal
      v-if="opened_file"
      :file="opened_file"
      :files="modal_files"
      @navigate="navigateItemModal"
      @close="closeItemModalWithTransition"
    />

    <FolderSettingsModal
      :show_modal="show_folder_settings_modal"
      :folder="folder"
      :can_edit_folder="can_edit_current_folder"
      :folder_status="current_folder_status"
      @close="closeCurrentFolderSettings"
      @folderRemoved="$emit('folderRemoved')"
    />
  </div>
  <div v-else-if="folder_not_found" class="_folderNotFound">
    <NotFound />
  </div>
</template>
<script>
import TopLeftMenu from "@/components/slash/TopLeftMenu.vue";
import GeoMapView from "@/components/slash/GeoMapView.vue";
import LargeCanvas from "@/components/slash/LargeCanvas.vue";
import MediaGridView from "@/components/slash/MediaGridView.vue";
import TimelineView from "@/components/slash/TimelineView.vue";
import ViewModeBar from "@/components/slash/ViewModeBar.vue";
import ItemModal from "@/components/slash/ItemModal.vue";
import FolderSettingsModal from "@/components/slash/FolderSettingsModal.vue";
import PublicationsSidebar from "@/components/slash/PublicationsSidebar.vue";
import CanvasSelectionBar from "@/components/slash/CanvasSelectionBar.vue";
import ContributeModal from "@/components/slash/ContributeModal.vue";
import AddMediasButton from "@/components/slash/AddMediasButton.vue";
import UntaggedAlert from "@/components/slash/UntaggedAlert.vue";
import PhasesBar from "@/components/slash/PhasesBar.vue";
import { inRange } from "@/utils/phases.js";
import { dateOf, sortByDate } from "@/utils/timelineMedias.js";
import NotFound from "@/components/NotFound.vue";
import SiteHeader from "@/components/nav/SiteHeader.vue";

export default {
  props: {
    folder_path: {
      type: String,
      required: true,
    },
  },
  components: {
    SiteHeader,
    TopLeftMenu,
    GeoMapView,
    LargeCanvas,
    MediaGridView,
    TimelineView,
    ViewModeBar,
    ItemModal,
    FolderSettingsModal,
    PublicationsSidebar,
    CanvasSelectionBar,
    ContributeModal,
    AddMediasButton,
    UntaggedAlert,
    PhasesBar,
    NotFound,
  },
  data() {
    return {
      folder: null,
      folder_not_found: false,
      view_mode: "timeline",
      filter_bar_open: false,
      author_filter: null,
      media_type_filter: null,
      canvas_zoom: 1,
      canvas_scroll: null,
      zoom_range: [0.1, 1],
      show_folder_settings_modal: false,
      show_publications_sidebar: false,
      show_contribute_modal: false,
      media_list_paths: [],
      selected_files: [],
      is_downloading_sources: false,
      canvas_interaction_mode: "pan-zoom",
      // a media just added or imported: the timeline scrolls to it
      timeline_scroll_to: "",
      // the media window opened from the list of untagged documents: its
      // arrows go through that list (as it was), and it comes back after
      untagged_paths: null,
      // the dates the timeline is limited to ({ start, end }), or null
      timeline_range: null,
    };
  },
  async created() {
    // Initialize view mode from URL or localStorage fallback
    this.initializeViewMode();
    this.syncMediaListEditorFromUrl(this.$route.query.editor);
  },
  mounted() {
    this.$eventHub.$on("canvasItem.open", this.openItemModal);
    this.$eventHub.$on(
      "canvasItem.openWithTransition",
      this.switchToFileWithTransition
    );
    this.$eventHub.$on("mediaList.ensureOpen", this.openPublicationsSidebar);
  },
  beforeDestroy() {
    this.$eventHub.$off("canvasItem.open", this.openItemModal);
    this.$eventHub.$off(
      "canvasItem.openWithTransition",
      this.switchToFileWithTransition
    );
    this.$eventHub.$off("mediaList.ensureOpen", this.openPublicationsSidebar);
    if (this.folder_path && this.isRoomJoined(this.folder_path)) {
      this.$api.leave({ room: this.folder_path });
    }
  },
  watch: {
    opened_file(file, previous) {
      if (file || !previous || !this.untagged_paths) return;
      this.untagged_paths = null;
      this.$nextTick(() => this.$refs.untaggedAlert?.reopen());
    },
    // Watch for route changes to sync view mode from URL
    "$route.query.view"(new_view) {
      if (
        new_view &&
        this.isValidViewMode(new_view) &&
        new_view !== this.view_mode
      ) {
        this.view_mode = new_view;
      }
    },
    "$route.query.editor"(editor) {
      this.syncMediaListEditorFromUrl(editor);
    },
    folder_path: {
      immediate: true,
      async handler(new_folder_path, old_folder_path) {
        if (!new_folder_path) return;
        if (
          old_folder_path &&
          old_folder_path !== new_folder_path &&
          this.isRoomJoined(old_folder_path)
        ) {
          this.$api.leave({ room: old_folder_path });
        }
        if (old_folder_path && old_folder_path !== new_folder_path) {
          this.selected_files = [];
          this.timeline_range = null;
        }

        this.folder_not_found = false;
        try {
          this.folder = await this.loadFolder(new_folder_path);
          this.media_list_paths = [];
          this.syncMediaListEditorFromUrl(this.$route.query.editor);
          if (!this.isRoomJoined(new_folder_path)) {
            this.$api.join({ room: new_folder_path });
          }
        } catch (error) {
          this.folder = null;
          this.folder_not_found = true;
        }
      },
    },
    contribute_modal_should_auto_open: {
      immediate: true,
      handler(should_open, was_open) {
        if (should_open && !was_open) {
          this.show_contribute_modal = true;
        }
        if (!should_open) {
          this.show_contribute_modal = false;
        }
      },
    },
    sorted_files() {
      if (!this.folder_path || !this.media_list_paths.length) return;
      const pruned = this.pruneMediaListPaths(this.media_list_paths);
      if (pruned.length !== this.media_list_paths.length) {
        this.onMediaListPathsUpdate(pruned);
      }

      if (this.selected_files.length) {
        const valid_paths = new Set(
          this.sorted_files.map((file) => file.$path)
        );
        const pruned_selection = this.selected_files.filter((path) =>
          valid_paths.has(path)
        );
        if (pruned_selection.length !== this.selected_files.length) {
          this.selected_files = pruned_selection;
        }
      }
    },
  },
  computed: {
    folder_display_title() {
      return this.folder?.title || "";
    },
    opened_file() {
      if (!this.$route.query.file) return null;
      const metafilename = this.$route.query.file;
      return this.filtered_files.find((f) =>
        f.$path.endsWith("/" + metafilename)
      );
    },
    sorted_files() {
      if (!this.folder || !Array.isArray(this.folder.$files)) {
        return [];
      }
      let files = this.folder.$files;
      if (!files) return [];
      return files.sort((a, b) => {
        return a.$date_created - b.$date_created;
      });
    },
    filtered_files() {
      return this.sorted_files;
    },
    // markers only split the timeline's days: they are not shown elsewhere
    canvas_files() {
      return this.filtered_files.filter((f) => f.$type !== "marker");
    },
    timeline_files() {
      return this.filtered_files.filter((f) => !f.$type?.startsWith("canvas_"));
    },
    // the media window's arrows go through the current view's medias, in
    // the timeline's order
    modal_files() {
      if (this.untagged_paths) {
        const by_path = new Map(this.sorted_files.map((f) => [f.$path, f]));
        return this.untagged_paths
          .map((path) => by_path.get(path))
          .filter(Boolean);
      }
      return sortByDate(
        this.view_mode === "timeline"
          ? this.timeline_shown_files
          : this.view_files
      );
    },
    // documents without any keyword: contributors are asked to tag them
    untagged_files() {
      return sortByDate(
        this.view_files.filter(
          (f) => !Array.isArray(f.keywords) || f.keywords.length === 0
        )
      );
    },
    show_untagged_alert() {
      return (
        !!this.folder &&
        this.can_contribute_current_folder &&
        this.untagged_files.length > 0
      );
    },
    // the timeline, between the dates picked on the project's phases
    timeline_shown_files() {
      return inRange(this.timeline_files, this.timeline_range);
    },
    // another range: the timeline starts over, on its latest documents
    timeline_key() {
      const range = this.timeline_range;
      return range ? `range-${range.start}-${range.end}` : "all";
    },
    view_files() {
      return this.timeline_files.filter((f) => f.$type !== "marker");
    },
    can_edit_current_folder() {
      if (!this.folder) return false;
      if (typeof this.canLoggedinEditFolder !== "function") return true;
      return this.canLoggedinEditFolder({
        folder: this.folder,
      });
    },
    can_contribute_current_folder() {
      if (!this.folder) return false;
      if (typeof this.canLoggedinContributeToFolder !== "function") {
        return this.can_edit_current_folder;
      }
      return this.canLoggedinContributeToFolder({
        folder: this.folder,
      });
    },
    current_folder_status() {
      if (!this.folder?.$status) return "public";
      return this.folder.$status === "private" ? "private" : "public";
    },
    show_selection_bar() {
      if (!this.selected_files.length) return false;
      if (this.view_mode === "grid" || this.view_mode === "timeline") {
        return true;
      }
      if (this.view_mode === "canvas") {
        return this.canvas_interaction_mode === "select";
      }
      return false;
    },
    selected_shape_files() {
      const selected = new Set(this.selected_files);
      return this.filtered_files.filter(
        (file) => file.$type === "canvas_shape" && selected.has(file.$path)
      );
    },
    show_shape_stroke_controls() {
      return (
        this.view_mode === "canvas" &&
        this.canvas_interaction_mode === "select" &&
        this.selected_shape_files.length > 0
      );
    },
    selection_shape_stroke_width() {
      const shapes = this.selected_shape_files;
      if (!shapes.length) return 5;
      const first = Number(shapes[0].shape_stroke_width);
      return Number.isFinite(first) && first > 0 ? first : 5;
    },
    contribute_modal_should_auto_open() {
      return (
        this.$root.is_mobile_view &&
        !!this.connected_as &&
        this.can_contribute_current_folder &&
        !!this.folder
      );
    },
    show_contribute_fab() {
      return (
        this.$root.is_mobile_view &&
        !!this.folder &&
        !this.show_contribute_modal &&
        !this.show_add_medias_button
      );
    },
    // the + button, in every view: for those who can add medias here
    show_add_medias_button() {
      return !!this.folder && this.can_contribute_current_folder;
    },
    // on the canvas, new medias are placed in view
    add_medias_meta() {
      return this.view_mode === "canvas" ? this.contribute_additional_meta : {};
    },
    contribute_additional_meta() {
      if (!this.canvas_scroll) return {};
      const base_width = 320;
      const width = this.canvas_zoom
        ? Math.round(base_width / this.canvas_zoom)
        : base_width;
      return {
        x: this.canvas_scroll.topleft_x + 150,
        y: this.canvas_scroll.topleft_y + 150,
        width,
      };
    },
  },
  methods: {
    onContributeFabClick() {
      if (!this.connected_as) {
        this.$eventHub.$emit("login.openModal");
        return;
      }
      if (!this.can_contribute_current_folder) {
        this.$alertify?.error(
          this.$t("not_allowed_to_contribute_contact_referent")
        );
        return;
      }
      this.show_contribute_modal = true;
    },
    isRoomJoined(room) {
      return Array.isArray(this.$api.rooms_joined)
        ? this.$api.rooms_joined.includes(room)
        : false;
    },
    async loadFolder(path) {
      return await this.$api.getFolder({ path });
    },
    async openCurrentFolderSettings() {
      if (!this.folder_path) return;
      this.folder = await this.$api.getFolder({
        path: this.folder_path,
      });
      this.show_folder_settings_modal = true;
    },
    closeCurrentFolderSettings() {
      this.show_folder_settings_modal = false;
    },
    initializeViewMode() {
      const valid_modes = ["canvas", "grid", "map", "timeline"];

      // 1. Check URL query parameter first
      const url_view = this.$route.query.view;
      if (url_view && valid_modes.includes(url_view)) {
        this.view_mode = url_view;
        this.persistFolderViewMode(url_view);
        return;
      }

      // 2. Per-folder last view
      const folder_view = this.getStoredFolderViewMode();
      if (folder_view && valid_modes.includes(folder_view)) {
        this.view_mode = folder_view;
        this.updateUrlViewMode(folder_view);
        return;
      }

      // 3. Default: the timeline (the last view used in another folder no
      // longer carries over)
      this.view_mode = "timeline";
      this.persistFolderViewMode("timeline");
      this.updateUrlViewMode("timeline");
    },
    getStoredFolderViewMode() {
      if (!this.folder_path || typeof localStorage === "undefined") return "";
      try {
        return (
          localStorage.getItem(`slash_view_mode:${this.folder_path}`) || ""
        );
      } catch (err) {
        return "";
      }
    },
    persistFolderViewMode(mode) {
      if (!mode || typeof localStorage === "undefined") return;
      try {
        if (this.folder_path) {
          localStorage.setItem(`slash_view_mode:${this.folder_path}`, mode);
        }
      } catch (err) {
        // ignore storage errors
      }
    },
    isValidViewMode(mode) {
      return ["canvas", "map", "grid", "timeline"].includes(mode);
    },
    updateUrlViewMode(mode) {
      // Never rewrite Accueil (/) — that aborts navigation to /f/:folder_slug
      if (this.$route.name !== "Folder") return;
      // Use replace to avoid cluttering browser history with view mode changes
      this.$router
        .replace({
          name: "Folder",
          params: { folder_slug: this.$route.params.folder_slug },
          query: {
            ...this.$route.query,
            view: mode,
          },
        })
        .catch(() => {});
    },
    async switchViewMode(newMode) {
      if (this.view_mode === newMode) return;

      if (this.view_mode === "canvas" && newMode !== "canvas") {
        this.pruneCanvasOnlySelection();
      }

      // 1. Capture positions of current visible items
      const firstPositions = this.capturePositions();

      // 2. Change view mode
      this.view_mode = newMode;

      // 3. Update URL and per-folder localStorage
      this.updateUrlViewMode(newMode);
      this.persistFolderViewMode(newMode);

      // 4. Wait for DOM update
      await this.$nextTick();
      // Ensure layout is computed for the newly-mounted view
      await new Promise((resolve) => requestAnimationFrame(resolve));

      // 5. Animate to new positions
      this.animateTransitions(firstPositions);
    },
    async closeItemModalWithTransition() {
      const modalEl = this.$el.querySelector("._itemModal");
      if (!modalEl) {
        this.closeItemModal();
        return;
      }

      // Disable "between media" transform animations on close:
      // keep only the modal fade-out.
      const prefersReducedMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      )?.matches;
      if (prefersReducedMotion) {
        this.closeItemModal();
        return;
      }

      // Ensure we start from visible state
      modalEl.style.opacity = "1";

      const onTransitionEnd = (event) => {
        if (event?.propertyName && event.propertyName !== "opacity") return;
        modalEl.removeEventListener("transitionend", onTransitionEnd);
        modalEl.style.opacity = "";
        this.closeItemModal();
      };

      modalEl.addEventListener("transitionend", onTransitionEnd);

      // Allow styles to apply before triggering the transition.
      requestAnimationFrame(() => {
        modalEl.style.opacity = "0";
      });

      // Fallback: if transitionend doesn't fire for any reason.
      setTimeout(() => {
        if (!document.contains(modalEl)) return;
        modalEl.removeEventListener("transitionend", onTransitionEnd);
        modalEl.style.opacity = "";
        this.closeItemModal();
      }, 400);
    },
    async switchToFileWithTransition(path) {
      // Only animate when opening the modal.
      // When switching media while the modal is already open, swap instantly.
      const modal_was_open = !!this.opened_file;

      this.openItemModal(path);

      if (modal_was_open) return;

      await this.$nextTick();
      await new Promise((resolve) => requestAnimationFrame(resolve));

      const modalEl = this.$el.querySelector("._itemModal");
      if (!modalEl) {
        return;
      }

      // Start hidden so CSS opacity transition can animate in.
      modalEl.style.opacity = "0";
      // Force reflow so the browser registers the initial opacity.
      // eslint-disable-next-line no-unused-expressions
      void document.body.offsetHeight;

      requestAnimationFrame(() => {
        modalEl.style.opacity = "1";
      });
    },
    getViewContainer(mode) {
      switch (mode) {
        case "canvas":
          return this.$el.querySelector("._largeCanvas");
        case "timeline":
          return this.$el.querySelector("._timelineView");
        case "grid":
          return this.$el.querySelector("._mediaGridView");
        default:
          return null;
      }
    },
    getItemSelector(mode) {
      switch (mode) {
        case "canvas":
        case "timeline":
          return "._canvasItem";
        case "grid":
          return "._mediaGridView--item";
        default:
          return null;
      }
    },
    capturePositions() {
      if (this.view_mode === "map") return new Map();

      const positions = new Map();
      const container = this.getViewContainer(this.view_mode);
      const selector = this.getItemSelector(this.view_mode);
      if (!container || !selector) return positions;

      // Important: scope to the active view container only.
      const elements = container.querySelectorAll(selector);
      elements.forEach((el) => {
        const path = el.getAttribute("data-file-path");
        if (path) {
          positions.set(path, el.getBoundingClientRect());
        }
      });
      return positions;
    },
    animateTransitions(firstPositions) {
      if (this.view_mode === "map") return;

      const container = this.getViewContainer(this.view_mode);
      const selector = this.getItemSelector(this.view_mode);
      if (!container || !selector) return;

      const elements = container.querySelectorAll(selector);

      // Force a reflow before starting to ensure we have clean state
      document.body.offsetHeight;

      elements.forEach((el) => {
        const path = el.getAttribute("data-file-path");
        const first = firstPositions.get(path);

        if (first) {
          const last = el.getBoundingClientRect();
          if (!last.width || !last.height) return;

          // Calculate delta
          const deltaX = first.left - last.left;
          const deltaY = first.top - last.top;
          const deltaW = first.width / last.width;
          const deltaH = first.height / last.height;

          // Check if there is significant change
          if (
            Math.abs(deltaX) < 1 &&
            Math.abs(deltaY) < 1 &&
            Math.abs(deltaW - 1) < 0.01 &&
            Math.abs(deltaH - 1) < 0.01
          ) {
            return;
          }

          // Apply transform to put element at 'first' position
          // Use inline style to override any existing classes
          el.style.transition = "none";
          el.style.transformOrigin = "top left";
          el.style.transform = `translate(${deltaX}px, ${deltaY}px) scale(${deltaW}, ${deltaH})`;
          el.style.zIndex = "1000"; // Ensure it's on top during transition

          // Clean up z-index after animation
          const cleanup = () => {
            el.style.transform = "";
            el.style.transition = "";
            el.style.transformOrigin = "";
            el.style.zIndex = "";
            el.removeEventListener("transitionend", cleanup);
          };
          el.addEventListener("transitionend", cleanup);
        }
      });

      // Force reflow
      document.body.offsetHeight;

      // Play animation
      requestAnimationFrame(() => {
        elements.forEach((el) => {
          const path = el.getAttribute("data-file-path");
          if (firstPositions.has(path)) {
            el.style.transition =
              "transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)";
            el.style.transform = "none";
          }
        });
      });
    },
    openItemModal(path) {
      // get metafilename, store in url as file=
      const metafilename = this.getFilename(path);
      this.$router.push({
        query: {
          ...this.$route.query,
          file: metafilename,
        },
      });
    },
    openFromUntaggedList(path, paths) {
      this.untagged_paths = paths;
      this.switchToFileWithTransition(path);
    },
    // another media, in the open window: no new entry in the history
    navigateItemModal(path) {
      this.$router
        .replace({
          query: {
            ...this.$route.query,
            file: this.getFilename(path),
          },
        })
        .catch(() => {});
    },
    closeItemModal() {
      this.$router.push({
        query: {
          ...this.$route.query,
          file: null,
        },
      });
    },
    pruneMediaListPaths(paths) {
      const valid_paths = new Set(this.sorted_files.map((file) => file.$path));
      return paths.filter((path) => valid_paths.has(path));
    },
    togglePublicationsSidebar() {
      this.show_publications_sidebar = !this.show_publications_sidebar;
    },
    openPublicationsSidebar() {
      this.show_publications_sidebar = true;
    },
    closePublicationsSidebar() {
      this.show_publications_sidebar = false;
    },
    syncMediaListEditorFromUrl(editor) {
      // Legacy ?editor=print|web no longer opens media-list editors.
      // Kept as a no-op so existing URL watchers stay harmless.
      void editor;
    },
    onMediaListPathsUpdate(paths) {
      this.media_list_paths = Array.isArray(paths) ? paths : [];
    },
    // a text, marker or link added with the + button
    onMediaCreated(path) {
      this.timeline_scroll_to = path;
    },
    // files imported: the oldest of them on the timeline
    onMediasImported(paths) {
      if (!paths?.length) return;
      const imported = this.sorted_files.filter((f) => paths.includes(f.$path));
      if (!imported.length) {
        this.timeline_scroll_to = paths[0];
        return;
      }
      const oldest = imported.reduce((a, b) =>
        new Date(dateOf(b)) < new Date(dateOf(a)) ? b : a
      );
      this.timeline_scroll_to = oldest.$path;
    },
    handleItemSelect(file_path, mode) {
      if (mode === "append") {
        if (this.selected_files.includes(file_path)) return;
        this.selected_files = [...this.selected_files, file_path];
        return;
      }
      this.selected_files = [file_path];
    },
    pruneCanvasOnlySelection() {
      this.selected_files = this.selected_files.filter((path) => {
        const file = this.sorted_files.find((f) => f.$path === path);
        return file && !file.$type.startsWith("canvas_");
      });
    },
    onShapeStrokeWidthUpdate(width) {
      this.$refs.largeCanvas?.setSelectedShapesStrokeWidth(width);
    },
    async removeSelectedFiles() {
      const paths = [...this.selected_files];
      this.selected_files = [];
      if (paths.length === 0 || !this.folder_path) return;

      const meta_filenames = paths.map((p) => p.split("/").pop());
      let result;
      try {
        result = await this.$api.deleteItems({
          path: this.folder_path,
          meta_filenames,
        });
      } catch (err) {
        console.error("Failed to delete items:", err);
        return;
      }

      const succeeded = result?.success ?? [];
      if (succeeded.length > 0) {
        this.$alertify
          .closeLogOnClick(true)
          .delay(4000)
          .success(this.$t("removed_successfully"));
      }
    },
    async downloadSelectedFiles() {
      const paths = [...this.selected_files];
      if (paths.length === 0 || !this.folder_path) return;

      const meta_filenames = paths.map((p) => p.split("/").pop());
      this.is_downloading_sources = true;
      try {
        await this.$api.downloadSources({
          path: this.folder_path,
          meta_filenames,
        });
      } catch (err) {
        this.$alertify?.error(this.$t("failed_to_download"));
      } finally {
        this.is_downloading_sources = false;
      }
    },
  },
};
</script>
<style lang="scss" scoped>
._folderNotFound {
  width: 100%;
  height: 100%;
}

._folderView {
  --folder-fg: var(--c-slash-mint, #e5ffdb);
  --folder-accent: var(--c-slash-burgundy, var(--c-rouge));
  --border-radius: 0;

  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 100%;

  transition: all 1s ease-in-out;
}

._mainContent {
  display: flex;
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
}

._viewArea {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

// in the timeline, above the project's phases
._canvasSelectionBar.is--abovePhasesBar {
  bottom: calc(var(--fixed-ui-margins) + 6.5rem);
}

._contributeFab {
  position: absolute;
  bottom: var(--fixed-ui-margins);
  left: 50%;
  z-index: 900;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: calc(var(--spacing) / 2);
  padding: calc(var(--spacing) / 1.25) calc(var(--spacing) * 1.25);
  font-weight: 700;
  color: var(--folder-accent);
  background: var(--folder-fg);
  border: none;
  border-radius: 0;
  box-shadow: 0 4px 18px color-mix(in srgb, black 18%, transparent);

  &:hover,
  &:focus-visible {
    color: var(--folder-accent);
    background: white;
    transform: translateX(-50%) translateY(-1px);
  }
}

.mediaListSidebarSlide-enter-active,
.mediaListSidebarSlide-leave-active {
  transition: transform 0.2s cubic-bezier(0.19, 1, 0.22, 1),
    opacity 0.2s cubic-bezier(0.19, 1, 0.22, 1);
}

.mediaListSidebarSlide-enter,
.mediaListSidebarSlide-leave-to {
  transform: translateX(16px);
  opacity: 0;
}
</style>
