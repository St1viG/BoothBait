import { Logo, logoForBoss } from '../../components/logo/index.ts'
import type { PlayerStats, POI } from '../../types/index.ts'
import { BossHead } from './BossHead.tsx'
import { shelves, type Trophy, trophies } from './campView.ts'

/** Where each mount is cut from the plank texture, so no two look the same. */
const MOUNT_WOOD = ['-30px -40px', '-200px -150px', '-380px -10px', '-90px -200px', '-470px -120px', '-300px -60px']

function Mount({ trophy, index }: { trophy: Trophy; index: number }) {
  const label = trophy.slain > 0 ? `${trophy.name} head, slain ${trophy.slain} ${trophy.slain === 1 ? 'time' : 'times'}` : trophy.fought ? `${trophy.name}, faced but not slain yet` : 'Empty mount, boss not yet faced'
  return (
    <li className="camp-trophy" data-state={trophy.slain > 0 ? 'slain' : trophy.fought ? 'faced' : 'unknown'}>
      <div className="wood-plank camp-trophy__shield" role="img" aria-label={label} style={{ backgroundPosition: MOUNT_WOOD[index % MOUNT_WOOD.length] }}>
        <div className="camp-trophy__mount">
          {trophy.fought ? (
            <BossHead bossId={trophy.bossId} size={132} x={-28} y={-12} dark={trophy.slain === 0} />
          ) : (
            <svg className="camp-trophy__unknown" width="30" height="36" viewBox="0 0 10 12" shapeRendering="crispEdges" aria-hidden="true">
              <path d="M1 0h1v1H1zM8 0h1v1H8zM1 1h2v1H1zM7 1h2v1H7zM2 2h6v1H2zM1 3h8v3H1zM2 6h6v1H2zM1 7h8v1H1zM0 8h10v2H0zM0 10h2v1H0zM3 10h4v2H3zM8 10h2v1H8z" />
            </svg>
          )}
          {trophy.fought && logoForBoss(trophy.bossId) && <Logo kind={logoForBoss(trophy.bossId)!} material="engraved" size={20} className="camp-trophy__logo" />}
        </div>
      </div>
      {trophy.slain > 0 && (
        <span className="wood-seal camp-trophy__count" aria-hidden="true">
          x{trophy.slain}
        </span>
      )}
      <span className="camp-trophy__plate">{trophy.fought ? trophy.name : '???'}</span>
    </li>
  )
}

/** The trophy shelf: a mounted head for each boss slain, a shadow for each met, an empty mount for the rest. */
export function TrophyShelf({ pois, stats }: { pois: POI[] | null; stats: PlayerStats }) {
  const all = trophies(pois, stats)
  const taken = all.filter((trophy) => trophy.slain > 0).length
  return (
    <section className="wood-board wood-pop camp-shelf" aria-labelledby="camp-shelf">
      <div className="camp-shelf__head">
        <h2 className="wood-hd" id="camp-shelf">
          Trophy shelf
        </h2>
        <span className="wood-lbl">
          {taken} / {all.length} heads
        </span>
      </div>
      {all.length === 0 ? (
        <p className="camp-shelf__empty">{pois ? 'No bosses in the dungeons yet.' : 'Loading the dungeons…'}</p>
      ) : (
        shelves(all).map((row, shelf) => (
          <div className="camp-shelf__row" key={shelf}>
            <ul className="camp-shelf__mounts">
              {row.map((trophy, at) => (
                <Mount trophy={trophy} index={shelf * 3 + at} key={trophy.bossId} />
              ))}
            </ul>
            <div className="wood-plank camp-shelf__plank" aria-hidden="true" style={{ backgroundPosition: shelf % 2 ? '-260px -200px' : '-80px -40px' }} />
          </div>
        ))
      )}
    </section>
  )
}
