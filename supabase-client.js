import { createClient } from './vendor/supabase-js-2.120.0.min.mjs'

export const supabaseUrl = 'https://svdxmpfbiyqjfyrfyrhx.supabase.co'
const supabasePublishableKey = 'sb_publishable_FvOzAiAmH7gT8fENj8OEeA_u7m1WDFj'
export const supabase = createClient(supabaseUrl, supabasePublishableKey)
