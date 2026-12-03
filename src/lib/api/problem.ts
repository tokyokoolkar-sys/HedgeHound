// Helpers for the Modul 8 JSON API (src/app/api/v1). Every error body is RFC 9457 Problem Details.
import { z } from "zod";
import { skemaId } from "@/lib/schemas/paper-ticket";

export function problem(status: number, title: string, extra: Record<string, unknown> = {}) {
  return Response.json(
    { type: "about:blank", title, status, ...extra },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

// 422: the JSON parsed, but the content failed the schema.
export function galatValidasi(error: z.ZodError) {
  const { formErrors, fieldErrors } = z.flattenError(error);
  return problem(422, "Unprocessable Content", {
    detail: formErrors[0] ?? "Data tidak lolos validasi.",
    errors: fieldErrors,
  });
}

// 400: the body is not JSON. The body is never echoed back.
export async function bacaJson(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; res: Response }> {
  try {
    return { ok: true, data: await request.json() };
  } catch {
    return {
      ok: false,
      res: problem(400, "Bad Request", { detail: "Body harus JSON yang valid." }),
    };
  }
}

// Reads the path id. Returns null when it does not match skemaId; the caller answers 400.
export async function bacaId(params: Promise<{ id: string }>): Promise<string | null> {
  const hasil = skemaId.safeParse((await params).id);
  return hasil.success ? hasil.data : null;
}

export function idTidakSah() {
  return problem(400, "Bad Request", { detail: "id tidak valid." });
}

export function tidakAda(id: string) {
  return problem(404, "Not Found", { detail: `Tiket ${id} tidak ditemukan.` });
}

// Prisma errors carry a `code`. Checked by duck typing, as src/app/den/paper/actions.ts does for P2003.
export function kodePrisma(error: unknown): string | undefined {
  return typeof error === "object" && error !== null
    ? (error as { code?: string }).code
    : undefined;
}
