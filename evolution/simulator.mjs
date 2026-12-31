import {DAY} from './scenarios.mjs';
import {advance, apply, inspect, newRun, restore} from './engine.mjs';

export const STORAGE_KEY = 'wave.evolution.simulation.v1';

export class Simulator {
  constructor(store) {
    this.store = store;
    this.run = newRun();
    this.speed = 1;
    this.running = false;
    this.viewTime = null;
    this.remainder = 0;
    this.saved = false;
    this.stored = null;
    this.message = '';
    try {
      this.stored = store?.getItem(STORAGE_KEY) ?? null;
      if (this.stored) this.run = restore(this.stored);
      this.saved = Boolean(this.stored);
    } catch {
      this.message = 'Сохранение не прочитано. Можно восстановить прогон из файла.';
    }
  }

  save() {
    try {
      if (!this.store || (this.store.getItem(STORAGE_KEY) ?? null) !== this.stored) {
        this.saved = false;
        return;
      }
      const serialized = this.serialize();
      this.store.setItem(STORAGE_KEY, serialized);
      this.stored = serialized;
      this.saved = true;
    } catch {
      this.saved = false;
    }
  }

  serialize() {
    return JSON.stringify(this.run);
  }

  reset(scenario = this.run.scenario) {
    this.run = newRun(scenario);
    this.pause();
    this.viewTime = null;
    this.remainder = 0;
    this.save();
  }

  load(serialized) {
    const run = restore(serialized);
    this.pause();
    this.run = run;
    this.viewTime = null;
    this.remainder = 0;
    this.save();
  }

  start() {
    this.viewTime = null;
    this.running = this.run.time < 90 * DAY;
  }

  pause() {
    this.running = false;
  }

  tick(seconds) {
    if (!this.running || !Number.isFinite(seconds) || seconds <= 0) return;
    if (!Number.isFinite(this.speed) || this.speed <= 0) throw Error('Invalid simulation speed.');
    const remaining = 90 * DAY - this.run.time;
    // Bound the increment before multiplication, including huge finite clock inputs.
    const total = seconds >= remaining / this.speed / DAY ? remaining :
      Math.min(remaining, this.remainder + seconds * this.speed * DAY);
    this.remainder = total % 1;
    const next = Math.min(this.run.time + Math.floor(total), 90 * DAY);
    if (next !== this.run.time) {
      this.run = advance(this.run, next);
      this.save();
    }
    if (next === 90 * DAY) this.pause();
  }

  checkpoint(day) {
    const time = typeof day === 'number' ? day * DAY : NaN;
    if (!Number.isInteger(time) || time < 0 || time > 90 * DAY) {
      throw new Error('Контрольный момент должен быть между днями 0 и 90.');
    }
    this.pause();
    if (time < this.run.time) {
      this.viewTime = time;
      return;
    }
    this.run = advance(this.run, time);
    this.viewTime = null;
    this.remainder = 0;
    this.save();
  }

  command(command) {
    if (this.viewTime !== null) throw new Error('Вернитесь к текущему моменту прогона.');
    this.run = apply(this.run, command);
    this.pause();
    this.save();
  }

  snapshot() {
    return inspect(this.run, this.viewTime ?? this.run.time);
  }
}
