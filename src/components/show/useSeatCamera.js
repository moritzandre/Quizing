/* ====================================================================
   A GUEST'S CAMERA, on their own page
   --------------------------------------------------------------------
   What is to happen with it is decided in lib/stream/ownCamera.js. This
   tells it whether the host wants the camera, passes on what VDO.Ninja's
   page says, and sees to it that this page keeps the keys: the space bar is
   a guest's buzzer, wherever they have clicked last.
   ==================================================================== */

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { memory } from "../../lib/memory.js";
import { NINJA } from "../../lib/stream/camera.js";
import { GOODBYE, createOwnCamera } from "../../lib/stream/ownCamera.js";
import { after } from "../../lib/ticker.js";
import { useLong } from "./useLong.js";

/** So long (ms) we may be missing among those who are there: the host's page may just have been loaded again. */
const MISSING = 5000;
/** So long (ms) there is to read that the camera is off, if that wasn't the guest's own doing. */
const NOTE = 8000;

/**
 * @param {{show: ?object}} room what useSeat returns
 * @param {?string} row our place in it
 * @param {string} scene `sceneOf` in seatSteps.js
 * @returns an OwnCamera (see ownCamera.js), and besides: `wanted` = the host gets the cameras of the guests this way,
 *   `open` = the dialog, `ended` = the camera has just gone off, and they haven't done that themselves, `frameRef` = for
 *   the frame with VDO.Ninja's page. `look()` opens the dialog, `close()` closes it (whoever hasn't said yes until then
 *   has changed their mind), `leave(then)` switches off and calls `then` as soon as nobody can see them any more.
 */
export function useSeatCamera({ show }, row, scene) {
  const frameRef = useRef(null);
  const [camera] = useState(() =>
    createOwnCamera({
      media: globalThis.navigator?.mediaDevices,
      permission: () => navigator.permissions?.query({ name: "camera" }),
      kept: memory("sessionStorage", "quiznight.camera"),
      tell: (message) => frameRef.current?.contentWindow?.postMessage(message, NINJA),
      single: () => !window.matchMedia("(pointer: fine)").matches, // (a phone)
    }),
  );
  const now = useSyncExternalStore(camera.subscribe, camera.get, camera.get);

  /* ---- does the host want it? ---- */
  const own = show?.cast.find(({ id }) => id === row);
  const missing = !!show && !own;
  const lost = useLong(missing, MISSING) && missing;
  const cam = scene === "thanks" || lost ? null : own && (own.cam ?? null); // (undefined = we don't know)
  useEffect(() => camera.want(cam), [camera, cam]);
  const wanted = !!(cam === undefined ? now.cam : cam);

  /* ---- VDO.Ninja's page ---- */
  useEffect(() => {
    const hear = ({ origin, source, data }) => {
      if (origin !== NINJA || !source || source !== frameRef.current?.contentWindow) return;
      if (data && typeof data === "object") camera.hear(data);
    };
    window.addEventListener("message", hear);
    window.addEventListener("beforeunload", camera.goodbye);
    return () => {
      window.removeEventListener("message", hear);
      window.removeEventListener("beforeunload", camera.goodbye);
      camera.stop();
    };
  }, [camera]);

  /* ---- the dialog ---- */
  const [isOpen, setOpen] = useState(false);
  const open = isOpen && wanted;
  if (isOpen && !wanted) setOpen(false);
  const ours = useRef(false); // it is us who switch it off
  const off = () => {
    ours.current = true;
    camera.off();
  };
  const look = () => {
    setOpen(true);
    if (camera.get().at === "off") camera.look();
  };
  const close = () => {
    setOpen(false);
    if (!camera.get().live) off();
  };
  const leave = (then) => {
    const { frame } = camera.get();
    off();
    if (frame) after(GOODBYE, then);
    else then();
  };

  /* ---- the keys belong to this page, even after a click into that one ---- */
  const theirs = open && now.why === "silent"; // (there may be something to press in there now)
  const there = !!now.frame;
  useEffect(() => {
    if (!there || theirs) return;
    // (useFront.js takes them back right after the click. But a frame may also have got them while another window was in
    // front, and then nobody tells us.)
    const takeBack = () => {
      if (document.activeElement !== frameRef.current) return;
      frameRef.current.blur();
      window.focus();
    };
    takeBack();
    const id = setInterval(takeBack, 1000);
    return () => clearInterval(id);
  }, [there, theirs]);

  /* ---- it went off by itself ---- */
  const [ended, setEnded] = useState(false);
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !now.live) setEnded(!ours.current);
    if (now.live) {
      ours.current = false;
      setEnded(false);
    }
    was.current = now.live;
  }, [now.live]);
  useEffect(() => {
    if (!ended) return;
    const id = setTimeout(() => setEnded(false), NOTE);
    return () => clearTimeout(id);
  }, [ended]);

  const { show: go, change, retry } = camera;
  return { ...now, wanted, open, ended, frameRef, look, close, off, leave, change, retry, show: go };
}
