import { listBarbers } from "@/server/catalog";
import { getDb } from "@/server/db";
import { json, route } from "@/server/http";

export const GET = route(async () => json({ barbers: await listBarbers(getDb()) }));
