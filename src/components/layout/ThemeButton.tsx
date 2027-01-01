import { toggleTheme, useTheme } from '../../app/theme'

export function ThemeButton() {
  const dark = useTheme(s => s.theme === 'dark')
  return (
    <button onClick={toggleTheme} aria-label={dark ? 'Use light colors' : 'Use dark colors'} title={dark ? 'Light' : 'Dark'} className="w-9 h-9 grid place-items-center rounded-md text-ink-2 hover:text-ink hover:bg-hover">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {dark
          ? <><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></>
          : <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z" />}
      </svg>
    </button>
  )
}
