export default function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  const projectUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (!projectUrl || !publishableKey) {
    response.status(503).json({ error: "Supabase environment variables are not configured." });
    return;
  }

  let url;
  try {
    url = new URL(projectUrl);
  } catch {
    response.status(500).json({ error: "Supabase public configuration is invalid." });
    return;
  }

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !isPublishableKey(publishableKey)
  ) {
    response.status(500).json({ error: "Supabase URL configuration is invalid." });
    return;
  }

  response.status(200).json({
    supabaseUrl: url.origin,
    supabaseAnonKey: publishableKey,
  });
}

function isPublishableKey(key) {
  if (key.startsWith("sb_publishable_")) return true;
  if (key.startsWith("sb_secret_")) return false;

  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return claims.role === "anon";
  } catch {
    return false;
  }
}
