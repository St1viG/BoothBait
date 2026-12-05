import '../../assets/ui/theme.css'
import '../../assets/ui/icons/icon.css'
import { classNames } from './classNames.ts'
import { type IconName, iconUrls } from './icons.ts'

export interface IconProps {
  name: IconName
  /** What the icon means, for screen readers. Leave out when text beside it already says so. */
  label?: string
  size?: number
  className?: string
}

export function Icon({ name, label, size = 24, className }: IconProps) {
  // Quoted because Vite inlines small SVGs as data URLs.
  const mask = `url("${iconUrls[name]}")`

  return (
    <span
      className={classNames('bb-icon', className)}
      style={{ width: size, height: size, maskImage: mask, WebkitMaskImage: mask }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  )
}
