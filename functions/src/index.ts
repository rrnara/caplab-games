import { setGlobalOptions } from "firebase-functions/v2";
import { onCall } from "firebase-functions/v2/https";

setGlobalOptions({ region: "us-central1", maxInstances: 10 });

// Exported under `games` so deployed names are `games-*`, avoiding collisions
// with CapLab's functions in the shared caplab-staging project.
export const games = {
  ping: onCall(() => ({ ok: true, ts: Date.now() })),
};
