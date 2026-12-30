// An adapter exports records(context), an async generator of normalised records (see docs/RETAILERS.md).
import * as bug from "./bug.mjs";
import * as bestbuy from "./bestbuy.mjs";
import * as feed from "./feed.mjs";

export const ADAPTERS = { bug, bestbuy, feed };
