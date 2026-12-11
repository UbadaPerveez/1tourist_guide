// @ts-nocheck
import { createClient } from "jsr:@supabase/supabase-js@2";
import { EdgeTTS } from "npm:node-edge-tts";

const allowedOrigins = [
  "http://localhost:5173",
  "https://tourist-guide-rust.vercel.app",
];

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const corsHeaders = {
    "Access-Control-Allow-Origin": allowedOrigins.includes(origin) ? origin : allowedOrigins[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (!allowedOrigins.includes(origin)) {
    return new Response(JSON.stringify({ error: "Unauthorized origin" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { placeId, script } = await req.json();

    if (!placeId || !script || script.length > 3000) {
      return new Response(JSON.stringify({ error: "Invalid placeId or script" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fileName = `${placeId}.mp3`;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. Check if audio is already saved
    const { data: existing } = await supabase.storage
      .from("destination-audio")
      .list("", { search: fileName });

    if (existing && existing.length > 0) {
      const { data } = supabase.storage.from("destination-audio").getPublicUrl(fileName);
      return new Response(JSON.stringify({ audioUrl: data.publicUrl }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Generate male voice automatically (0 MB local memory, ₹0 cost)
    const tts = new EdgeTTS({ voice: "en-IN-PrabhatNeural", rate: "+5%", timeout: 60000 });
    const tempPath = `/tmp/${fileName}`;
    await tts.ttsPromise(script, tempPath);
    const audioFile = await Deno.readFile(tempPath);

    // 3. Upload MP3 to your Supabase bucket for all future users
    await supabase.storage
      .from("destination-audio")
      .upload(fileName, audioFile, { contentType: "audio/mpeg", upsert: true });

    const { data } = supabase.storage.from("destination-audio").getPublicUrl(fileName);
    return new Response(JSON.stringify({ audioUrl: data.publicUrl }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
