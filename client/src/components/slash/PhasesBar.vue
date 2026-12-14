<template>
  <!-- The project's phases as a mini timeline, under the folder's timeline:
  each phase as long as it lasts, a mark per document, today. A click on a
  phase shows only its documents (shift-click: from one phase to another);
  dragging along the bar shows those between any two dates. -->
  <div class="_phasesBar" :class="{ 'is--filtered': !!value }">
    <div class="_phasesBar--head">
      <strong class="_phasesBar--title">{{ $t("project_phases") }}</strong>
      <template v-if="value">
        <span class="_phasesBar--summary">
          {{ formatDay(value.start) }} → {{ formatDay(value.end) }}
          ·
          {{ $tc("documents_count", count_in_range, { count: count_in_range }) }}
        </span>
        <button
          type="button"
          class="_phasesBar--clear"
          @click="$emit('input', null)"
        >
          <b-icon icon="x" />
          {{ $t("show_all") }}
        </button>
      </template>
      <span v-else class="_phasesBar--hint">{{ $t("phases_hint") }}</span>
    </div>

    <div
      ref="track"
      class="_phasesBar--track"
      :class="{ 'is--brushing': !!brush }"
      @pointerdown="onPointerDown"
    >
      <button
        v-for="phase in phases"
        :key="phase.key"
        type="button"
        class="_phasesBar--phase"
        :class="{ 'is--active': isActive(phase) }"
        :style="placeOf(phase.start, phase.end)"
        :title="phaseTitle(phase)"
        @click="onPhaseClick(phase, $event)"
      >
        <span class="_phasesBar--label">{{ phase.label }}</span>
        <span v-if="counts[phase.key]" class="_phasesBar--count">
          {{ counts[phase.key] }}
        </span>
      </button>

      <!-- the range shown, when it isn't exactly some phases -->
      <div
        v-if="shown_range && !range_is_phases"
        class="_phasesBar--range"
        :style="placeOf(shown_range.start, shown_range.end)"
      />

      <div
        v-if="today_ratio !== null"
        class="_phasesBar--today"
        :style="{ left: `${today_ratio * 100}%` }"
        :title="$t('today')"
      />
    </div>

    <!-- a mark per document, and the years -->
    <div class="_phasesBar--ticks" aria-hidden="true">
      <span
        v-for="(tick, index) in ticks"
        :key="index"
        class="_phasesBar--tick"
        :class="{ 'is--out': tick.out }"
        :style="{ left: `${tick.ratio * 100}%` }"
      />
      <span
        v-for="year in years"
        :key="`y-${year.label}`"
        class="_phasesBar--year"
        :style="{ left: `${year.ratio * 100}%` }"
      >
        {{ year.label }}
      </span>
    </div>
  </div>
</template>

<script>
import { slash_phases } from "@/config/slash_phases.js";
import {
  inRange,
  phasesSpan,
  phasesWithTimes,
  rangeOfPhases,
  ratioIn,
} from "@/utils/phases.js";
import { timeOf } from "@/utils/timelineMedias.js";

const DAY_MS = 24 * 60 * 60 * 1000;
// a pointer moving more than this, pressed, drags a range
const DRAG_PX = 4;

