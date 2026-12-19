// دليل الدواء — public settings only (no secret). Reading a prescription posts the photo to the Edge Function
// `rx-read` (the Gemini key lives there, never here).
export const SUPABASE_URL = "https://jdyjgwotsayajmvnrqip.supabase.co";
export const RX_URL = `${SUPABASE_URL}/functions/v1/rx-read`;
