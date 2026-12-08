export async function verifyRecaptchaToken(
  token: string,
  remoteIp?: string | null
): Promise<{ ok: boolean; error?: string }> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    return { ok: false, error: "RECAPTCHA_SECRET_KEY is not configured." };
  }

  const trimmed = token.trim();
  if (!trimmed) {
    return { ok: false, error: "Missing reCAPTCHA token." };
  }

  try {
    const params = new URLSearchParams({
      secret,
      response: trimmed,
    });
    if (remoteIp) {
      params.set("remoteip", remoteIp);
    }

    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    if (!res.ok) {
      return { ok: false, error: `reCAPTCHA verify failed (${res.status}).` };
    }

    const data = (await res.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };

    if (!data.success) {
      return {
        ok: false,
        error: data["error-codes"]?.join(", ") || "reCAPTCHA verification failed.",
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "reCAPTCHA verification error.",
    };
  }
}
