// The big chart: candles you can move, zoom, measure and ask about.

import { candleMarks, html, link, scale, svg, ticks, pointAt } from './charts.js';
import { candleName, candles, cluster, fitting, INTERVALS, locator, sessionTicks } from '../core/candles.js';
import { longDate, shortDate, signed, time } from '../core/facts.js';
import { EVENTS } from '../content/events.js';
import { moveLabel } from './story.js';

const ease = (t) => 1 - (1 - t) ** 4;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const NARROWEST = { day: 8, week: 30, month: 126 }; // sessions on screen at full zoom

export class Explorer {
  constructor({ series, facts, panes }) {
    const $ = (id) => document.getElementById(id);
    this.f = facts;
    this.index = series.index;
    this.n = this.index.length;
    this.where = locator(this.index);
    this.sets = Object.fromEntries(INTERVALS.map((i) => [i.id, candles(this.index, i.id)]));
    this.events = EVENTS.map((event, n) => ({ event, n, k: this.index.findIndex(([d]) => d === facts.session(event)) }));
    this.panes = panes;
    this.pane = panes[0];
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.plot = $('plot');
    this.art = html('div', 'art');
    this.layer = html('div', 'markers');
    this.badge = html('p', 'measure');
    this.card = html('div', 'event-card');
    this.card.hidden = true;
    this.plot.append(this.art, this.layer, this.badge, this.card);
    this.readout = $('readout');
    this.nav = $('navigator');
    this.markers = new Map();

    this.view = this.whole();
    this.by = 'week';
    this.cursor = null;
    this.span = null; // a measurement, [from, to] in sessions
    this.measuring = false;
    this.open = -1;

    this.buildControls($);
    this.bindPlot();
    this.bindNavigator();
    let width = 0;
    new ResizeObserver(() => {
      const first = !width;
      if (first || (this.preset && this.plot.clientWidth !== width)) this.by = fitting(this.view[1] - this.view[0], this.inner());
      width = this.plot.clientWidth;
      this.markInterval();
      this.draw();
      if (first && !this.still) this.reveal();
    }).observe(this.plot);
  }

  whole() {
    return [-1, this.n + 1];
  }

  /** Width of the area the candles are drawn in. */
  inner() {
    return Math.max(1, this.plot.clientWidth - this.axis());
  }

  axis() {
    return this.plot.clientWidth < 600 ? 44 : 56;
  }

  // ---------------------------------------------------------- controls

  buildControls($) {
    const f = this.f;
    const year = (y) => [`${y - 1}-12-31`, `${y}-12-31`];
    const at = (date) => this.where(date);
    this.presets = [
      ['The Fall', () => [at('2020-02-10'), at('2020-04-30')]],
      ...[2020, 2021, 2022].map((y) => [String(y), () => year(y).map(at)]),
      ['Past Year', () => [this.n - 252, this.n + 1]],
      ['All', () => this.whole()],
    ];
    this.presetButtons = this.presets.map(([name, view]) => {
      const button = html('button', '', name);
      button.type = 'button';
      button.addEventListener('click', () => {
        this.close();
        this.by = fitting(view()[1] - view()[0], this.inner());
        this.go(view(), name);
      });
      $('ranges').append(button);
      return [name, button];
    });
    this.preset = 'All';

    this.intervalButtons = INTERVALS.map(({ id, name }) => {
      const button = html('button', '', name);
      button.type = 'button';
      button.addEventListener('click', () => {
        this.by = id;
        this.markInterval();
        const [a, b] = this.view;
        const short = NARROWEST[id] - (b - a);
        this.go(short > 0 ? [a - short / 2, b + short / 2] : [a, b], this.preset);
      });
      $('intervals').append(button);
      return [id, button];
    });

    $('zoom-in').addEventListener('click', () => this.zoom(0.6, undefined, true));
    $('zoom-out').addEventListener('click', () => this.zoom(1 / 0.6, undefined, true));
    this.measureButton = $('measure');
    this.measureButton.addEventListener('click', () => {
      this.measuring = !this.measuring;
      if (!this.measuring) this.span = null;
      this.close();
      this.markMeasure();
      this.draw();
    });
    const select = $('pane');
    for (const pane of [...this.panes, { id: 'none', name: 'Nothing' }]) select.append(new Option(pane.name, pane.id));
    select.addEventListener('change', () => {
      this.pane = this.panes.find((p) => p.id === select.value) ?? null;
      this.draw();
    });
    this.hint = $('hint');
    this.markMeasure();
  }

