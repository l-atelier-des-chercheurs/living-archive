<template>
  <!-- Ported from Les Cahiers du Studio v3 (MediaTimeline.vue): days side by
  side from left to right, each with its date written vertically on a rule,
  then its medias in columns from top to bottom, on staff lines. Markers
  split a day into parts. Empty days are a wave, one half circle a day. -->
  <div
    ref="scroller"
    class="_timelineView"
    :class="{ 'is--resizing': !!resizing }"
    :style="sizes"
    @wheel="onWheel"
    @scroll.passive="onScroll"
  >
    <ViewEmptyMessage v-if="!columns.length" />

    <template v-for="column in columns">
      <div
        v-if="column.kind === 'empty'"
        :key="`e-${column.key}`"
        class="_timelineView--emptyDays"
        :title="
          $tc('days_count', column.count + 1, { count: column.count + 1 })
        "
      >
        <span
          v-for="index in Math.min(column.count, MAX_WAVES)"
          :key="index"
          class="_timelineView--wave"
          aria-hidden="true"
        />
        <span v-if="column.count > MAX_WAVES" class="_timelineView--emptyLabel">
          {{ laterLabel(column.count) }}
        </span>
        <span v-else class="_timelineView--visuallyHidden">
          {{ column.title }}
        </span>
      </div>

      <section
        v-else
        :key="`d-${column.key}`"
        class="_timelineView--day"
        :data-day="column.key"
        :aria-label="column.label"
      >
        <h2
          class="_timelineView--dayLabel"
          :class="{
            'is--stuck': stuck_day === column.key,
            'is--folded': !!folded_days[column.key],
          }"
        >
          <button
            type="button"
            class="_timelineView--dayToggle"
            :aria-expanded="folded_days[column.key] ? 'false' : 'true'"
            @click="toggleDay(column.key)"
          >
            <span class="_timelineView--dayText">
              {{ column.label }}
              <span class="_timelineView--dayCount">{{ column.count }}</span>
            </span>
            <span class="_timelineView--dayTab">
              {{ $t(folded_days[column.key] ? "unfold" : "fold") }}
            </span>
          </button>
        </h2>

        <div v-if="!folded_days[column.key]" class="_timelineView--segments">
          <div
            v-for="(segment, index) in column.segments"
            :key="segment.marker ? segment.marker.$path : index"
            class="_timelineView--segment"
            :class="{ 'has--marker': !!segment.marker }"
          >
            <!-- a label tilted at mid-height, over the start of its part of
            the day: who added it (a dot in their colour), the time, its
            label -->
            <div v-if="segment.marker" class="_timelineView--marker">
              <div
                class="_timelineView--markerLabel"
                :data-file-path="segment.marker.$path"
                role="button"
                tabindex="0"
                @click="openMedia(segment.marker.$path)"
                @keydown.enter.space.prevent="openMedia(segment.marker.$path)"
              >
                <span class="_timelineView--markerTime">
                  <span
                    class="_timelineView--markerDot"
                    :style="{ '--author-color': markerColor(segment.marker) }"
                    aria-hidden="true"
                  />
                  <time :datetime="dateOf(segment.marker)">
                    {{ timeOfDay(segment.marker) }}
                  </time>
                </span>
                <span
                  v-if="segment.marker.caption"
                  class="_timelineView--markerCaption"
                >
                  {{ segment.marker.caption }}
                </span>
              </div>
            </div>

            <!-- the medias glide to their new place when the grid changes -->
            <transition-group
              v-if="segment.medias.length"
              tag="ul"
              name="tl-tile"
              class="_timelineView--medias"
              :style="gridOf(segment.medias)"
            >
              <li
                v-for="media in segment.medias"
                :key="media.$path"
                class="_timelineView--item"
                :class="{
                  'is--resizing': resizing && resizing.path === media.$path,
                  'is--failed': !!failed_sizes[media.$path],
                }"
                :style="spanOf(media)"
              >
                <CanvasItem
                  :file="media"
                  mode="timeline"
                  :show_media_list_sidebar="show_media_list_sidebar"
                  :media_list_paths="media_list_paths"
                  :is_selected="selected_files.includes(media.$path)"
                  class="_canvasItem"
                  :data-file-path="media.$path"
                  @select="onSelect"
                />
                <!-- handles: right, bottom, corner -->
                <template v-if="can_edit">
                  <span
                    v-for="edge in ['right', 'bottom', 'corner']"
                    :key="edge"
                    class="_timelineView--handle"
                    :class="`is--${edge}`"
                    aria-hidden="true"
                    @pointerdown.stop.prevent="startResize($event, media, edge)"
                  />
                </template>
              </li>
            </transition-group>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script>
