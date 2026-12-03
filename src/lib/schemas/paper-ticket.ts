// Zod 4 schema for the Den's paper-trade ticket form (Phase 0, paper only).
// Mirrors the validation rules table in docs/redesign/notes/paper-ticket-validation.md.
// This is the SERVER-SIDE gate; the HTML `required` attribute is UX only.
import { z } from "zod";

// Field rules shared by the form and the JSON API (Modul 8).
export const paperTicketBaseSchema = z.object({
  // Coin ticker, e.g. BTC, ETH. Uppercase letters/digits, 2-8 chars.
  symbol: z
    .string({ message: "Symbol is required." })
    .trim()
    .min(2, "Symbol is required and must be at least 2 characters.")
    .max(8, "Symbol must be 8 characters or fewer.")
    .regex(/^[A-Z0-9]+$/, "Symbol must be uppercase letters/digits only (e.g. BTC)."),

  // Direction of the paper position.
  side: z.enum(["long", "short"], {
    message: "Pick a side: long or short.",
  }),

  // Paper notional in USD.
  notionalUsd: z
    .number({ message: "Notional must be a number." })
    .min(1, "Notional must be at least $1.")
    .max(10000, "Notional must be $10,000 or less (Phase 0 cap).")
    .refine((v) => Number.isFinite(v), "Notional must be a finite number."),

  // Phase 0 leverage cap: 1x or 2x (1.5x allowed as midpoint).
  leverage: z
    .number({ message: "Leverage is required." })
    .min(1, "Leverage must be at least 1×.")
    .max(2, "Leverage must be 2× or less (Phase 0 cap).")
    .refine((v) => v === 1 || v === 1.5 || v === 2, "Leverage must be 1×, 1.5×, or 2×."),

  // Hold window in hours; must be a multiple of 8, between 8 and 168.
  holdHours: z
    .number({ message: "Hold window is required." })
    .min(8, "Hold must be at least 8 hours.")
    .max(168, "Hold must be 168 hours (7 days) or fewer.")
    .refine((v) => v % 8 === 0, "Hold must be a multiple of 8 hours."),

  // Optional free-text note.
  note: z
    .string()
    .max(140, "Note must be 140 characters or fewer.")
    // A NUL byte is valid JSON but Postgres text rejects it, which would surface as a 500.
    .refine((s) => !s.includes("\u0000"), "Note must not contain NUL characters.")
    .optional()
    .or(z.literal("")),
});

// Form (FormData) schema: confirmPaper arrives as the string "true" / "false".
export const paperTicketSchema = paperTicketBaseSchema.extend({
  // "true" -> true, "false" -> false; nilai lain menjadi galat validasi.
  confirmPaper: z
    .stringbool()
    .refine((v) => v === true, "You must confirm this is a paper trade (Phase 0 — no real orders)."),
});

export type PaperTicket = z.infer<typeof paperTicketSchema>;

// --- JSON API (Modul 8, src/app/api/v1/paper-tickets) ---

// POST body. confirmPaper must be JSON true: the Phase 0 paper-only gate also applies to the API.
export const skemaTiketBaru = paperTicketBaseSchema.extend({
  confirmPaper: z.literal(true, {
    message: "You must confirm this is a paper trade (Phase 0 — no real orders).",
  }),
});

// PATCH body: every field optional, at least one must be sent.
export const skemaTiketUbah = paperTicketBaseSchema
  .partial()
  .refine((o) => Object.keys(o).length > 0, {
    message: "Kirim minimal satu field yang diubah.",
  });

// Query string for GET list. Only plain decimal digits are accepted: z.coerce.number() would also
// take "0x10", "1e3" and "1.0". The 15-digit cap keeps the value a safe integer.
const angkaKueri = z.string().regex(/^[0-9]{1,15}$/, "Harus berupa bilangan bulat.").transform(Number);

export const skemaKueriTiket = z.object({
  // Upper bound keeps (halaman - 1) * batas inside a 32-bit offset.
  halaman: angkaKueri.pipe(z.number().int().min(1).max(100000)).default(1),
  batas: angkaKueri.pipe(z.number().int().min(1).max(50)).default(10),
  side: z.enum(["long", "short"]).optional(),
});

// Path id. Ids are opaque strings (cuid() defaults and the seed's readable ids), so only the
// shape is checked here; an unknown id that matches the shape returns 404.
export const skemaId = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,64}$/, "id harus berupa karakter alfanumerik, '-' atau '_'.");
