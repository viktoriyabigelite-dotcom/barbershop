import { getBarber } from "@/server/catalog";
import { getDb } from "@/server/db";
import { json, route } from "@/server/http";

export const GET = route(async (_request, { params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params;
  return json({ barber: await getBarber(getDb(), slug) });
});
