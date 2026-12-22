
const SUPABASE_URL = "https://tckddlfnniceazkodvtd.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_bSdtqOvZ56kWsdOnUzuxbg_VTHgR6cd";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log("Supabase client initialised");