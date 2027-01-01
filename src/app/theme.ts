import { create } from 'zustand'
import { readStorage, writeStorage } from '../utils/storage'

export type Theme = 'light' | 'dark'

// index.html reads the same key before the first paint, so the page never flashes in the wrong colors
export const THEME_KEY = 'sd-playground-theme'

const PAGE_COLOR: Record<Theme, string> = { light: '#d9e4da', dark: '#12211c' }  // --panel, behind the phone's status bar
const device = () => window.matchMedia('(prefers-color-scheme: dark)')

const deviceTheme = (): Theme => (device().matches ? 'dark' : 'light')
function currentTheme(): Theme {
  const chosen = readStorage(THEME_KEY)
  return chosen === 'light' || chosen === 'dark' ? chosen : deviceTheme()
}

export const useTheme = create<{ theme: Theme }>()(() => ({ theme: currentTheme() }))

function show(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAGE_COLOR[theme])
  useTheme.setState({ theme })
}

// Choosing what the device uses anyway goes back to following the device
export function toggleTheme() {
  const next: Theme = useTheme.getState().theme === 'dark' ? 'light' : 'dark'
  writeStorage(THEME_KEY, next === deviceTheme() ? null : next)
  show(next)
}

export function startTheme() {
  show(currentTheme())
  device().addEventListener('change', () => show(currentTheme()))
  window.addEventListener('storage', e => { if (e.key === THEME_KEY || e.key === null) show(currentTheme()) })
}
