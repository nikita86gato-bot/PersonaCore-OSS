import {DAY} from './scenarios.mjs';

export const LIMITS = Object.freeze({
  importBytes: 256 * 1024,
  actions: 256,
  actionKeyLength: 4096,
  idLength: 256,
  runTime: 90 * DAY,
  experienceTime: 730 * DAY,
  batches: 1000,
  events: 10000,
  cards: 10000,
});

export const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export const timeWithin = (time, maximum = LIMITS.experienceTime) =>
  Number.isSafeInteger(time) && time >= 0 && time <= maximum;
export const identity = value =>
  (typeof value === 'string' && value.length > 0 && value.length <= LIMITS.idLength) ||
  (Number.isSafeInteger(value) && value > 0);

export function arrayWithin(value, maximum, name) {
  if (!Array.isArray(value) || value.length > maximum ||
      Object.keys(value).length !== value.length ||
      Object.keys(value).some((key, index) => key !== String(index))) {
    throw Error(`Invalid ${name} collection.`);
  }
}
