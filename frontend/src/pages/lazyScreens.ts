import { lazy } from 'react'
import { loadBattleChunk, loadCampChunk, loadProfileChunk, loadResultChunk, loadScannerChunk } from '../lib/screenChunks.ts'

// The screens that are not part of the first download; see `lib/screenChunks.ts`.
export const BattleScreen = lazy(() => loadBattleChunk().then((module) => ({ default: module.BattleScreen })))
export const ResultScreen = lazy(() => loadResultChunk().then((module) => ({ default: module.ResultScreen })))
export const EmailScreen = lazy(() => loadProfileChunk().then((module) => ({ default: module.EmailScreen })))
export const SaveScreen = lazy(() => loadProfileChunk().then((module) => ({ default: module.SaveScreen })))
export const CampScreen = lazy(() => loadCampChunk().then((module) => ({ default: module.CampScreen })))
export const ScannerScreen = lazy(() => loadScannerChunk().then((module) => ({ default: module.ScannerScreen })))
