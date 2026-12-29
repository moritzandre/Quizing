/* ====================================================================
   SETUP VIEW (enter players or teams, optionally open the phone buzzer)
   ==================================================================== */

import { useState, useEffect } from "react";
import { X, Plus, Play, RadioTower, UserRound, Shield, Smartphone } from "lucide-react";
import {
  Avatar,
  BackButton,
  Button,
  FOCUS,
  IconButton,
  Segments,
  TypeBadge,
  cardCls,
  colorAt,
  emojiAt,
  inputCls,
} from "./ui.jsx";
import BuzzerPanel from "./BuzzerPanel.jsx";
import { DeviceLine } from "./Devices.jsx";
import Glide from "./Glide.jsx";
import { QuizEmblem } from "./kit.jsx";
import { emitCue } from "../lib/cues.js";
import { DEPARTURE, crewOf } from "../lib/launch.js";
import { buildLive, buildPresentQ, uid } from "../lib/model.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";

const blank = (name = "") => ({ id: uid(), name });
const addCls = `inline-flex items-center gap-1 self-start rounded-lg px-2 py-1.5 text-sm font-medium text-stone-500 transition hover:bg-stone-100 active:scale-95 dark:text-stone-300 dark:hover:bg-stone-800 ${FOCUS}`;
/** Does a show wait for its host meanwhile? (A rehearsal doesn't: it is over as soon as somebody leaves it.) */
const rests = (game) => !!game?.show && !game.show.rehearsal && game.stage !== "end";

/**
 * Player-entry screen shown before a game starts.
 * @param {object} props
 * @param {object} props.quiz
 * @param {number} props.n Its place on the home screen, for its picture.
 * @param {?object} [props.game] The one that is in progress, if there is one.
 * @param {string[]} props.defaults Who played last time.
 * @param {object} props.room The useHostRoom() handle.
 */
