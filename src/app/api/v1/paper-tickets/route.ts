import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { bacaJson, galatValidasi, problem } from "@/lib/api/problem";
import { skemaKueriTiket, skemaTiketBaru } from "@/lib/schemas/paper-ticket";

export async function GET(request: NextRequest) {
  // Object.fromEntries keeps only the last value of a repeated key, so ?side=bogus&side=long
  // would pass. Repeated keys are rejected instead.
  const kunci = [...request.nextUrl.searchParams.keys()];
  if (new Set(kunci).size !== kunci.length) {
    return problem(400, "Bad Request", { detail: "Parameter kueri tidak boleh diulang." });
  }

  const kueri = skemaKueriTiket.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!kueri.success) {
    return problem(400, "Bad Request", {
      detail: "Parameter kueri tidak valid.",
      errors: z.flattenError(kueri.error).fieldErrors,
    });
  }

  const { halaman, batas, side } = kueri.data;
  const where = side ? { side } : {};

  const [data, total] = await prisma.$transaction([
    prisma.paperTicket.findMany({
      where,
      orderBy: { id: "asc" },
      skip: (halaman - 1) * batas,
      take: batas,
    }),
    prisma.paperTicket.count({ where }),
  ]);

  return Response.json({ data, meta: { halaman, batas, total } });
}

export async function POST(request: NextRequest) {
  const body = await bacaJson(request);
  if (!body.ok) return body.res;

  const hasil = skemaTiketBaru.safeParse(body.data);
  if (!hasil.success) return galatValidasi(hasil.error);

  // confirmPaper is a gate for the API only, not a database column.
  const { confirmPaper: _konfirmasi, note, ...fields } = hasil.data;
  const item = await prisma.paperTicket.create({
    data: { ...fields, note: note ? note : null },
  });

  return Response.json(item, {
    status: 201,
    headers: { Location: `/api/v1/paper-tickets/${item.id}` },
  });
}
