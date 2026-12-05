import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BossSprite } from './BossSprite.tsx'

describe('BossSprite', () => {
  it('shows the boss name until its sheet has loaded', () => {
    const html = renderToStaticMarkup(<BossSprite bossId="pycharm" name="PyCharm" />)
    expect(html).toBe('<div class="bb-boss bb-boss--text">PyCharm</div>')
  })
})
