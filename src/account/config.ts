// Both values are public by design: the database rules decide what a visitor may touch.
// Without them the site runs exactly the same, minus the sign-in button.
export const SUPABASE_URL: string | undefined = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, '')
export const SUPABASE_KEY: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const accountsEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY)
