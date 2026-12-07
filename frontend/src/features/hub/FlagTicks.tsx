import './flagTicks.css'
import type { FlagTick } from './flagTicks.ts'

/** The "+N" rising beside one spot's flag, one for each gain still showing. */
export function FlagTicks({ ticks, poiId }: { ticks: FlagTick[]; poiId: string }) {
  return ticks
    .filter((tick) => tick.poiId === poiId)
    .map((tick) => (
      <span key={tick.key} className="flag-tick" aria-hidden="true">
        +{tick.points}
      </span>
    ))
}
