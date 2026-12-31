import {newRun, advance, inspect, apply} from './evolution/engine.mjs';
import {DAY} from './evolution/scenarios.mjs';

let run = advance(newRun('ideas'), 7 * DAY);
const before = inspect(run);
const proposal = before.proposals.find(p => p.target === 'initiative');
console.log('Day 7 | synthetic ideas scenario');
console.log('Current initiative:', before.profile.traits.initiative);
console.log('Proposed initiative:', proposal.before, '->', proposal.after);
console.log('Profile unchanged until explicit approval');
run = apply(run, {type: 'accept', key: proposal.key});
const approved = inspect(run);
console.log('Approved initiative:', approved.profile.traits.initiative);
run = apply(run, {type: 'rollback', id: approved.records.at(-1).id});
console.log('After rollback:', inspect(run).profile.traits.initiative);
