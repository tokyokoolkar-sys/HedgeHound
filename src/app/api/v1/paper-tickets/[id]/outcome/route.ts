import { prisma } from "@/lib/db";
import { bacaId, idTidakSah, tidakAda } from "@/lib/api/problem";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  const tiket = await prisma.paperTicket.findUnique({
    where: { id },
    select: { outcome: true },
  });
  if (!tiket) return tidakAda(id);

  // outcome is null when the ticket has no outcome yet; that is still 200.
  return Response.json({ data: tiket.outcome });
}