export default {
  props: {
    // the range shown: { start, end } in ms, or null for everything
    value: { type: Object, default: null },
    // the folder's documents, whatever the range
    files: { type: Array, default: () => [] },
  },
  data() {
    return {
      // a range being dragged: { start, end }
      brush: null,
    };
  },
  computed: {
    phases() {
      return phasesWithTimes(slash_phases);
    },
    span() {
      return phasesSpan(this.phases);
    },
    shown_range() {
      return this.brush || this.value;
    },
    // the range is one phase, or runs from one phase's start to another's
    // end
    range_is_phases() {
      const range = this.shown_range;
      if (!range) return false;
      return (
        this.phases.some((p) => p.start === range.start) &&
        this.phases.some((p) => p.end === range.end)
      );
    },
    counts() {
      const counts = {};
      for (const phase of this.phases)
        counts[phase.key] = inRange(this.files, phase).length;
      return counts;
    },
    count_in_range() {
      return inRange(this.files, this.value).length;
    },
    ticks() {
      if (!this.span) return [];
      return this.files
        .map(timeOf)
        .filter((time) => !isNaN(time))
        .map((time) => ({
          ratio: ratioIn(this.span, time),
          out: time < this.span.start || time > this.span.end,
        }));
    },
    years() {
      if (!this.span) return [];
      const years = [];
      const first = new Date(this.span.start).getFullYear() + 1;
      const last = new Date(this.span.end).getFullYear();
      for (let y = first; y <= last; y++)
        years.push({
          label: y,
          ratio: ratioIn(this.span, new Date(y, 0, 1).getTime()),
        });
      return years;
    },
    today_ratio() {
      const now = Date.now();
      if (!this.span || now < this.span.start || now > this.span.end)
        return null;
      return ratioIn(this.span, now);
    },
  },
  beforeDestroy() {
    this.stopListening();
  },
  methods: {
    placeOf(start, end) {
      const left = ratioIn(this.span, start);
      const right = ratioIn(this.span, end);
      return {
        left: `${left * 100}%`,
        width: `${Math.max(0, right - left) * 100}%`,
      };
    },
    isActive(phase) {
      const range = this.shown_range;
      return !!range && phase.start >= range.start && phase.end <= range.end;
    },
    formatDay(time) {
      return new Date(time).toLocaleDateString(this.$i18n?.locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    },
    phaseTitle(phase) {
      const count = this.counts[phase.key] || 0;
      return `${phase.label}\n${this.formatDay(phase.start)} → ${this.formatDay(
        phase.end
      )}\n${this.$tc("documents_count", count, { count })}`;
    },
    // one phase; shift (or ⌘) extends the range to it; its own range again
    // shows everything
    onPhaseClick(phase, event) {
      if (this.just_dragged) {
        this.just_dragged = false;
        return;
      }
      const phase_range = rangeOfPhases([phase]);
      if ((event.shiftKey || event.metaKey) && this.value) {
        this.$emit("input", {
          start: Math.min(this.value.start, phase.start),
          end: Math.max(this.value.end, phase.end),
        });
        return;
      }
      const same =
        this.value &&
        this.value.start === phase_range.start &&
        this.value.end === phase_range.end;
      this.$emit("input", same ? null : phase_range);
    },

    /* DRAGGING A RANGE */

    // a time from a pointer's place along the track, at the day's start
    timeAt(client_x) {
      const rect = this.$refs.track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (client_x - rect.left) / rect.width));
      const time = this.span.start + ratio * (this.span.end - this.span.start);
      const day = new Date(time);
      day.setHours(0, 0, 0, 0);
      return day.getTime();
    },
    onPointerDown(event) {
      if (!this.span || event.button !== 0) return;
      this.press = { x: event.clientX, id: event.pointerId };
      this.just_dragged = false;
      window.addEventListener("pointermove", this.onPointerMove);
      window.addEventListener("pointerup", this.onPointerUp);
      window.addEventListener("pointercancel", this.onPointerUp);
    },
    onPointerMove(event) {
      if (!this.press) return;
      if (!this.brush && Math.abs(event.clientX - this.press.x) < DRAG_PX)
        return;
      const a = this.timeAt(this.press.x);
      const b = this.timeAt(event.clientX);
      this.brush = {
        start: Math.min(a, b),
        // the last day included
        end: Math.max(a, b) + DAY_MS - 1,
      };
    },
    onPointerUp() {
      if (this.brush) {
        this.$emit("input", this.brush);
        // the click that ends the drag doesn't pick a phase
        this.just_dragged = true;
        setTimeout(() => (this.just_dragged = false), 0);
      }
      this.brush = null;
      this.press = null;
      this.stopListening();
    },
    stopListening() {
      window.removeEventListener("pointermove", this.onPointerMove);
      window.removeEventListener("pointerup", this.onPointerUp);
      window.removeEventListener("pointercancel", this.onPointerUp);
    },
  },
};
</script>

