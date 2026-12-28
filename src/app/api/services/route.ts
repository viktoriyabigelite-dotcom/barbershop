import { listServices } from "@/server/catalog";
import { getDb } from "@/server/db";
import { json, route } from "@/server/http";

export const GET = route(async () => json({ services: await listServices(getDb()) }));
