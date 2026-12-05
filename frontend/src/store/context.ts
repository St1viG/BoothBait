import { createContext } from 'react'
import type { GameStore } from './gameStore.ts'

export const GameContext = createContext<GameStore | null>(null)
