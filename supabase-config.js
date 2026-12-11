const SUPABASE_URL = "https://yweurzwbehwfwacqaifx.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_nBhLLlEexrZjDOWxac9luw_4iDQPafz";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
window.MY_STUDENT_SUPABASE_URL = SUPABASE_URL;

window.MY_STUDENT_SUPABASE_KEY = SUPABASE_PUBLISHABLE_KEY;