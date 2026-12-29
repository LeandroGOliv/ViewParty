/**
 * Tells visitors apart by their network address. A proxy adds the address it saw to the end
 * of X-Forwarded-For; everything before that was written by the visitor and may be a lie.
 */
export function findOrigin(
  address: string | undefined,
  forwardedFor: string | undefined,
  behindProxy: boolean,
): string {
  const added = behindProxy ? forwardedFor?.split(",").at(-1)?.trim() : "";
  return added || address || "unknown";
}
