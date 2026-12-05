import type { ComponentProps, ReactNode } from 'react'
import '../../assets/ui/theme.css'
import '../../assets/ui/panels/panel.css'
import { classNames } from './classNames.ts'

export interface PanelProps extends ComponentProps<'section'> {
  heading?: ReactNode
}

export function Panel({ heading, className, children, ...props }: PanelProps) {
  return (
    <section {...props} className={classNames('bb-panel', className)}>
      {heading && <h2 className="bb-panel__heading">{heading}</h2>}
      {children}
    </section>
  )
}
