import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// caplab-staging is shared with CapLab, which owns the (default) database.
export const DATABASE_ID = "capgames";

if (!getApps().length) initializeApp();

export const db = getFirestore(DATABASE_ID);
