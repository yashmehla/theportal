import PusherClient from "pusher-js";

let sharedClient: PusherClient | null = null;

export function getPusherClient(): PusherClient | null {
  if (typeof window === "undefined") return null;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  if (!key || !cluster) return null;

  if (!sharedClient) {
    sharedClient = new PusherClient(key, { cluster });
  }
  return sharedClient;
}
