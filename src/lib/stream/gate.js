/* ====================================================================
   WHO MAY SAY WHAT IN A CLOSED ROOM
   --------------------------------------------------------------------
   The lock knows for certain who has said something (lib/seal.js). Here is
   the list of what is theirs to say: a picture in OBS says how it is doing,
   and whoever waits at the door that they are there. Everything else is
   dropped, and so is every field that isn't in the list. That goes for the
   `deviceId`, too: who it was never depends on what a message says.

   What is left has the right shape and no more than the usual length.
   Whether it makes sense right now (is there such an option, may a helper
   do this?) is decided where something is done with it.
   Pure and framework-free.
   ==================================================================== */

/* ---- fields: what may pass of a raw value. undefined = nothing ---- */

const when = (isFine) => (raw) => (isFine(raw) ? raw : undefined);
const yesNo = when((raw) => typeof raw === "boolean");
const number = (most) => when((raw) => typeof raw === "number" && Math.abs(raw) <= most);
const like = (pattern) => when((raw) => typeof raw === "string" && pattern.test(raw));
const text = (most) => (raw) => (typeof raw === "string" ? raw.slice(0, most) : undefined);

/** Which question somebody means … */
const qKey = like(/^[\w./:-]{1,60}$/);
/** … and how long (ms) something took, or takes. */
const ms = number(600_000);
/** Which option, how much (even if it is the number of atoms), or what they have typed. */
const value = (raw) => number(1e100)(raw) ?? text(200)(raw);
/** What goes with a command: a few numbers and words. */
const args = (raw) =>
  raw && typeof raw === "object"
    ? Object.fromEntries(
        Object.entries(raw)
          .slice(0, 8)
          .filter(([name]) => /^[a-z]{1,20}$/i.test(name))
          .map(([name, one]) => [name, one === null ? null : (yesNo(one) ?? number(1e15)(one) ?? text(500)(one))])
          .filter(([, one]) => one !== undefined),
      )
    : undefined;

const CARD = {
  name: text(100),
  channel: like(/^[a-z0-9_]{1,25}$/),
  color: like(/^#[0-9a-f]{6}$/i),
  emoji: like(/^[a-z]{1,20}$/),
};
const SCREEN = { full: yesNo, can: yesNo, sound: yesNo, gone: yesNo };

/* ---- messages ---- */

/** A message with these fields. Without those that it `needs`, it is none. */
const message =
  (fields, ...needs) =>
  (raw) => {
    const read = Object.entries(fields).map(([name, check]) => [name, check(raw[name])]);
    const said = Object.fromEntries(read.filter(([, one]) => one !== undefined));
    return needs.every((name) => name in said) ? said : null;
  };

/** What somebody may say who isn't in, by the kind of their link. (Pictures needn't be let in.) */
const OUTSIDE = {
  // (`inside` = in OBS, `lacks` = what it takes to change its scenes)
  picture: {
    screen: message({ ...SCREEN, inside: yesNo, onAir: yesNo, upright: yesNo, lacks: like(/^(rights|scenes)$/) }),
  },
  stage: {}, // the picture on a guest's own stream only looks on
  guest: { knock: message(CARD), leave: message({}) },
  helper: { knock: message({ name: CARD.name }), leave: message({}) },
};

/** … and somebody who is, by what they are there. */
const INSIDE = {
  guest: {
    join: message({}),
    buzz: message({ qKey, opened: text(20), step: number(1000), ms }, "qKey"),
    pin: message({ qKey, lat: number(90), lng: number(540) }, "qKey", "lat", "lng"),
    answer: message({ qKey, value }, "qKey", "value"),
    seat: message({ sound: yesNo, ready: text(80), lag: ms, gap: yesNo, camOn: yesNo, gone: yesNo }),
    stage: message({ key: like(/^[\w-]{22}$/) }, "key"),
    leave: message({}),
  },
  helper: {
    ctrl: message({ action: like(/^[a-z]{1,30}$/i), args, seen: text(100) }, "action"),
    screen: message({ ...SCREEN, role: () => "remote" }), // (or it would be taken for a TV)
    leave: message({}),
  },
};

/**
 * What counts of a message.
 * @param {?{kind: string, known: ?string}} from who has said it, and as what they are in, as the lock knows them
 * @param {object} said (untrusted)
 * @returns {?object} null = they may not say that
 */
export function mayPass(from, said) {
  const list = from && (from.known ? INSIDE[from.known] : OUTSIDE[from.kind]);
  if (!list || typeof said?.type !== "string" || !Object.hasOwn(list, said.type)) return null;
  const rest = list[said.type](said);
  return rest && { type: said.type, ...rest };
}