export default function SetupView({ quiz, n, game = null, defaults, room, onStart, onBack }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const [mode, setMode] = useState("solo");
  const [names, setNames] = useState(() => (defaults.length ? defaults : ["", ""]).map(blank));
  const [teams, setTeams] = useState(() => [blank(), blank()]);

  // Members who joined by phone, grouped by the team they picked.
  const roster = room?.enabled ? room.participants : {};
  const membersOf = (teamId) =>
    Object.entries(roster)
      .filter(([, p]) => p.teamId === teamId)
      .map(([deviceId, p]) => ({ deviceId, ...p }));

  const phonePlayers = Object.entries(roster).map(([deviceId, p]) => ({
    name: p.name,
    deviceId,
    emoji: p.emoji,
    color: p.color,
    profileId: p.profileId,
  }));
  // The phones come first; everyone gets the picture that is shown next to their name.
  const face = (i) => ({ color: colorAt(i), emoji: emojiAt(i, edition) });
  const manualPlayers = names
    .map((p, i) => ({ name: p.name.trim(), ...face(phonePlayers.length + i) }))
    .filter((p) => p.name);
  const soloPlayers = [...phonePlayers, ...manualPlayers];

  const namedTeams = teams.filter((tm) => tm.name.trim());
  // A phone is unassigned if it picked no team OR a team that no longer exists / was
  // blank-named (a stale teamId). Both are silently excluded from teamEntities, so the
  // host must be warned — not just the teamId===null case.
  const namedTeamIds = new Set(namedTeams.map((tm) => tm.id));
  const unassigned = Object.entries(roster)
    .filter(([, p]) => !namedTeamIds.has(p.teamId))
    .map(([deviceId, p]) => ({ deviceId, ...p }));
  const teamEntities = namedTeams.map((tm) => {
    const m = membersOf(tm.id);
    return {
      id: tm.id,
      name: tm.name.trim(),
      deviceIds: m.map((x) => x.deviceId),
      members: m.map((x) => ({ name: x.name })),
    };
  });

  const isTeams = mode === "teams";
  const count = isTeams ? teamEntities.length : soloPlayers.length;

  // Publish the lobby so phones either see a plain name prompt (solo) or a
  // team picker (teams). Re-publish whenever the team roster/names change.
  const teamsKey = teams.map((tm) => `${tm.id}:${tm.name.trim()}`).join("|");
  useEffect(() => {
    if (!room?.enabled || !room.lobby) return;
    room.lobby(isTeams ? namedTeams.map((tm, i) => ({ id: tm.id, name: tm.name.trim(), color: colorAt(i) })) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.enabled, isTeams, teamsKey]);

  // The TV can be here already. It shows the way in, and who has found it; and everybody climbs aboard
  // where the journey starts.
  const crew = (isTeams ? teamEntities : soloPlayers).map((p, i) => ({
    id: p.id || p.deviceId || `p${i}`,
    name: p.name,
    score: 0,
    color: p.color || colorAt(i),
    emoji: p.emoji || emojiAt(i, edition),
    members: p.members,
  }));
  const crewSig = JSON.stringify(crew);
  useEffect(() => {
    emitCue("crew", crewOf(crew));
    if (!room?.enabled) return;
    const lobby = { quiz, players: crew, stage: "lobby", ri: 0, qi: 0 };
    room.setRound(DEPARTURE);
    room.pushPresent(buildPresentQ(lobby));
    room.pushLive(buildLive(lobby));
  }, [room?.enabled, quiz, crewSig]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => onStart(isTeams ? teamEntities : soloPlayers, isTeams ? "teams" : "solo");

  /** People on their phones, as chips that pop up when they join. */
  const chips = (people) => (
    <Glide className="flex flex-wrap gap-2">
      {people.map((p, i) => (
        <span
          key={p.deviceId}
          className="qn-pop inline-flex items-center gap-2 rounded-full bg-stone-100 py-1 pl-1 pr-3 text-sm font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-200"
        >
          <Avatar color={p.color || colorAt(i)} emoji={p.emoji || emojiAt(i, edition)} name={p.name} size={26} />
          {p.name}
          {/* whoever closes the page can't say goodbye, and somebody's second phone is one too many */}
          <button
            onClick={() => room.forget([p.deviceId])}
            aria-label={t("setup.removePhone", { name: p.name })}
            title={t("setup.removePhone", { name: p.name })}
            className={`-ml-1 -mr-2 rounded-full p-1 text-stone-400 transition hover:bg-stone-200 hover:text-red-600 dark:hover:bg-stone-700 dark:hover:text-red-400 ${FOCUS}`}
          >
            <X size={13} />
          </button>
        </span>
      ))}
    </Glide>
  );

  /** One name to type in, with a picture of who it will be. */
  const nameRow = ({ list, setList, i, slot, placeholder, remove }) => (
    <div className="flex items-center gap-2.5">
      <Avatar {...face(slot)} name={list[i].name || `${i + 1}`} size={38} />
      <input
        className={inputCls}
        placeholder={placeholder}
        value={list[i].name}
        onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
      />
      {list.length > 1 && (
        <IconButton
          label={remove}
          onClick={() => setList(list.filter((_, j) => j !== i))}
          className="hover:text-red-600 dark:hover:text-red-400"
        >
          <X size={16} />
        </IconButton>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl px-5 pb-16 pt-10">
      <BackButton onClick={onBack} />

      {rests(game) && (
        <p className="qn-arrive mt-4 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-snug text-amber-950 shadow-sm dark:border-amber-500/40 dark:bg-amber-950 dark:text-amber-100">
          <RadioTower size={18} className="shrink-0" />
          <span className="text-pretty">{t("setup.showRests")}</span>
        </p>
      )}

      <div
        className={`${cardCls} qn-arrive mt-4 grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-4 p-5 shadow-sm md:grid-cols-[auto_1fr_auto]`}
      >
        <div className="size-16 sm:size-[86px]">
          <QuizEmblem n={Math.max(0, n)} />
        </div>
        <div className="min-w-0">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">{quiz.title}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quiz.rounds.map((r) => (
              <TypeBadge key={r.id} type={r.type} />
            ))}
          </div>
        </div>
        <Segments
          label={t("setup.playersOrTeams")}
          options={[
            { key: "solo", icon: UserRound, label: t("setup.solo") },
            { key: "teams", icon: Shield, label: t("setup.teams") },
          ]}
          value={mode}
          onChange={setMode}
          className="col-span-2 md:col-span-1"
        />
      </div>

      {room?.enabled && <DeviceLine room={room} />}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        {room && <BuzzerPanel room={room} />}

        <div className={`${cardCls} qn-arrive p-5 shadow-sm`} style={{ "--i": 2 }}>
          <Glide className="flex flex-col gap-3">
            {isTeams
              ? !room?.enabled && (
                  <p key="hint" className="qn-arrive text-sm text-stone-500 dark:text-stone-400">
                    {t("setup.teamsHint")}
                  </p>
                )
              : phonePlayers.length > 0 && (
                  <div key="phones" className="qn-arrive">
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-stone-500 dark:text-stone-400">
                      <Smartphone size={15} /> {t("setup.joinedByPhone", { n: phonePlayers.length })}
                    </p>
                    {chips(phonePlayers)}
                  </div>
                )}

            {isTeams
              ? teams.map((tm, i) => {
                  const members = membersOf(tm.id);
                  return (
                    <div
                      key={tm.id}
                      className="qn-arrive rounded-2xl border border-stone-200 p-3 dark:border-stone-700"
                      style={{ "--i": i }}
                    >
                      {nameRow({
                        list: teams,
                        setList: setTeams,
                        i,
                        slot: i,
                        placeholder: t("setup.teamN", { n: i + 1 }),
                        remove: t("setup.removeTeam"),
                      })}
                      {members.length > 0 && <div className="mt-3">{chips(members)}</div>}
                    </div>
                  );
                })
              : names.map((p, i) => (
                  <div key={p.id} className="qn-arrive" style={{ "--i": i }}>
                    {nameRow({
                      list: names,
                      setList: setNames,
                      i,
                      slot: phonePlayers.length + i,
                      placeholder: t("setup.playerN", { n: i + 1 }),
                      remove: t("setup.removePlayer"),
                    })}
                  </div>
                ))}

            {isTeams ? (
              <button key="add-team" onClick={() => setTeams([...teams, blank()])} className={addCls}>
                <Plus size={15} /> {t("setup.addTeam")}
              </button>
            ) : (
              <button key="add-player" onClick={() => setNames([...names, blank()])} className={addCls}>
                <Plus size={15} /> {t("setup.addPlayer")}
              </button>
            )}
            {isTeams && unassigned.length > 0 && (
              <div key="lost" className="qn-arrive">
                <p className="mb-2 text-sm text-amber-700 dark:text-amber-300">
                  {t("setup.noTeam", { n: unassigned.length })}
                </p>
                {chips(unassigned)}
              </div>
            )}

            <Button key="start" className="mt-2 w-full px-6 py-4 text-lg" disabled={!count} onClick={start}>
              <Play size={20} /> {t("setup.startGame")}
              {count > 0 && ` · ${count}`}
            </Button>
          </Glide>
        </div>
      </div>
    </div>
  );
}
