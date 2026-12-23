import { NextResponse } from "next/server";

interface VerifyRequestBody {
  licenseKey?: string;
  instanceName?: string;
}

function maskKey(key: string): string {
  const clean = key.trim();
  if (clean.length <= 8) return "****";
  return `${clean.slice(0, 4)}-****-${clean.slice(-4)}`;
}

async function verifyWithLemonSqueezy(licenseKey: string, instanceName: string) {
  const res = await fetch("https://api.lemonsqueezy.com/v1/licenses/validate", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      license_key: licenseKey,
      instance_name: instanceName,
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  if (data?.valid) {
    return {
      valid: true,
      provider: "lemonsqueezy",
      message: "License Key Lemon Squeezy aktif (Lifetime Pro).",
    };
  }
  return {
    valid: false,
    provider: "lemonsqueezy",
    message: data?.error || "License Key tidak valid atau sudah melewati batas perangkat.",
  };
}

async function verifyWithMayar(licenseKey: string, apiKey: string, productId?: string) {
  const res = await fetch("https://api.mayar.id/saas/v1/license/verify", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      licenseCode: licenseKey,
      ...(productId ? { productId } : {}),
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  const isActive = Boolean(data?.isLicenseActive || data?.data?.isActive || data?.statusCode === 200 && data?.data?.status === "ACTIVE");
  if (isActive) {
    return {
      valid: true,
      provider: "mayar",
      message: "License Key Mayar.id aktif (Lifetime Pro).",
    };
  }
  return {
    valid: false,
    provider: "mayar",
    message: data?.messages || "License Key Mayar.id tidak valid atau tidak aktif.",
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as VerifyRequestBody;
    const rawKey = (body.licenseKey || "").trim();
    const instanceName = (body.instanceName || "web-browser").slice(0, 64);

    if (!rawKey || rawKey.length < 6) {
      return NextResponse.json(
        {
          valid: false,
          plan: "free",
          message: "Masukkan License Key yang valid (minimal 6 karakter).",
        },
        { status: 400 }
      );
    }

    const normalizedKey = rawKey.toUpperCase();

    // 1. Check custom manual keys configured in Vercel env (comma-separated)
    const configuredKeys = (process.env.PRO_LICENSE_KEYS || "")
      .split(",")
      .map((k) => k.trim().toUpperCase())
      .filter(Boolean);

    // Built-in demo key is ONLY active in local dev unless explicitly enabled via env
    const allowDemoKey =
      process.env.ALLOW_DEMO_PRO_KEY === "true" ||
      (process.env.NODE_ENV !== "production" &&
        process.env.ALLOW_DEMO_PRO_KEY !== "false");
    if (
      configuredKeys.includes(normalizedKey) ||
      (allowDemoKey && normalizedKey === "IGTR-DEMO-PRO-2026")
    ) {
      return NextResponse.json({
        valid: true,
        plan: "pro",
        provider: normalizedKey === "IGTR-DEMO-PRO-2026" ? "demo" : "manual",
        maskedKey: maskKey(normalizedKey),
        message: "License Key berhasil diverifikasi. Akses Lifetime Pro aktif!",
      });
    }

    // 2. Check Mayar.id if configured
    if (process.env.MAYAR_API_KEY) {
      const mayarResult = await verifyWithMayar(
        rawKey,
        process.env.MAYAR_API_KEY,
        process.env.MAYAR_PRODUCT_ID
      );
      if (mayarResult) {
        return NextResponse.json({
          ...mayarResult,
          plan: mayarResult.valid ? "pro" : "free",
          maskedKey: mayarResult.valid ? maskKey(rawKey) : undefined,
        });
      }
    }

    // 3. Check Lemon Squeezy if configured
    if (process.env.LEMONSQUEEZY_ENABLED === "true") {
      const lsResult = await verifyWithLemonSqueezy(rawKey, instanceName);
      if (lsResult) {
        return NextResponse.json({
          ...lsResult,
          plan: lsResult.valid ? "pro" : "free",
          maskedKey: lsResult.valid ? maskKey(rawKey) : undefined,
        });
      }
    }

    return NextResponse.json(
      {
        valid: false,
        plan: "free",
        message:
          "License Key tidak ditemukan. Pastikan kode ditulis persis seperti di email/WhatsApp pembelian.",
      },
      { status: 404 }
    );
  } catch {
    return NextResponse.json(
      {
        valid: false,
        plan: "free",
        message: "Gagal memverifikasi License Key. Coba lagi beberapa saat.",
      },
      { status: 500 }
    );
  }
}
