import type { ComponentProps } from 'react'
import '../../assets/ui/theme.css'
import '../../assets/ui/buttons/button.css'
import { classNames } from './classNames.ts'

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: 'primary' | 'secondary' | 'danger'
  /** Stretch to the width of the container. */
  block?: boolean
}

export function Button({ variant = 'primary', block = false, className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={classNames('bb-button', `bb-button--${variant}`, block && 'bb-button--block', className)}
    />
  )
}
