import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export const supabaseUrl = 'https://svdxmpfbiyqjfyrfyrhx.supabase.co'
const supabasePublishableKey = 'sb_publishable_FvOzAiAmH7gT8fENj8OEeA_u7m1WDFj'
export const supabase = createClient(supabaseUrl, supabasePublishableKey)
