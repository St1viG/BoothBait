import { useRef, useState } from 'react'
import '../../assets/ui/preview/preview.css'
import { EFFECT_NAMES, type EffectName, ParticleCanvas, type ParticleCanvasHandle } from '../particles/index.ts'
import { Button, HealthBar, Icon, type IconName, iconUrls, Panel } from '../ui/index.ts'

const MAX_HEALTH = 100
const HIT = 18

/** Every piece of the kit on one page, for building and restyling it. Not part of the game. */
export function KitPreview() {
  const particles = useRef<ParticleCanvasHandle>(null)
  const [boss, setBoss] = useState(MAX_HEALTH)
  const [player, setPlayer] = useState(MAX_HEALTH)

  return (
    <main className="bb-root kit">
      <h1>BoothBait UI kit</h1>

      <Panel heading="Fight">
        <div className="kit-stage">
          <HealthBar label="CLion" value={boss} max={MAX_HEALTH} side="boss" />
          <HealthBar label="You" value={player} max={MAX_HEALTH} />
          <ParticleCanvas ref={particles} />
        </div>
        <div className="kit-row">
          <Button
            onClick={() => {
              setBoss((health) => health - HIT)
              particles.current?.burst('hit')
            }}
          >
            <Icon name="sword" /> Hit boss
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setPlayer((health) => health - HIT)
              particles.current?.burst('damage')
            }}
          >
            <Icon name="heart" /> Take damage
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setBoss(MAX_HEALTH)
              setPlayer(MAX_HEALTH)
            }}
          >
            Reset
          </Button>
        </div>
      </Panel>

      <Panel heading="Particles">
        <EffectStage />
      </Panel>

      <Panel heading="Buttons">
        <div className="kit-row">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="danger">
            <Icon name="leave" /> Leave fight
          </Button>
          <Button disabled>Disabled</Button>
        </div>
        <Button variant="secondary" block>
          Full width answer
        </Button>
      </Panel>

      <Panel heading="Icons">
        <ul className="kit-icons">
          {(Object.keys(iconUrls) as IconName[]).map((name) => (
            <li key={name}>
              <Icon name={name} size={32} />
              {name}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel heading="Fonts">
        <p className="kit-display">Pixelify Sans: Ana captured the PyCharm flag! 0123456789</p>
        <p>JetBrains Mono: for (i := 0; i != n; i++) {'{ }'} =&gt; 0O1lI</p>
        <p className="kit-display">Čćšžđ ЂЉЊЋЏ</p>
        <p>Čćšžđ ЂЉЊЋЏ</p>
      </Panel>
    </main>
  )
}

function EffectStage() {
  const particles = useRef<ParticleCanvasHandle>(null)
  const [effect, setEffect] = useState<EffectName>('capture')

  return (
    <>
      <div className="kit-row">
        {EFFECT_NAMES.map((name) => (
          <Button
            key={name}
            variant={name === effect ? 'primary' : 'secondary'}
            onClick={() => {
              setEffect(name)
              particles.current?.burst(name)
            }}
          >
            {name}
          </Button>
        ))}
      </div>
      <div
        className="kit-stage kit-stage--tall"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          particles.current?.burst(effect, event.clientX - box.left, event.clientY - box.top)
        }}
      >
        <p>Click here to play “{effect}”.</p>
        <ParticleCanvas ref={particles} />
      </div>
    </>
  )
}