import CanvasItem from "@/components/slash/CanvasItem.vue";
import ViewEmptyMessage from "@/components/slash/ViewEmptyMessage.vue";
import {
  dateOf,
  dayKey,
  dayNumber,
  dayOfNumber,
  formatDay,
  formatTime,
  segmentsOf,
  sortByDate,
} from "@/utils/timelineMedias.js";

// empty days in a row: one half circle each, up to this many, then the
// count is written next to them
const MAX_WAVES = 7;
// The medias sit on a grid of squares, one per staff line step: a square
// and the space after it, in rem. A media takes w × h squares (4 × 4 by
// default), resized with its handles.
const UNIT = 2.25;
const GAP = 0.25;
const STEP = UNIT + GAP;
const DEFAULT_SIZE = 4;
const MIN_SIZE = 2;
const MAX_W = 16;
// a pause longer than this between two wheel events ends a gesture
const WHEEL_LATCH_MS = 300;

function readFolded(key) {
  try {
    const days = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(days) ? days : [];
  } catch (err) {
    return [];
  }
}
function writeFolded(key, days) {
  try {
    if (days.length) localStorage.setItem(key, JSON.stringify(days));
    else localStorage.removeItem(key);
  } catch (err) {
    // ignore storage errors
  }
}

export default {
  props: {
    files: {
      type: Array,
      default: () => [],
    },
    // the folder, e.g. "folders/my-folder": its folded days are kept
    folder_path: {
      type: String,
      default: "",
    },
    // contributors: medias can be resized
    can_edit: {
      type: Boolean,
      default: false,
    },
    // a media just added: scrolled to once it shows up
    scroll_to: {
      type: String,
      default: "",
    },
    show_media_list_sidebar: {
      type: Boolean,
      default: false,
    },
    media_list_paths: {
      type: Array,
      default: () => [],
    },
    selected_files: {
      type: Array,
      default: () => [],
    },
  },
  components: {
    CanvasItem,
    ViewEmptyMessage,
  },
  data() {
    return {
      MAX_WAVES,
      // days shown as their label only: { "2026-11-18": true }, kept in
      // this browser for each folder
      folded_days: this.readFoldedDays(),
      // how many squares fit in a column, from the timeline's height
      rows: 1,
      // the media being resized: { path, w, h }
      resizing: null,
      // sizes sent, until the server answers: { path: { w, h, id } }
      pending_sizes: {},
      // medias whose new size the server refused: shaken, outlined in red
      // for a moment ({ path: true })
      failed_sizes: {},
      // the height of a day's parts, in rem
      segment_height: 0,
      // the day whose label is stuck to the left edge, if any
      stuck_day: null,
    };
  },
  computed: {
    locale() {
      return this.$i18n?.locale;
    },
    sizes() {
      return {
        "--unit": `${UNIT}rem`,
        "--gap": `${GAP}rem`,
        "--staff-step": `${STEP}rem`,
      };
    },
    // medias by day: { "2026-11-18": [media…] }
    medias_by_day() {
      const by_day = {};
      for (const media of sortByDate(this.files)) {
        const key = dayKey(dateOf(media));
        if (!key) continue;
        (by_day[key] = by_day[key] || []).push(media);
      }
      return by_day;
    },
    // every day from the first to the last: days with medias, and runs of
    // empty days
    columns() {
      const media_days = Object.entries(this.medias_by_day)
        .map(([key, medias]) => ({
          key,
          medias,
          n: dayNumber(dateOf(medias[0])),
        }))
        .sort((a, b) => a.n - b.n);
      if (!media_days.length) return [];

      const columns = [];
      // the days from "from" to "to", both included, if any
      const pushEmptyRun = (from, to) => {
        if (to < from) return;
        const count = to - from + 1;
        const first_label = formatDay(dayOfNumber(from), this.locale);
        columns.push({
          kind: "empty",
          key: `empty-${dayKey(dayOfNumber(from))}`,
          count,
          title:
            count === 1
              ? first_label
              : `${first_label} → ${formatDay(dayOfNumber(to), this.locale)}`,
        });
      };

      // the first day not placed yet
      let next = media_days[0].n;
      for (const { key, medias, n } of media_days) {
        pushEmptyRun(next, n - 1);
        columns.push({
          kind: "day",
          key,
          label: formatDay(dayOfNumber(n), this.locale),
          count: medias.filter((m) => m.$type !== "marker").length,
          segments: segmentsOf(medias),
        });
        next = n + 1;
      }
      return columns;
    },
  },
  watch: {
    // the media comes with the room's fileCreated event, after its creation
    // was answered: wait for its tile
    scroll_to: "scrollToMedia",
    folder_path() {
      this.folded_days = this.readFoldedDays();
    },
    files() {
      this.scrollToMedia();
      // the first day may only just have appeared; days may have moved
      this.$nextTick(() => {
        this.measureRows();
        this.updateStuckDay();
      });
    },
  },
  async mounted() {
    this.resize_observer = new ResizeObserver(() => this.measureRows());
    this.resize_observer.observe(this.$refs.scroller);
    this.measureRows();
    // the latest medias first
    await this.$nextTick();
    const scroller = this.$refs.scroller;
    if (scroller) scroller.scrollLeft = scroller.scrollWidth;
    this.scrollToMedia();
  },
  beforeDestroy() {
    this.resize_observer?.disconnect();
    cancelAnimationFrame(this.stuck_frame);
  },
  methods: {
    dateOf,
    timeOfDay(media) {
      return formatTime(dateOf(media), this.locale);
    },
    openMedia(path) {
      this.$eventHub.$emit("canvasItem.openWithTransition", path);
    },
    onSelect(file_path, mode) {
      this.$emit("select", file_path, mode);
    },
    // A part's medias fill a column from top to bottom, then the next one,
    // filling the gaps (dense). The rows are counted here, not left to the
    // grid (auto-fill): its width would be reckoned before its height,
    // leaving a wide empty space. Centered in the day's height, but on the
    // staff lines: the space above is a whole number of lines
    gridOf(medias) {
      const needed = medias.reduce((sum, media) => sum + this.spanH(media), 0);
      const rows = Math.max(1, Math.min(this.rows, needed));
      const block = rows * STEP - GAP;
      const centered = Math.max(0, (this.segment_height - block) / 2);
      return {
        gridTemplateRows: `repeat(${rows}, var(--unit))`,
        paddingTop: `${Math.floor(centered / STEP) * STEP}rem`,
      };
    },
    // w × h squares: while resized, then as sent, then as saved
    sizeOf(media) {
      if (this.resizing && this.resizing.path === media.$path)
        return this.resizing;
      const pending = this.pending_sizes[media.$path];
      if (pending) return pending;
      const valid = (n) =>
        Number.isInteger(n) && n >= MIN_SIZE ? n : DEFAULT_SIZE;
      return { w: valid(media.w), h: valid(media.h) };
    },
    // never taller than the timeline
    spanH(media) {
      return Math.min(this.sizeOf(media).h, this.rows);
    },
    spanOf(media) {
      return {
        gridColumn: `span ${this.sizeOf(media).w}`,
        gridRow: `span ${this.spanH(media)}`,
      };
    },
    // dragging a handle: the size follows by whole squares, and is saved
    // when let go
    startResize(event, media, edge) {
      if (event.pointerType && event.pointerType !== "mouse") return;
      const handle = event.currentTarget;
      handle.setPointerCapture(event.pointerId);
      const rem = parseFloat(
        getComputedStyle(document.documentElement).fontSize
      );
      const step = STEP * rem;
      const start = {
        x: event.clientX,
        y: event.clientY,
        ...this.sizeOf(media),
      };
      start.h = Math.min(start.h, this.rows);
      this.resizing = { path: media.$path, w: start.w, h: start.h };
      const clamp = (n, max) => Math.max(MIN_SIZE, Math.min(max, n));

      const move = (e) => {
        if (edge !== "bottom")
          this.resizing.w = clamp(
            start.w + Math.round((e.clientX - start.x) / step),
            MAX_W
          );
        if (edge !== "right")
          this.resizing.h = clamp(
            start.h + Math.round((e.clientY - start.y) / step),
            Math.max(MIN_SIZE, this.rows)
          );
      };
      const end = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", end);
        handle.removeEventListener("pointercancel", end);
        const { w, h } = this.resizing;
        this.resizing = null;
        if (w === start.w && h === start.h) return;
        this.saveSize(media.$path, w, h);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
    },
    // Optimistic: the new size shows at once, until the server answers.
    // Then the tile follows the folder's store (fileUpdated). Only the
    // latest resize of a media clears its pending size.
    async saveSize(path, w, h) {
      const id = (this.pending_sizes[path]?.id || 0) + 1;
      this.$set(this.pending_sizes, path, { w, h, id });
      try {
        await this.$api.updateMeta({ path, new_meta: { w, h } });
      } catch (err) {
        this.sizeFailed(path, err);
      } finally {
        if (this.pending_sizes[path]?.id === id)
          this.$delete(this.pending_sizes, path);
      }
    },
    // a notification, and the tile shakes back to its size
    sizeFailed(path, err) {
      this.$alertify
        .delay(4000)
        .error(
          this.$t("size_not_saved", { code: err?.code || err?.message || "" })
        );
      this.$set(this.failed_sizes, path, true);
      setTimeout(() => this.$delete(this.failed_sizes, path), 1200);
    },
    // the height of a day's parts, the same for every day
    measureRows() {
      const segment = this.$el?.querySelector?.("._timelineView--segment");
      if (!segment) return;
      const rem = parseFloat(
        getComputedStyle(document.documentElement).fontSize
      );
      const rows = Math.floor(
        (segment.clientHeight + GAP * rem) / (STEP * rem)
      );
      this.rows = Math.max(1, rows);
      this.segment_height = segment.clientHeight / rem;
    },
    storageKey() {
      return `slash_timeline_folded:${this.folder_path}`;
    },
    // stored as a list: ["2026-11-18"]
    readFoldedDays() {
      return Object.fromEntries(
        readFolded(this.storageKey()).map((day) => [day, true])
      );
    },
    // after more than MAX_WAVES empty days: "2 weeks later…", "3 months
    // later…", "2 years later…". From the last day with medias to the next
    // one: one more than the empty days
    laterLabel(empty_days) {
      const days = empty_days + 1;
      let key, n;
      if (days / 7 < 4.5) {
        key = "week_later";
        n = Math.max(1, Math.round(days / 7));
      } else if (days < 365) {
        key = "month_later";
        n = Math.max(1, Math.round(days / 30.44));
      } else {
        key = "year_later";
        n = Math.max(1, Math.round(days / 365.25));
      }
      return `${this.$tc(key, n, { n })}…`;
    },
    // the colour of who added a marker: their account, or the name they
    // gave without one
    markerColor(marker) {
      return this.$getFirstAuthorColor(marker.$authors);
    },
    toggleDay(key) {
      if (this.folded_days[key]) this.$delete(this.folded_days, key);
      else this.$set(this.folded_days, key, true);
      writeFolded(this.storageKey(), Object.keys(this.folded_days));
      // the unfolded day may be the first with medias; the days after it
      // have moved
      this.$nextTick(() => {
        this.measureRows();
        this.updateStuckDay();
      });
    },
    // once per frame at most
    onScroll() {
      if (this.stuck_frame) return;
      this.stuck_frame = requestAnimationFrame(() => {
        this.stuck_frame = null;
        this.updateStuckDay();
      });
    },
    // A day's label is stuck to the left edge once its day has begun to
    // pass under it: the day overlapping that edge
    updateStuckDay() {
      const scroller = this.$refs.scroller;
      if (!scroller) return;
      const edge = scroller.scrollLeft;
      let stuck = null;
      for (const day of scroller.querySelectorAll("._timelineView--day")) {
        if (day.offsetLeft >= edge) break;
        if (day.offsetLeft + day.offsetWidth > edge) stuck = day.dataset.day;
      }
      this.stuck_day = stuck;
    },
    // the first element under the pointer, inside a tile, that scrolls
    // vertically and has more to show (a long text)
    scrollableInTile(target) {
      const tile = target.closest?.("._timelineView--item");
      if (!tile) return null;
      for (let el = target; el && el !== tile; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight + 1) continue;
        const overflow = getComputedStyle(el).overflowY;
        if (overflow === "auto" || overflow === "scroll") return el;
      }
      return null;
    },
    // the mouse wheel scrolls along the timeline
    onWheel(event) {
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY))
        return;
      // a gesture that began scrolling the timeline goes on scrolling it,
      // as long as its wheel events follow each other (a trackpad's
      // inertia included), even once a text comes under the pointer
      const latched = event.timeStamp < (this.wheel_latched_until || 0);
      // otherwise, over a text longer than its tile: only the text scrolls
      if (!latched && this.scrollableInTile(event.target)) return;
      this.wheel_latched_until = event.timeStamp + WHEEL_LATCH_MS;
      // deltaMode 1: in lines
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      this.$refs.scroller.scrollLeft += delta;
      event.preventDefault();
    },
    async scrollToMedia() {
      if (!this.scroll_to) return;
      const media = this.files.find((f) => f.$path === this.scroll_to);
      if (!media) return;
      // its day may be folded
      const day = dayKey(dateOf(media));
      if (this.folded_days[day]) this.toggleDay(day);
      await this.$nextTick();
      const el = this.$el.querySelector(
        `[data-file-path="${CSS.escape(this.scroll_to)}"]`
      );
      el?.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
      this.$emit("scrolled");
    },
  },
};
</script>

