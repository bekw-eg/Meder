import { rescueError, visitorRescue } from "@/lib/rescue-server";

export async function POST(request: Request, ctx: RouteContext<"/c/[code]/rescue">) {
  const { code } = await ctx.params;
  return visitorRescue(request, code).catch(() => rescueError("unavailable"));
}