<style lang="scss" scoped>
._phasesBar {
  --pb-fg: var(--c-slash-burgundy, var(--c-rouge));
  --pb-bg: var(--c-slash-mint, #e5ffdb);
  --pb-blue: var(--c-slash-blue, var(--c-bleuvert));

  position: absolute;
  left: var(--fixed-ui-margins);
  // room for the + button, bottom right
  right: calc(var(--fixed-ui-margins) + 64px + var(--spacing));
  bottom: var(--fixed-ui-margins);
  z-index: 900;
  padding: calc(var(--spacing) / 2) calc(var(--spacing) * 0.75)
    calc(var(--spacing) / 4);
  background: var(--pb-bg);
  color: var(--pb-fg);
  box-shadow: 0 4px 18px color-mix(in srgb, black 18%, transparent);
  user-select: none;
}

._phasesBar--head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: calc(var(--spacing) / 2);
  margin-bottom: calc(var(--spacing) / 3);
  font-size: var(--sl-font-size-small, 0.875rem);
  line-height: 1.3;
}

._phasesBar--title {
  font-family: var(--sl-font-mono, monospace);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

._phasesBar--hint {
  opacity: 0.7;
}

._phasesBar--summary {
  font-weight: 600;
}

._phasesBar--clear {
  display: inline-flex;
  align-items: center;
  margin-left: auto;
  padding: 0 0.4rem 0 0.15rem;
  border: 1px solid currentColor;
  border-radius: 0;
  background: transparent;
  color: inherit;
  font-size: inherit;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--pb-fg);
    color: var(--pb-bg);
  }
}

._phasesBar--track {
  position: relative;
  height: 1.75rem;
  background: color-mix(in srgb, var(--pb-blue) 12%, transparent);
  cursor: crosshair;
  touch-action: pan-y;

  &.is--brushing {
    cursor: ew-resize;
  }
}

._phasesBar--phase {
  position: absolute;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  min-width: 4px;
  padding: 0 4px;
  overflow: hidden;
  border: none;
  border-right: 1px solid var(--pb-bg);
  border-radius: 0;
  background: color-mix(in srgb, var(--pb-blue) 55%, transparent);
  color: white;
  font-size: var(--sl-font-size-x-small, 0.75rem);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s, opacity 0.15s;

  &:hover,
  &:focus-visible {
    background: var(--pb-blue);
  }

  // a range is shown: its phases stand out, the others fade
  .is--filtered & {
    opacity: 0.45;
  }
  &.is--active,
  .is--filtered &.is--active {
    background: var(--pb-fg);
    opacity: 1;
  }
}

._phasesBar--label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

._phasesBar--count {
  flex: 0 0 auto;
  font-family: var(--sl-font-mono, monospace);
  opacity: 0.85;
}

// a range between any two dates
._phasesBar--range {
  position: absolute;
  top: -3px;
  bottom: -3px;
  border: 2px solid var(--pb-fg);
  background: color-mix(in srgb, var(--pb-fg) 18%, transparent);
  pointer-events: none;
}

._phasesBar--today {
  position: absolute;
  top: -4px;
  bottom: -4px;
  width: 2px;
  margin-left: -1px;
  background: var(--pb-fg);
  pointer-events: none;

  &::before {
    content: "";
    position: absolute;
    top: -3px;
    left: -3px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--pb-fg);
  }
}

._phasesBar--ticks {
  position: relative;
  height: 1.5rem;
}

._phasesBar--tick {
  position: absolute;
  top: 2px;
  width: 1px;
  height: 6px;
  background: var(--pb-fg);
  opacity: 0.6;

  // outside the project's phases: at the ends, fainter
  &.is--out {
    opacity: 0.2;
  }
}

._phasesBar--year {
  position: absolute;
  top: 0.5rem;
  padding-left: 3px;
  border-left: 1px solid currentColor;
  font-family: var(--sl-font-mono, monospace);
  font-size: var(--sl-font-size-x-small, 0.75rem);
  line-height: 1rem;
  opacity: 0.7;
}
</style>