  markInterval() {
    for (const [id, button] of this.intervalButtons) button.setAttribute('aria-pressed', id === this.by);
    for (const [name, button] of this.presetButtons) button.setAttribute('aria-pressed', name === this.preset);
  }

  markMeasure() {
    this.measureButton.setAttribute('aria-pressed', this.measuring);
    this.plot.classList.toggle('measuring', this.measuring);
    const touch = matchMedia('(pointer: coarse)').matches;
    this.hint.textContent = this.measuring
      ? 'Drag from one day to another to see the change.'
      : touch ? 'Drag to move, pinch to zoom, tap a dot for the news.' : 'Drag to move. Ctrl and scroll, or pinch, to zoom. Pick a dot for the news.';
  }

  // ---------------------------------------------------------- moving

  /** Keep a view inside the data and no closer than the interval can show. */
  legal([a, b]) {
    const [lo, hi] = this.whole();
    const size = clamp(b - a, NARROWEST[this.by], hi - lo);
    const middle = (a + b) / 2;
    const from = clamp(middle - size / 2, lo, hi - size);
    return [from, from + size];
  }

  set(view, preset = null) {
    cancelAnimationFrame(this.raf);
    this.view = this.legal(view);
    this.preset = preset;
    this.markInterval();
    this.later();
  }

  go(view, preset = null) {
    cancelAnimationFrame(this.raf);
    this.span = null;
    this.preset = preset;
    this.markInterval();
    const from = this.view;
    const to = this.legal(view);
    if (this.still) {
      this.view = to;
      this.draw();
      return;
    }
    let start;
    const tick = (now) => {
      start ??= now;
      const t = Math.min(1, (now - start) / 620);
      this.view = from.map((v, k) => v + (to[k] - v) * ease(t));
      this.draw();
      if (t < 1) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  zoom(by, around = (this.view[0] + this.view[1]) / 2, smooth = false) {
    const [a, b] = this.view;
    const size = clamp((b - a) * by, NARROWEST[this.by], this.n + 2);
    const share = (around - a) / (b - a);
    const next = [around - size * share, around + size * (1 - share)];
    if (smooth) this.go(next);
    else this.set(next);
  }

  later() {
    if (this.waiting) return;
    this.waiting = requestAnimationFrame(() => {
      this.waiting = 0;
      this.draw();
    });
  }

  /** Uncover the chart from left to right, once. */
  reveal() {
    this.art.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 1500, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' });
    this.layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1200, fill: 'backwards' });
  }

  // ---------------------------------------------------------- hands

  /** The session under a pointer, fractional. */
  session(clientX) {
    const [a, b] = this.view;
    return a + ((clientX - this.plot.getBoundingClientRect().left) / this.inner()) * (b - a);
  }

