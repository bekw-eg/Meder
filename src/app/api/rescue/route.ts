import { familyRescue, rescueError } from "@/lib/rescue-server";

export async function GET(request: Request) {
  return familyRescue(request).catch(() => rescueError("unavailable"));
}

export const POST = GET;
