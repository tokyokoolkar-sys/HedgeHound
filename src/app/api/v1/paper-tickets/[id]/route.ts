import { prisma } from "@/lib/db";
import {
  bacaId,
  bacaJson,
  galatValidasi,
  idTidakSah,
  kodePrisma,
  problem,
  tidakAda,
} from "@/lib/api/problem";
import { skemaTiketUbah } from "@/lib/schemas/paper-ticket";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  const item = await prisma.paperTicket.findUnique({ where: { id } });
  return item ? Response.json(item) : tidakAda(id);
}

export async function PATCH(request: Request, { params }: Ctx) {
  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  const body = await bacaJson(request);
  if (!body.ok) return body.res;

  const hasil = skemaTiketUbah.safeParse(body.data);
  if (!hasil.success) return galatValidasi(hasil.error);

  // note absent: leave the column alone. note "": store null.
  const { note, ...fields } = hasil.data;
  try {
    const item = await prisma.paperTicket.update({
      where: { id },
      data: { ...fields, ...(note === undefined ? {} : { note: note || null }) },
    });
    return Response.json(item);
  } catch (e) {
    if (kodePrisma(e) === "P2025") return tidakAda(id);
    throw e;
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  const jumlahHasil = await prisma.paperOutcome.count({ where: { ticketId: id } });
  if (jumlahHasil > 0) {
    return problem(409, "Conflict", {
      detail: `Tiket ${id} masih punya ${jumlahHasil} catatan hasil.`,
    });
  }

  try {
    await prisma.paperTicket.delete({ where: { id } });
  } catch (e) {
    if (kodePrisma(e) === "P2025") return tidakAda(id);
    // Race: an outcome was created between the count and the delete.
    if (kodePrisma(e) === "P2003") {
      return problem(409, "Conflict", { detail: `Tiket ${id} punya catatan hasil.` });
    }
    throw e;
  }

  return new Response(null, { status: 204 });
}
