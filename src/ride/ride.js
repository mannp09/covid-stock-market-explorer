import { hurry, pace, viewAt, VIEWS } from './zoom.js';
import { HIGH } from './market.js';
import { between, legAt } from './depth.js';
import { date, el, longDate, percent, tone } from './format.js';
import { NAMES } from './colors.js';
import { corner } from './corner.js';
import { Labels } from './labels.js';
import { Sound } from './sound.js';
import { Stage } from './stage.js';
import { Timeline } from './timeline.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const SPEEDS = [1, 2, 4, 0.5];
const KINDS = ['market', 'fed'];

/**
 * The ride at the top of the page.
 * @param {{market: object, events: object[], chapters: {title: string, index: number}[], onPick: (row: number) => void}} options
 */
export function startRide({ market, events, chapters, onPick }) {
  const last = market.count - 1;
  const top = market.on(HIGH);
  const slow = [market.on('2020-02-14'), market.on('2020-04-24')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { day: top, goal: top, zoom: 0, zoomGoal: 0, kind: 'market', playing: false, speed: 0, crowd: false, crowdNow: 0, crowdAsked: false, range: null, pick: -1, event: null, eventHeld: false, moved: false, rush: 0, facing: false };
  const sound = new Sound();
  let stage = null;
  let labels = null;
  let timeline = null;
  let looking = false;
  let queued = false;
  let then = 0;

  const inView = () => scrollY < innerHeight;
  const wake = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(tick);
  };

  function setDay(day, { quick = false } = {}) {
    state.goal = clamp(day, 0, last);
    state.moved = true;
    if (quick || calm) state.day = state.goal;
    wake();
  }

  function setZoom(zoom) {
    state.zoomGoal = clamp(zoom, 0, 1);
    stage?.rig.settle();
    if (calm) state.zoom = state.zoomGoal;
    // The companies come out for the ride, until someone says otherwise.
    if (!state.crowdAsked) state.crowd = state.zoomGoal > 0.6;
    wake();
  }

  function play(on = !state.playing) {
    if (on && state.goal >= last - 0.01) setDay(top, { quick: true });
    state.playing = on;
    state.moved = true;
    $('play').classList.toggle('playing', on);
    $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
    stage?.rig.settle();
    if (on) hideHint();
    else setDay(Math.round(state.goal)); // rest on a close
    wake();
  }

  const hideHint = () => $('ride-hint').classList.add('gone');
  const toTop = () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });

  function pick(row, { show = false } = {}) {
    state.pick = row === state.pick && !show ? -1 : row;
    onPick(state.pick);
    if (show && state.pick >= 0) {
      toTop();
      if (!(market.grown(row, Math.floor(state.goal)) > 0)) setDay(stage?.ends[row] ?? top);
    }
    wake();
  }

  /** Where the news card is, or null. */
  const cardBox = () => {
    if (!state.event) return null;
    const { left: x, top, width: w, height: h } = $('card').getBoundingClientRect();
    return { x, y: top + scrollY, w, h };
  };

  const moves = (event) => [el('span', {}, NAMES.market, el('b', { class: tone(event.moves.market) }, percent(event.moves.market)))];

  function showEvent(event, held = false) {
    state.eventHeld = held;
    if (state.event === event) return;
    state.event = event;
    const card = $('card');
    card.hidden = true;
    delete card.dataset.spot;
    if (!event) return;
    // On a fall the balls are low, so the news goes high, and the other way round.
    card.dataset.way = tone(event.moves.market);
    $('card-date').textContent = longDate(event.date);
    $('card-title').textContent = event.title;
    $('card-text').textContent = event.text;
    $('card-moves').replaceChildren(...moves(event), el('span', { class: 'soft' }, event.date === event.day ? 'That Day' : date(event.day)));
    [$('card-link').textContent, $('card-link').href] = event.source;
    void card.offsetWidth; // start the entrance again
    card.hidden = false;
  }

  function openEvent(event) {
    hideHint();
    play(false);
    setDay(event.index);
    showEvent(event, true);
  }

  function tick(now) {
    queued = false;
    const dt = Math.min(0.05, (now - then) / 1000 || 0.016);
    then = now;
    const before = state.day;
    if (state.playing) {
      const slope = stage ? stage.tracks[state.kind].track.at(state.day) : { dy: 0, dx: 1 };
      const near = clamp((state.zoom - 0.5) / 0.3, 0, 1);
      // Up close, hills slow the train and drops let it run.
      const pull = 1 + near * clamp((-slope.dy / slope.dx) * 0.4, -0.42, 0.6);
      const want = pace(state.zoom) * hurry(state.day, ...slow) * SPEEDS[state.speed] * pull;
      state.rate = (state.rate ?? want) + (want - (state.rate ?? want)) * Math.min(1, dt * 2.2);
      state.day = state.goal = Math.min(last, state.day + state.rate * dt);
      if (state.day >= last) {
        play(false);
        if (state.zoom > 0.6) setZoom(VIEWS.side); // the end of the track: step back and see the whole ride
      }
    } else {
      state.rate = undefined;
      const gap = state.goal - state.day;
      state.day = Math.abs(gap) < 0.004 ? state.goal : state.day + gap * (1 - Math.exp(-dt * 11));
    }
    const zoomGap = state.zoomGoal - state.zoom;
    state.zoom = Math.abs(zoomGap) < 0.0006 ? state.zoomGoal : state.zoom + zoomGap * (1 - Math.exp(-dt * 5.5));
    const crowdGap = Number(state.crowd) - state.crowdNow;
    state.crowdNow = Math.abs(crowdGap) < 0.01 ? Number(state.crowd) : state.crowdNow + crowdGap * (1 - Math.exp(-dt * 7));
    // Make room for what is in the picture.
    let roomGap = 0;
    if (stage) {
      const goal = stage.room(state.crowd, state.pick);
      state.range ??= [...goal];
      goal.forEach((v, i) => {
        const gap = v - state.range[i];
        state.range[i] = calm || Math.abs(gap) < 0.05 ? v : state.range[i] + gap * (1 - Math.exp(-dt * 7));
        roomGap ||= Math.abs(v - state.range[i]);
      });
    }
    const look = stage?.rig.look;
    if (look && !looking && (state.playing || state.zoom < 0.5 || state.facing)) {
      look.yaw = Math.abs(look.yaw) < 0.002 ? 0 : look.yaw * Math.exp(-dt * 3);
      look.pitch = Math.abs(look.pitch) < 0.002 ? 0 : look.pitch * Math.exp(-dt * 3);
    }
    if (look && !look.yaw && !look.pitch) state.facing = false;
    // The view opens up a little on the way down.
    const drop = state.playing && !calm && stage ? stage.tracks[state.kind].track.at(state.day) : null;
    const rushGoal = drop ? clamp((-drop.dy / drop.dx) * 0.9, 0, 1) : 0;
    state.rush = Math.abs(rushGoal - state.rush) < 0.004 ? rushGoal : state.rush + (rushGoal - state.rush) * (1 - Math.exp(-dt * 3));

    // The news shows as you reach it and leaves once you are past.
    if (!state.eventHeld || Math.abs(state.event.index - state.day) > 1) {
      const [early, late] = state.zoom > 0.6 ? [0.8, state.playing ? 3.5 : 1] : [0.5, state.playing ? 14 : 2.5];
      const passing = events.filter((e) => state.day >= e.index - early && state.day <= e.index + late).at(-1) ?? null;
      showEvent(state.moved ? passing : null);
    }

    readout();
    const seen = inView();
    if (stage && seen) {
      const { day, zoom, kind, crowdNow: crowd, pick: row, range } = state;
      stage.draw({ day, zoom, kind, crowd, pick: row, range, rush: state.rush });
      if (state.event && zoom < 0.5) $('card').dataset.spot = corner($('card'), stage, { day, busy: row >= 0 });
      labels.update(stage, { day, zoom, kind, crowd, pick: row, card: cardBox() });
    }
    if (seen) timeline.update(state.day, state.kind);
    const speed = Math.abs(state.day - before) / dt || 0;
    const s = stage?.tracks[state.kind].track.at(state.day);
    sound.update({ moving: state.playing && seen, speed, slope: s ? s.dy / s.dx : 0, near: clamp((state.zoom - 0.3) / 0.5, 0.12, 1), day: state.day });
    if (state.playing || state.day !== state.goal || state.zoom !== state.zoomGoal || crowdGap || roomGap || state.rush !== rushGoal || (look && !looking && (state.playing || state.zoom < 0.5 || state.facing) && (look.yaw || look.pitch))) wake();
  }

  const said = {};
  function say(id, text, css) {
    if (said[id] === text) return;
    said[id] = text;
    $(id).textContent = text;
    if (css !== undefined) $(id).className = css;
  }

  function readout() {
    const whole = Math.round(state.day);
    say('date', longDate(market.days[whole]));
    const value = market.lines.market[whole];
    say('now-market', percent(value), tone(value));
    say('now-fed', percent(market.lines.fed[whole]));
    say('now-dollars', `$${market.dollars[whole].toFixed(1)}T`);
    const chapter = chapters.findLastIndex((c) => c.index <= whole);
    if (said.chapter !== chapter && document.activeElement !== $('start')) $('start').value = said.chapter = chapter;
    // How far the ride has fallen or climbed since it last turned.
    const line = market.lines[state.kind];
    const leg = stage && legAt(stage.tracks[state.kind].walls.legs, whole);
    const turned = leg ? between(line[leg.from], line[whole]) : 0;
    say('depth', leg ? `${percent(turned)} from the ${leg.from ? `${leg.up ? 'low' : 'high'} of ${longDate(market.days[leg.from])}` : 'start'}` : '', tone(turned));
    const view = viewAt(state.zoomGoal);
    const free = view !== 'side' && !state.playing;
    $('ride').toggleAttribute('data-free', free);
    say('key', view === 'side' ? '' : free ? 'Drag to look all the way around. Press play to carry on.' : 'The biggest companies ride beside you. Height is the move that day, size is the share of the index.');
    $('ride-hint').hidden = view !== 'side';
    $('key').hidden = view === 'side';
    const { yaw = 0, pitch = 0 } = stage?.rig.look ?? {};
    $('forward').hidden = !free || state.facing || Math.hypot(Math.sin(yaw / 2) * 2, pitch) < 0.3;
    if ($('ride').dataset.view !== view || said.kind !== state.kind) {
      $('ride').dataset.view = view;
      said.kind = state.kind;
      for (const b of $('views').children) b.setAttribute('aria-pressed', String(b.dataset.view === view));
      for (const b of $('kinds').children) b.setAttribute('aria-pressed', String(b.dataset.kind === state.kind));
    }
    $('crowd').setAttribute('aria-pressed', String(state.crowd));
    const zoom = Math.round(state.zoom * 1000);
    if (said.zoom !== zoom) {
      said.zoom = zoom;
      if (!$('zoom').matches(':active')) $('zoom').value = zoom;
      $('zoom').style.setProperty('--fill', `${zoom / 10}%`);
      $('zoom').setAttribute('aria-valuetext', { side: 'From the side', chase: 'Behind the train', seat: 'In the front seat' }[view]);
    }
    $('chosen').hidden = state.pick < 0;
    if (state.pick >= 0) {
      say('chosen-name', market.companies[state.pick].name);
      const move = (market.grown(state.pick, whole) - 1) * 100;
      say('chosen-move', Number.isFinite(move) ? percent(move) : 'Left the index', Number.isFinite(move) ? tone(move) : 'soft');
    }
  }

  function measure() {
    const dock = $('dock').offsetHeight;
    $('ride').style.setProperty('--dock', `${dock}px`);
    const top = $('readout-ride').offsetTop + $('readout-ride').offsetHeight + 10;
    $('ride').style.setProperty('--head', `${top}px`);
    stage?.resize({ top, bottom: dock });
    wake();
  }

  try {
    stage = new Stage({
      canvas: $('scene'), market, events,
      on: {
        zoom: (by) => { hideHint(); setZoom(state.zoomGoal + by); },
        day: (day) => { hideHint(); if (state.playing) play(false); setDay(day); },
        jump: (day) => { hideHint(); setDay(day, { quick: state.playing }); },
        look: () => { looking = true; state.facing = false; wake(); },
        release: () => { looking = false; stage?.rig.settle(); wake(); },
        pick: (row) => pick(row),
        event: openEvent,
        hover: (row, at) => {
          const tip = $('hover');
          const move = row >= 0 ? (market.grown(row, Math.round(state.day)) - 1) * 100 : NaN;
          tip.hidden = !(row >= 0 && (state.crowd || state.pick >= 0));
          if (tip.hidden) return;
          tip.replaceChildren(market.companies[row].name, Number.isFinite(move) ? el('b', { class: tone(move, 0) }, percent(move, 0)) : '');
          tip.style.transform = `translate(${Math.min(at.x + 14, innerWidth - 250)}px, ${at.y - 36}px)`;
        },
      },
    });
    labels = new Labels($('labels'), market, events, { onEvent: openEvent });
  } catch (problem) {
    console.error(problem);
    stage = null;
    $('no-webgl').hidden = false;
  }
  timeline = new Timeline({
    canvas: $('mini'), input: $('scrub'), market,
    describe: (d) => `${longDate(market.days[d])}, S&P 500 ${percent(market.lines.market[d])}, Fed balance sheet ${percent(market.lines.fed[d])}`,
    onDay: (d) => { hideHint(); if (state.playing) play(false); setDay(d); },
  });

  $('start').append(...chapters.map((c, i) => el('option', { value: i }, c.title)));
  $('start').addEventListener('change', (e) => { hideHint(); setDay(chapters[e.target.value].index, { quick: true }); e.target.blur(); });
  $('play').addEventListener('click', () => play());
  $('views').addEventListener('click', (e) => {
    const view = e.target.dataset?.view;
    if (!view) return;
    hideHint();
    if (view !== 'side' && state.goal >= last - 0.01) setDay(top, { quick: true });
    setZoom(VIEWS[view]);
  });
  $('kinds').addEventListener('click', (e) => {
    if (!KINDS.includes(e.target.dataset?.kind)) return;
    state.kind = e.target.dataset.kind;
    wake();
  });
  $('crowd').addEventListener('click', () => { state.crowdAsked = true; state.crowd = !state.crowd; wake(); });
  $('zoom').addEventListener('input', (e) => { hideHint(); setZoom(e.target.value / 1000); });
  $('closer').addEventListener('click', () => { hideHint(); setZoom(state.zoomGoal + 0.125); });
  $('farther').addEventListener('click', () => setZoom(state.zoomGoal - 0.125));
  $('speed').addEventListener('click', () => {
    state.speed = (state.speed + 1) % SPEEDS.length;
    $('speed').textContent = `${SPEEDS[state.speed] === 0.5 ? '½' : SPEEDS[state.speed]}×`;
    $('speed').setAttribute('aria-label', `Speed, ${SPEEDS[state.speed]} times`);
  });
  $('sound').addEventListener('click', async () => $('sound').setAttribute('aria-pressed', String(await sound.toggle())));
  const faceForward = () => { stage?.rig.settle(); state.facing = true; if (calm && stage) Object.assign(stage.rig.look, { yaw: 0, pitch: 0 }); wake(); };
  $('forward').addEventListener('click', faceForward);
  $('chosen-clear').addEventListener('click', () => pick(-1, { show: true }));

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || scrollY > innerHeight * 0.6 || /^(INPUT|SELECT|BUTTON|A)$/.test(e.target.tagName) || e.target.id === 'plot') return;
    const step = e.shiftKey ? 5 : 1;
    const turn = { a: [70, 0], d: [-70, 0], w: [0, 50], s: [0, -50] }[e.key.toLowerCase()];
    if (turn && stage && state.zoom > 0.65) {
      e.preventDefault();
      state.facing = false;
      stage.rig.turn(...turn);
      return wake();
    }
    const act = {
      0: faceForward,
      ' ': () => play(), ArrowLeft: () => setDay(Math.round(state.goal) - step), ArrowRight: () => setDay(Math.round(state.goal) + step),
      '+': () => setZoom(state.zoomGoal + 0.1), '=': () => setZoom(state.zoomGoal + 0.1), '-': () => setZoom(state.zoomGoal - 0.1),
      1: () => setZoom(VIEWS.side), 2: () => setZoom(VIEWS.chase), 3: () => setZoom(VIEWS.seat), Home: () => setDay(0), End: () => setDay(last),
    }[e.key];
    if (!act) return;
    e.preventDefault();
    hideHint();
    if (e.key.startsWith('Arrow') && state.playing) play(false);
    act();
  });
  new ResizeObserver(measure).observe($('ride'));
  new ResizeObserver(measure).observe($('dock'));
  addEventListener('scroll', () => { if (inView()) wake(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state.playing) play(false); });
  measure();

  return {
    pick: (row) => pick(row, { show: true }),
    /** Take the front seat a few days before a piece of news. */
    rideInto(event) {
      play(false);
      setDay(event.index - 3, { quick: true });
      setZoom(VIEWS.seat);
      toTop();
      setTimeout(() => play(true), calm ? 0 : 900);
    },
  };
}