  bindPlot() {
    const { plot } = this;
    const fingers = new Map();
    let drag = null;
    const near = (k) => clamp(Math.round(k), 0, this.n - 1);
    const pinch = () => {
      const [p, q] = [...fingers.values()];
      return { middle: (p + q) / 2, size: Math.max(24, Math.abs(p - q)) };
    };

    plot.addEventListener('pointerdown', (event) => {
      if (event.button > 0 || event.target.closest('button, a, .event-card')) return;
      cancelAnimationFrame(this.raf);
      plot.setPointerCapture(event.pointerId);
      fingers.set(event.pointerId, event.clientX);
      if (fingers.size === 2) {
        drag = { pinch: pinch(), view: this.view };
        this.span = null;
        return;
      }
      const at = near(this.session(event.clientX));
      if (this.measuring || event.shiftKey) {
        drag = { measure: at };
        this.span = null;
      } else drag = { x: event.clientX, view: this.view, moved: false };
      this.cursor = at;
      this.later();
    });

    plot.addEventListener('pointermove', (event) => {
      if (fingers.has(event.pointerId)) fingers.set(event.pointerId, event.clientX);
      if (drag?.pinch && fingers.size === 2) {
        const now = pinch();
        const [a, b] = drag.view;
        const size = clamp((b - a) * (drag.pinch.size / now.size), NARROWEST[this.by], this.n + 2);
        const left = plot.getBoundingClientRect().left;
        const held = a + ((drag.pinch.middle - left) / this.inner()) * (b - a);
        const from = held - ((now.middle - left) / this.inner()) * size;
        this.set([from, from + size]);
        return;
      }
      if (drag?.measure !== undefined) {
        this.cursor = near(this.session(event.clientX));
        this.span = [drag.measure, this.cursor];
        this.later();
        return;
      }
      if (drag?.view) {
        const moved = event.clientX - drag.x;
        if (!drag.moved && Math.abs(moved) < 4) return;
        drag.moved = true;
        plot.classList.add('moving');
        this.cursor = null;
        const each = (drag.view[1] - drag.view[0]) / this.inner();
        this.set(drag.view.map((v) => v - moved * each));
        return;
      }
      if (event.target.closest('.event-card')) return;
      this.cursor = near(this.session(event.clientX));
      this.later();
    });

    const release = (event) => {
      if (!fingers.delete(event.pointerId)) return;
      plot.classList.remove('moving');
      if (drag && !drag.moved && !drag.pinch && drag.measure === undefined) {
        this.close();
        this.span = null;
      }
      if (drag?.measure !== undefined && this.span?.[0] === this.span?.[1]) this.span = null;
      drag = null;
      this.later();
    };
    plot.addEventListener('pointerup', release);
    plot.addEventListener('pointercancel', release);
    plot.addEventListener('pointerleave', (event) => {
      if (drag || event.pointerType === 'touch') return;
      this.cursor = null;
      this.later();
    });

    plot.addEventListener('wheel', (event) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        this.zoom(Math.exp(clamp(event.deltaY, -60, 60) * 0.008), this.session(event.clientX));
      } else if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        event.preventDefault();
        const by = (event.deltaX / this.inner()) * (this.view[1] - this.view[0]);
        this.set(this.view.map((v) => v + by));
      }
    }, { passive: false });
    plot.addEventListener('dblclick', (event) => {
      if (event.target.closest('button, a, .event-card') || this.measuring) return;
      this.zoom(0.5, this.session(event.clientX), true);
    });

    plot.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        this.close(true);
        this.span = null;
        this.cursor = null;
        this.draw();
        return;
      }
      if (event.target !== plot || event.ctrlKey || event.metaKey || event.altKey) return;
      const list = this.sets[this.by];
      const here = this.cursor ?? clamp(Math.floor(this.view[1]), 0, this.n - 1);
      const at = list.findIndex((c) => here <= c.last);
      const to = (k) => {
        const next = list[clamp(k, 0, list.length - 1)].last;
        if (event.shiftKey) this.span = [this.span?.[0] ?? here, next];
        else this.span = null;
        this.cursor = next;
        const [a, b] = this.view;
        if (next < a + 1) this.set([next - 1, next - 1 + b - a]);
        else if (next > b - 1) this.set([next + 1 - (b - a), next + 1]);
        else this.later();
        this.speak = true;
      };
      const keys = {
        ArrowLeft: () => to(this.cursor === null ? at : at - 1),
        ArrowRight: () => to(this.cursor === null ? at : at + 1),
        Home: () => to(0),
        End: () => to(list.length - 1),
        '+': () => this.zoom(0.6, this.cursor ?? undefined, true),
        '=': () => this.zoom(0.6, this.cursor ?? undefined, true),
        '-': () => this.zoom(1 / 0.6, this.cursor ?? undefined, true),
      };
      if (!keys[event.key]) return;
      event.preventDefault();
      keys[event.key]();
    });
  }

  bindNavigator() {
    const { nav } = this;
    let drag = null;
    const at = (event) => {
      const box = nav.getBoundingClientRect();
      return -1 + ((event.clientX - box.left) / box.width) * (this.n + 2);
    };
    const hit = (event) => {
      const k = at(event);
      const reach = (event.pointerType === 'touch' ? 22 : 10) * ((this.n + 2) / nav.clientWidth);
      const [a, b] = this.view;
      const [da, db] = [Math.abs(k - a), Math.abs(k - b)];
      if (Math.min(da, db) < reach && !(k > a + reach / 2 && k < b - reach / 2 && b - a < reach * 3)) return da < db ? 'a' : 'b';
      return k > a && k < b ? 'move' : 'jump';
    };
    nav.addEventListener('pointerdown', (event) => {
      if (event.button > 0) return;
      nav.setPointerCapture(event.pointerId);
      const kind = hit(event);
      if (kind === 'jump') {
        const half = (this.view[1] - this.view[0]) / 2;
        this.set([at(event) - half, at(event) + half]);
      }
      this.span = null;
      this.cursor = null;
      drag = { kind: kind === 'jump' ? 'move' : kind, from: at(event), view: this.view };
    });
    nav.addEventListener('pointermove', (event) => {
      if (!drag) {
        nav.style.cursor = { a: 'ew-resize', b: 'ew-resize', move: 'grab', jump: 'pointer' }[hit(event)];
        return;
      }
      const by = at(event) - drag.from;
      const [a, b] = drag.view;
      const least = NARROWEST[this.by];
      if (drag.kind === 'move') this.set([a + by, b + by]);
      else if (drag.kind === 'a') this.set([clamp(a + by, -1, b - least), b]);
      else this.set([a, clamp(b + by, a + least, this.n + 1)]);
    });
    const end = () => (drag = null);
    nav.addEventListener('pointerup', end);
    nav.addEventListener('pointercancel', end);
  }

  // ---------------------------------------------------------- news

  /** Open one event, bringing it into view first. */
  show(n) {
    const { k } = this.events[n];
    this.open = n;
    this.span = null;
    this.cursor = null;
    const [a, b] = this.view;
    if (k < a + (b - a) * 0.08 || k > b - (b - a) * 0.08) this.go([k - (b - a) / 2, k + (b - a) / 2]);
    else this.draw();
  }

  /** Jump to an event from elsewhere on the page. */
  visit(n) {
    const { k } = this.events[n];
    this.open = n;
    this.by = fitting(80, this.inner());
    this.go([k - 40, k + 40]);
    this.focusCard = true;
  }

  /** Show a stretch of sessions chosen elsewhere on the page. */
  look([a, b]) {
    this.close();
    this.by = fitting(b - a, this.inner());
    this.go([a, b]);
  }

  close(refocus = false) {
    if (this.open < 0) return;
    const was = this.open;
    this.open = -1;
    this.card.hidden = true;
    this.shown = -1;
    this.draw();
    if (refocus) (([...this.markers.values()].find((m) => m.members.includes(was))?.button) ?? this.plot).focus({ preventScroll: true });
  }

  fillCard() {
    if (this.shown === this.open) return;
    this.shown = this.open;
    const { event, n } = this.events[this.open];
    const session = this.f.session(event);
    const step = (by, label, path) => {
      const button = html('button', 'small-round');
      button.type = 'button';
      button.setAttribute('aria-label', label);
      const icon = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
      icon.append(svg('path', { d: path }));
      button.append(icon);
      button.disabled = by && !this.events[n + by];
      button.addEventListener('click', () => {
        if (!by) return this.close(true);
        this.focusCard = label; // stay on the same button in the next card
        this.show(n + by);
      });
      return button;
    };
    const head = html('div', 'event-card-head');
    head.append(
      html('span', '', longDate(event.date)),
      step(-1, 'Earlier news', 'M14.5 6l-6 6 6 6'),
      step(1, 'Later news', 'M9.5 6l6 6-6 6'),
      step(0, 'Close', 'M7 7l10 10M17 7L7 17'),
    );
    const foot = html('p', 'event-card-foot');
    foot.append(moveLabel(this.f.move(session), session === event.date ? 'S&P 500 that day' : `S&P 500 on ${shortDate(session)}`), link(event.source[0], event.source[1]));
    this.card.replaceChildren(head, html('h3', '', event.title), html('p', '', event.text), foot);
  }

  // ---------------------------------------------------------- drawing

  draw() {
    const W = this.plot.clientWidth;
    const H = this.plot.clientHeight;
    if (!W || !H) return;
    const small = W < 600;
    const [a, b] = this.view;
    const right = this.inner();
    const floor = H - 26;
    const paneTop = this.pane ? floor - (small ? 70 : 92) : floor;
    const bottom = this.pane ? paneTop - 18 : floor; // where the price area ends
    const lane = bottom - 16; // where the news dots sit
    const top = 44;
    const x = scale(a, b, 0, right);

    const list = this.sets[this.by].filter((c) => c.last >= a - 0.5 && c.first <= b + 0.5);
    const high = list.reduce((m, c) => (c.high > m.high ? c : m));
    const low = list.reduce((m, c) => (c.low < m.low ? c : m));
    const room = Math.max((high.high - low.low) * 0.06, 0.8);
    const y = scale(low.low - room, high.high + room, lane - 34, top);

    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const clip = svg('clipPath', { id: 'plot-area' });
    clip.append(svg('rect', { x: 0, y: 0, width: right, height: H }));
    root.append(clip);
    const inside = svg('g', { 'clip-path': 'url(#plot-area)' });

    // Level lines and the price axis
    for (const v of ticks(low.low - room, high.high + room, small ? 4 : 6)) {
      if (y(v) > lane - 14) continue;
      root.append(svg('line', { x1: 0, x2: right, y1: y(v), y2: y(v), class: v === 100 ? 'ref' : 'grid' }));
      root.append(svg('text', { x: right + 8, y: y(v) + 4, class: v === 100 ? 'mark-text' : '' }, v));
    }
    for (const { k, label } of sessionTicks(this.index, a, b, right / (small ? 58 : 84))) {
      const px = x(k);
      if (px < 18 || px > right - 14) continue;
      root.append(svg('line', { x1: px, x2: px, y1: top, y2: floor, class: 'grid faint' }));
      root.append(svg('text', { x: px, y: H - 7, 'text-anchor': 'middle' }, label));
    }

    this.drawPane(root, inside, x, right, paneTop, floor);
    if (this.span) {
      const [from, to] = [...this.span].sort((p, q) => p - q);
      inside.append(svg('rect', { x: x(from), y: top - 10, width: x(to) - x(from), height: bottom - top + 10, class: 'span' }));
      for (const k of [from, to]) inside.append(svg('line', { x1: x(k), x2: x(k), y1: top - 10, y2: bottom, class: 'span-edge' }));
    }
    inside.append(...candleMarks(list, x, y));

    // Name the extremes on screen
    for (const [c, value, dy] of [[high, high.high, -9], [low, low.low, 18]]) {
      const px = x((c.first + c.last) / 2);
      const near = px < 60 ? 'start' : px > right - 60 ? 'end' : 'middle';
      inside.append(svg('text', { x: clamp(px, 4, right - 4), y: y(value) + dy, 'text-anchor': near, class: 'mark-text' }, value.toFixed(1)));
    }

    // The latest close, on the axis
    const last = this.sets[this.by].at(-1);
    if (last.last <= b && this.cursor === null) this.tag(root, right, y(last.close), last.close.toFixed(1), W, last.close >= last.open ? 'up' : 'down');

    if (this.open >= 0) {
      const px = x(this.events[this.open].k);
      if (px >= 0 && px <= right) inside.append(svg('line', { x1: px, x2: px, y1: top, y2: lane - 10, class: 'news-line' }));
    }

    // Crosshair
    const chosen = this.cursor === null ? null : this.sets[this.by].find((c) => this.cursor <= c.last);
    if (chosen && chosen.last >= a && chosen.first <= b) {
      const px = clamp(x((chosen.first + chosen.last) / 2), 0, right);
      root.append(svg('line', { x1: px, x2: px, y1: top, y2: floor, class: 'cross' }));
      root.append(svg('line', { x1: 0, x2: right, y1: y(chosen.close), y2: y(chosen.close), class: 'cross' }));
      this.tag(root, right, y(chosen.close), chosen.close.toFixed(1), W);
    }
    root.append(inside);
    this.art.replaceChildren(root);

    this.read(chosen ?? list.at(-1), small);
    this.drawMeasure(x, right, top);
    this.drawMarkers(x, right, lane);
    this.placeCard(x, right, W, lane, top);
    this.drawNavigator();
  }

  tag(root, left, at, text, W, side = '') {
    root.append(
      svg('rect', { x: left + 2, y: at - 11, width: W - left - 2, height: 22, rx: 6, class: `tag ${side}` }),
      svg('text', { x: left + 8, y: at + 4.5, class: 'tag-text' }, text),
    );
  }

  read(candle, small) {
    const change = (candle.close / candle.open - 1) * 100;
    const flat = /^\+?0\.0%$/.test(signed(change));
    const parts = [['Open', candle.open], ['High', candle.high], ['Low', candle.low], ['Close', candle.close]].map(([name, v]) => {
      const part = html('span', '', `${small ? name[0] : name} `);
      part.append(html('b', '', v.toFixed(1)));
      return part;
    });
    this.readout.setAttribute('aria-live', this.speak ? 'polite' : 'off');
    this.speak = false;
    this.readout.replaceChildren(html('strong', '', candleName(candle, this.by)), ...parts, html('b', flat ? '' : change > 0 ? 'up' : 'down', signed(change)));
  }

  drawPane(root, inside, x, right, top, floor) {
    if (!this.pane) return;
    const { points, name, format, most } = this.pane;
    const y = scale(0, most, floor, top + 20);
    let d = '';
    for (const [date, value] of points) {
      const px = x(this.where(date));
      if (px > right + 400) break;
      if (px < -400) {
        d = `M${px.toFixed(1)} ${y(value).toFixed(1)}`;
        continue;
      }
      d += d ? `H${px.toFixed(1)}V${y(value).toFixed(1)}` : `M${px.toFixed(1)} ${y(value).toFixed(1)}`;
    }
    const end = Math.min(right, x(this.n - 0.5));
    d += `H${end.toFixed(1)}`;
    root.append(svg('line', { x1: 0, x2: right, y1: top - 4, y2: top - 4, class: 'grid' }));
    const start = d.slice(1, d.indexOf(' '));
    inside.append(svg('path', { d: `${d}V${floor}H${start}Z`, class: 'wash' }), svg('path', { d, class: 'line', stroke: 'var(--blue)' }));
    const k = clamp(this.cursor ?? Math.floor(this.view[1]), 0, this.n - 1);
    const [, value] = pointAt(points, time(this.index[k][0]));
    const text = svg('text', { x: 0, y: top + 13, class: 'mark-text pane-name' }, `${name} `);
    text.append(svg('tspan', { class: 'pane-value' }, format(value)));
    root.append(text);
  }

  drawMeasure(x, right, top) {
    if (!this.span) {
      this.badge.hidden = true;
      return;
    }
    const [from, to] = [...this.span].sort((p, q) => p - q);
    const change = (this.index[to][1] / this.index[from][1] - 1) * 100;
    const sessions = to - from;
    this.badge.hidden = false;
    this.badge.replaceChildren(
      html('b', change < 0 ? 'down' : 'up', signed(change)),
      html('span', '', `${shortDate(this.index[from][0])} to ${shortDate(this.index[to][0])}, ${sessions.toLocaleString('en-US')} ${sessions === 1 ? 'session' : 'sessions'}`),
      html('span', '', `$1,000 becomes $${Math.round(1000 * (1 + change / 100)).toLocaleString('en-US')}`),
    );
    const w = this.badge.offsetWidth;
    const middle = (clamp(x(from), 0, right) + clamp(x(to), 0, right)) / 2;
    this.badge.style.transform = `translate(${clamp(middle - w / 2, 0, Math.max(0, right - w))}px, ${top - 4}px)`;
  }

  drawMarkers(x, right, lane) {
    const seen = this.events.map((e) => ({ ...e, x: x(e.k) })).filter((e) => e.x >= 4 && e.x <= right - 4);
    const groups = cluster(seen, 30);
    const keep = new Set();
    for (const group of groups) {
      const members = group.items.map((i) => i.n);
      const key = members.join();
      keep.add(key);
      let marker = this.markers.get(key);
      if (!marker) {
        const button = html('button', members.length > 1 ? 'marker many' : 'marker');
        button.type = 'button';
        button.append(html('span', '', members.length > 1 ? members.length : ''));
        const { event } = this.events[members[0]];
        button.setAttribute('aria-label', members.length > 1 ? `${members.length} news items from ${longDate(event.date)}` : `${event.title}, ${longDate(event.date)}`);
        if (members.length === 1) button.title = event.title;
        button.addEventListener('click', () => {
          if (members.length === 1) {
            this.show(members[0]);
            this.focusCard = true;
            this.draw();
            return;
          }
          // Open a cluster by zooming until its members come apart.
          const [first, final] = [this.events[members[0]].k, this.events[members.at(-1)].k];
          const spare = Math.max(6, (final - first) * 0.35);
          this.by = fitting(final - first + spare * 2, this.inner());
          this.open = members[0];
          this.go([first - spare, final + spare]);
        });
        marker = { button, members };
        this.markers.set(key, marker);
        this.layer.append(button);
      }
      marker.button.classList.toggle('on', members.includes(this.open));
      marker.button.style.transform = `translate(${group.x - 15}px, ${lane - 15}px)`;
    }
    for (const [key, { button }] of this.markers) {
      if (keep.has(key)) continue;
      if (button === document.activeElement) this.plot.focus({ preventScroll: true });
      button.remove();
      this.markers.delete(key);
    }
  }

  placeCard(x, right, W, lane, top) {
    if (this.open < 0) return;
    this.fillCard();
    this.card.hidden = false;
    const w = this.card.offsetWidth;
    const h = this.card.offsetHeight;
    const px = x(this.events[this.open].k);
    const beside = px + 20 + w <= right ? px + 20 : px - 20 - w >= 0 ? px - 20 - w : clamp(px - w / 2, 0, Math.max(0, right - w));
    // On a phone the card sits under the candles, so the day stays in view.
    this.card.style.transform = W < 600 ? `translate(0, ${lane + 20}px)` : `translate(${beside}px, ${Math.max(top - 6, lane - 24 - h)}px)`;
    if (this.focusCard) {
      const wanted = [...this.card.querySelectorAll('button:not(:disabled)')];
      (wanted.find((button) => button.ariaLabel === this.focusCard) ?? wanted[0]).focus({ preventScroll: true });
      this.focusCard = null;
    }
  }

  drawNavigator() {
    const W = this.nav.clientWidth;
    const H = this.nav.clientHeight;
    if (!W) return;
    const x = scale(-1, this.n + 1, 0, W);
    if (this.navWidth !== W) {
      this.navWidth = W;
      const values = this.index.map(([, v]) => v);
      const y = scale(Math.min(...values), Math.max(...values), H - 6, 6);
      const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
      root.append(svg('path', { class: 'nav-line', d: this.index.map(([, v], k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('') }));
      this.window = html('div', 'window');
      this.window.append(html('i'), html('i'));
      this.nav.replaceChildren(root, this.window);
    }
    const [a, b] = this.view;
    this.window.style.left = `${x(a)}px`;
    this.window.style.width = `${Math.max(16, x(b) - x(a))}px`;
  }
}
