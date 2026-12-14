import PusherClient from "pusher-js";

let sharedClient: PusherClient | null = null;
let activeRefs = 0;

export function acquirePusherClient(): PusherClient | null {
  if (typeof window === "undefined") return null;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  if (!key || !cluster) return null;

  if (!sharedClient) {
    sharedClient = new PusherClient(key, { cluster });
  }
  activeRefs += 1;
  return sharedClient;
}

export function releasePusherClient(): void {
  activeRefs = Math.max(0, activeRefs - 1);
  if (activeRefs === 0 && sharedClient) {
    sharedClient.disconnect();
    sharedClient = null;
  }
}
