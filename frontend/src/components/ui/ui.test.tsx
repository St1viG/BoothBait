import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Button, HealthBar, Icon, iconUrls, Panel } from './index.ts'
import { healthState } from './healthState.ts'

describe('Button', () => {
  it('does not submit a surrounding form unless asked to', () => {
    expect(renderToStaticMarkup(<Button>Attack</Button>)).toContain('type="button"')
    expect(renderToStaticMarkup(<Button type="submit">Register</Button>)).toContain('type="submit"')
  })

  it('applies the variant, block layout and extra classes', () => {
    expect(renderToStaticMarkup(<Button>Go</Button>)).toContain('class="bb-button bb-button--primary"')
    expect(
      renderToStaticMarkup(
        <Button variant="danger" block className="leave">
          Leave
        </Button>,
      ),
    ).toContain('class="bb-button bb-button--danger bb-button--block leave"')
  })

  it('passes native button attributes through', () => {
    const markup = renderToStaticMarkup(
      <Button disabled name="answer">
        42
      </Button>,
    )
    expect(markup).toContain('disabled=""')
    expect(markup).toContain('name="answer"')
    expect(markup).toContain('>42</button>')
  })
})

describe('Panel', () => {
  it('shows a heading only when given one', () => {
    expect(renderToStaticMarkup(<Panel heading="Leaderboard">rows</Panel>)).toBe(
      '<section class="bb-panel"><h2 class="bb-panel__heading">Leaderboard</h2>rows</section>',
    )
    expect(renderToStaticMarkup(<Panel>rows</Panel>)).toBe('<section class="bb-panel">rows</section>')
  })
})

describe('healthState', () => {
  it.each([
    ['full', 100, 100, { current: 100, max: 100, percent: 100, level: 'ok' }],
    ['partial, with a maximum other than 100', 150, 200, { current: 150, max: 200, percent: 75, level: 'ok' }],
    ['just above the warning', 26, 100, { current: 26, max: 100, percent: 26, level: 'ok' }],
    ['low', 25, 100, { current: 25, max: 100, percent: 25, level: 'low' }],
    ['empty', 0, 100, { current: 0, max: 100, percent: 0, level: 'empty' }],
    ['overkill damage', -30, 100, { current: 0, max: 100, percent: 0, level: 'empty' }],
    ['more than the maximum', 130, 100, { current: 100, max: 100, percent: 100, level: 'ok' }],
    ['no maximum yet', 50, 0, { current: 0, max: 0, percent: 0, level: 'empty' }],
    ['values that are not numbers', NaN, NaN, { current: 0, max: 0, percent: 0, level: 'empty' }],
  ])('handles %s', (_, value, max, expected) => {
    expect(healthState(value, max)).toEqual(expected)
  })
})

describe('HealthBar', () => {
  it('exposes the health as a labelled meter', () => {
    const markup = renderToStaticMarkup(<HealthBar label="CLion" value={60} max={120} side="boss" />)
    expect(markup).toContain('role="meter" aria-label="CLion" aria-valuemin="0" aria-valuemax="120" aria-valuenow="60"')
    expect(markup).toContain('bb-health--boss')
    expect(markup).toContain('style="width:50%"')
  })

  it('never reads 0 while any health is left', () => {
    const markup = renderToStaticMarkup(<HealthBar label="You" value={0.4} max={100} />)
    expect(markup).toContain('aria-valuenow="1"')
    expect(markup).toContain('data-level="low"')
  })
})

describe('Icon', () => {
  it('is hidden from screen readers when it only decorates', () => {
    const markup = renderToStaticMarkup(<Icon name="flag" />)
    expect(markup).toContain('aria-hidden="true"')
    expect(markup).not.toContain('role=')
  })

  it('is announced when it carries meaning', () => {
    const markup = renderToStaticMarkup(<Icon name="skull" label="Died" size={32} />)
    expect(markup).toContain('role="img" aria-label="Died"')
    expect(markup).not.toContain('aria-hidden')
    expect(markup).toContain('width:32px;height:32px')
  })

  it('masks itself with the file of that name', () => {
    expect(iconUrls.heart).toBeTruthy()
    const markup = renderToStaticMarkup(<Icon name="heart" />)
    expect(markup).toContain('mask-image:url(&quot;')
  })
})