<style lang="scss" scoped>
._timelineView {
  --rule-color: color-mix(
    in srgb,
    var(--c-slash-mint, #e5ffdb) 45%,
    transparent
  );
  --staff-color: color-mix(
    in srgb,
    var(--c-slash-mint, #e5ffdb) 14%,
    transparent
  );
  --tl-bg: white;
  --tl-fg: var(--c-slash-mint, #e5ffdb);
  --tl-accent: var(--c-slash-burgundy, var(--c-rouge));

  // everything positioned inside stays inside, clipped by its scrolling
  position: absolute;
  inset: 0;
  display: flex;
  // under the top bar, room for the + button below
  padding: calc(var(--spacing) * 6) 0 calc(var(--spacing) * 2);
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  user-select: none;
  background-color: var(--tl-bg);

  // the project's phases below (PhasesBar.vue, in FolderView.vue)
  &.has--phasesBar {
    padding-bottom: 7rem;
  }

  // room before the first day: a spacer and not a padding, so that the
  // days' labels stick to the very edge
  &::before {
    content: "";
    flex: 0 0 5vw;
  }
  // room for the + button, after the last day
  &::after {
    content: "";
    flex: 0 0 calc(64px + 14vw);
  }
}

._timelineView--day {
  flex: 0 0 auto;
  display: flex;
  height: 100%;
  margin: 0 20px 0 10px;
}

// the date, written from bottom to top on a rule the height of the day,
// with the number of medias in a dot. A click folds the day to this label
// (a pill), or unfolds it.
// It sticks to the left edge while its day goes by, until the next day
// pushes it away: the medias slide under it, hidden by a band of the
// page's colour, faded on its right (only once stuck: in place, it would
// cut the marker's label that overlaps the day's label)
._timelineView--dayLabel {
  position: sticky;
  left: 0;
  z-index: 3;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 var(--spacing);
  font-size: inherit;
  font-weight: inherit;

  // under the rule and the date
  &::after {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 0;
    background: linear-gradient(
      to left,
      transparent,
      var(--tl-bg) calc(var(--spacing) * 2)
    );
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s;
  }
  &.is--stuck::after {
    opacity: 1;
  }

  &::before {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    border-left: 1px solid var(--rule-color);
  }

  // folded: room for the « Unfold » tab
  &.is--folded {
    margin-right: calc(2rem - var(--spacing));
  }
}

._timelineView--dayToggle {
  position: relative;
  display: block;
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--tl-fg);
    outline-offset: 2px;
  }
}

._timelineView--dayText {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.75em;
  padding: 12px 6px;
  border: 2px solid var(--tl-fg);
  background-color: var(--tl-fg);
  color: var(--tl-accent);
  font-family: var(--sl-font-mono, monospace);
  white-space: nowrap;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  transition: border-color 0.15s, background-color 0.15s, color 0.15s;

  ._timelineView--dayToggle:hover & {
    border-color: var(--tl-accent);
  }

  .is--folded & {
    background-color: var(--tl-accent);
    border-color: var(--tl-accent);
    color: var(--tl-fg);
  }
}

// on the right of the label, discreet: "Unfold" on folded days, "Fold" on
// hover only (not shown on touch screens: found by tapping the date)
._timelineView--dayTab {
  position: absolute;
  top: 50%;
  left: 100%;
  padding: 6px 3px;
  color: var(--tl-fg);
  font-size: var(--sl-font-size-x-small, 0.75rem);
  white-space: nowrap;
  writing-mode: vertical-rl;
  transform: translateY(-50%) rotate(180deg);
  opacity: 0;
  transition: opacity 0.15s;

  ._timelineView--dayToggle:hover &,
  ._timelineView--dayToggle:focus-visible &,
  .is--folded & {
    opacity: 0.8;
  }
  ._timelineView--dayToggle:hover & {
    opacity: 1;
  }
}

._timelineView--dayCount {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2em;
  height: 2em;
  padding: 0 0.3em;
  border-radius: 999px;
  background-color: var(--tl-accent);
  color: var(--tl-fg);
  font-size: 0.7em;
  font-weight: bold;
  // upright, in the label turned upside down
  writing-mode: horizontal-tb;
  transform: rotate(180deg);

  .is--folded & {
    background-color: var(--tl-fg);
    color: var(--tl-accent);
  }
}

// the medias of a day, on staff lines
._timelineView--segments {
  flex: 0 0 auto;
  display: flex;
  height: 100%;
  background-image: repeating-linear-gradient(
    to bottom,
    var(--staff-color) 0 1px,
    transparent 1px var(--staff-step)
  );
  background-position-y: calc(var(--gap) / -2);
}

._timelineView--segment {
  flex: 0 0 auto;
  display: flex;
  height: 100%;

  // room for the marker's label, even without medias after it
  &.has--marker {
    min-width: 11rem;
  }
}

// a marker: a label tilted at mid-height, over the medias that follow it.
// Its own width is taken back (negative margin), but the part keeps room
// for it (.has--marker)
._timelineView--marker {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  width: 25ch;
  height: 100%;
  margin-right: -25ch;
  pointer-events: none;
}

._timelineView--markerLabel {
  display: flex;
  flex-flow: column nowrap;
  align-items: flex-start;
  max-width: 100%;
  padding: 4px 8px;
  background-color: var(--tl-accent);
  color: var(--tl-fg);
  box-shadow: -0.1em 0.2em 1em rgb(0 0 0 / 20%);
  line-height: 1.4;
  cursor: pointer;
  pointer-events: auto;
  transform: rotate(-15deg) translateX(-20px);
  transform-origin: left center;
  transition: transform 0.8s cubic-bezier(0.25, 0.8, 0.25, 1), box-shadow 0.4s;

  &:hover {
    transform: rotate(-15deg) translateX(-20px) scale(1.05);
  }
  &:focus-visible {
    outline: 2px solid var(--tl-fg);
    outline-offset: 2px;
  }
}

._timelineView--markerTime {
  display: flex;
  align-items: center;
  gap: 0.6em;
  font-family: var(--sl-font-mono, monospace);
  font-size: 1.1em;
  font-variant-numeric: tabular-nums;
}

._timelineView--markerDot {
  width: 0.55em;
  height: 0.55em;
  border-radius: 50%;
  background-color: var(--author-color, var(--tl-fg));
}

._timelineView--markerCaption {
  max-width: 22ch;
  font-size: var(--sl-font-size-small, 0.875rem);
  font-style: italic;
  overflow-wrap: anywhere;
}

// filled from top to bottom, then left to right, on squares
._timelineView--medias {
  // rows: gridOf(); each media's span: spanOf()
  display: grid;
  grid-auto-flow: column dense;
  grid-auto-columns: var(--unit);
  align-content: start;
  gap: var(--gap);
  height: 100%;
  margin: 0;
  padding: 0 var(--gap);
  list-style: none;

  // while resizing, the squares show: vertical lines too
  .is--resizing & {
    background-image: repeating-linear-gradient(
      to right,
      var(--rule-color) 0 1px,
      transparent 1px var(--staff-step)
    );
    background-origin: content-box;
    background-clip: content-box;
  }
}

._timelineView--item {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 0;

  // the tile fills its squares
  > ._canvasItem {
    flex: 1 1 auto;
    min-height: 0;
  }

  // its new size was refused: a red outline, and a short shake back
  &.is--failed > ._canvasItem {
    box-shadow: 0 0 0 3px var(--c-rouge, red);
    animation: tl-shake 0.4s ease-in-out;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }
}

// slight movements: medias moving aside, new ones fading in
.tl-tile-move {
  transition: transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
}
.tl-tile-enter-active {
  transition: opacity 0.3s, transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
}
.tl-tile-enter {
  opacity: 0;
  transform: scale(0.96);
}
@media (prefers-reduced-motion: reduce) {
  .tl-tile-move,
  .tl-tile-enter-active {
    transition: none;
  }
}

@keyframes tl-shake {
  20%,
  60% {
    transform: translateX(-4px);
  }
  40%,
  80% {
    transform: translateX(4px);
  }
}

// handles, on hover: pills inside the tile, along the right edge, the
// bottom edge and in the corner. Each one is grabbed anywhere along its
// edge, in a strip as long as the edge (the pill stays at its middle), the
// corner's square above both
._timelineView--handle {
  --pill-long: 24px;
  --pill-short: 5px;
  --strip: 16px;
  --corner: 19px;

  position: absolute;
  z-index: 8;
  display: flex;
  align-items: center;
  justify-content: center;
  // hidden handles let the pointer through: no resizing on touch screens
  opacity: 0;
  pointer-events: none;
  touch-action: none;
  transition: opacity 0.15s;

  &::after {
    content: "";
    width: var(--pill-short);
    height: var(--pill-short);
    border-radius: var(--pill-long);
    background-color: var(--tl-accent);
    box-shadow: 0 0 4px 2px rgb(255 255 255 / 85%);
    transition: transform 0.15s;
  }
  &:hover::after,
  ._timelineView--item.is--resizing &::after {
    transform: scale(1.2);
  }

  @media (hover: hover) {
    ._timelineView--item:hover &,
    ._timelineView--item.is--resizing & {
      opacity: 1;
      pointer-events: auto;
    }
  }

  &.is--right {
    top: 0;
    right: 0;
    bottom: 0;
    width: var(--strip);
    cursor: ew-resize;

    &::after {
      height: var(--pill-long);
    }
  }
  &.is--bottom {
    right: 0;
    bottom: 0;
    left: 0;
    height: var(--strip);
    cursor: ns-resize;

    &::after {
      width: var(--pill-long);
    }
  }
  &.is--corner {
    z-index: 9;
    right: 0;
    bottom: 0;
    width: var(--corner);
    height: var(--corner);
    cursor: nwse-resize;

    &::after {
      width: calc(var(--pill-short) + 3px);
      height: calc(var(--pill-short) + 3px);
    }
  }
}

// empty days: a wave, one half circle a day, up then down
._timelineView--emptyDays {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  height: 100%;
  padding: 0 4px;
}

._timelineView--wave {
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  border: 1px solid transparent;
  border-top-color: var(--rule-color);
  border-left-color: var(--rule-color);
  border-radius: 50%;
  transform: rotate(45deg);

  &:nth-child(2n) {
    transform: rotate(225deg);
  }
}

._timelineView--emptyLabel {
  padding: 0 calc(var(--spacing) / 2);
  color: var(--tl-fg);
  opacity: 0.75;
  font-family: var(--sl-font-mono, monospace);
  font-size: var(--sl-font-size-small, 0.875rem);
  white-space: nowrap;
}

._timelineView--visuallyHidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
