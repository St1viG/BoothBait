import { useCountUp } from '../../hooks/useCountUp.ts'

export interface CountUpProps {
  value: number
  /** Count from here on the first render too. Left out, the first value is shown as it is. */
  from?: number
  /** How the number is written, such as "+120". */
  format?: (value: number) => string
}

/**
 * A number that counts up to its value. Screen readers are given the final number only, not every
 * step on the way.
 */
export function CountUp({ value, from, format = String }: CountUpProps) {
  const shown = useCountUp(value, { from })
  if (shown === value) return <>{format(value)}</>
  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="wood-sr">{format(value)}</span>
    </>
  )
}
