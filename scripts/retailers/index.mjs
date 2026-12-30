// An adapter exports records(context), an async generator of normalised records (see docs/RETAILERS.md).
import * as avisofer from "./avisofer.mjs";
import * as bug from "./bug.mjs";
import * as bestbuy from "./bestbuy.mjs";
import * as feed from "./feed.mjs";
import * as jsonld from "./jsonld.mjs";
import * as modulus from "./modulus.mjs";
import * as onepc from "./onepc.mjs";
import * as woo from "./woo.mjs";

export const ADAPTERS = { avisofer, bestbuy, bug, feed, jsonld, modulus, onepc, woo };
