// Writes content.json and the lists of screenshots for one state of the clinic: node make.ts 1, 2 or 3
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const v = Number(process.argv[2] ?? 3), here = (f: string) => join(import.meta.dirname, f), write = (f: string, x: unknown) => writeFileSync(here(f), JSON.stringify(x, null, 1) + '\n');
type Three = [id: string, name: string, text: string];
const PHONE: Three[] = [['who', 'Who is coming', 'The animals this client has.'], ['why', 'What is wrong', 'The two red ones are emergencies.'], ['when', 'When', 'Free times for a visit of 20 minutes.'], ['confirm', 'Is this right', 'The last look before booking.'], ['booked', 'Booked', 'With what to bring.']];
const TROUBLE: Three[] = [['urgent', 'Not breathing well', 'What the client sees after choosing an emergency.'], ['full', 'No times left', 'With a way out.']], DESK: Three[] = [['today', 'Today', 'What reception has open all day.'], ['patient', 'One animal', 'Its visits so far.']];
const ANIMALS: Three[] = [['luna', 'Luna', 'Every page of a booking'], ['miso', 'Miso', 'Who is coming, Today'], ['pip', 'Pip', 'Who is coming, Today'], ['rex', 'Rex', 'Today'], ['olive', 'Olive', 'Today']];
const shots = (name: string, size: [number, number], pages: string[]) => write(`shots-${name}.json`, { out: 'shots', sizes: { [name]: size }, pages: pages.map((p) => ({ id: p.split('=').at(-1), url: `../app/index.html?v=${v}&page=${p}`, wait: 50 })) });
shots('phone', [390, 844], [...PHONE, ...TROUBLE].map(([id]) => id)); shots('computer', [1280, 800], DESK.map(([id]) => id)); shots('sheet', [760, 330], ['buttons']); shots('animal', [400, 400], ANIMALS.map(([id]) => 'animal&who=' + id));
const thing = (size: string) => ([id, name, text]: Three) => ({ id: 'P-' + id, name, text, tick: true, pics: [`shots/${size}/${id}.png`] });

const decide = [
  ...(v === 1 ? [{ id: 'D1', name: 'A client chooses “Not breathing well”. What happens?', text: 'Now: they can pick a time, even one next week.', options: { A: 'Booking stops, and they see the number to call', B: 'They get the next free time today', C: 'Booking goes on, and reception gets an alarm' }, advice: 'A', why: 'An animal that can’t breathe can’t wait for a free time, and B and C both let the client believe that it can.' }] : []),
  ...(v < 3 ? [{ id: 'D2', name: 'Who may see the invoices?', text: 'Now: everybody who works here.', options: { A: 'Reception and the owner', B: 'Everybody, as now' }, advice: 'A', why: 'The nurses never use them, and they show what clients owe.' }] : [])];
const rabies = v !== 2 ? '€48' : '€45'; // the mistake of round 2: an old price list was used when all prices moved into one file
const prices: Three[] = [['visit', 'Visit, 20 minutes', '€42'], ['rabies', 'Rabies vaccine', rabies], ['claws', 'Claws', '€14'], ['teeth', 'Teeth cleaned', '€190'], ['chip', 'Chip', '€38'], ['night', 'At night, on top', '€85']];
const usted = v > 1;
const words: Three[] = [['who', 'Who is coming?', '¿Quién viene?'], ['booked', 'See you on Tuesday at 9:00', usted ? 'Le esperamos el martes a las 9:00' : 'Te esperamos el martes a las 9:00'],
  ['remind', 'Luna has an appointment tomorrow at 9:00. Are you coming?', 'Luna tiene cita mañana a las 9:00. ' + (usted ? '¿Va a venir?' : '¿Vas a venir?')], ['cancel', 'Do you want to cancel the appointment?', usted ? '¿Quiere anular la cita?' : '¿Quieres anular la cita?'],
  ['full', 'No times left on Tuesday', 'No quedan horas el martes'], ['urgent', 'Call us now. Don’t wait for an appointment.', usted ? 'Llámenos ya. No espere a tener cita.' : 'Llámanos ya. No esperes a tener cita.']];
const see = v === 3 ? 'no' : 'yes', may = [['times', 'Move a visit', 'yes', 'yes', 'yes'], ['notes', 'Read medical notes', 'no', 'yes', 'yes'], ['write', 'Write medical notes', 'no', 'yes', 'no'], ['invoices', 'See invoices', 'yes', see, see], ['delete', 'Delete a client', 'no', 'no', 'no']];
const step = (id: string, name: string, text: string, next: [string, string][], kind = 'step') => ({ id: 'F-' + id, name, text, kind, pics: [`shots/phone/${id}.png`], next: next.map(([to, label]) => ({ to: 'F-' + to, label })) });
const flow = [step('who', 'Who is coming', 'One animal for each booking.', [['why', '']], 'start'), step('why', 'What is wrong', 'Decides how long the visit is.', [['when', 'Can wait'], ['urgent', 'Emergency']]), step('when', 'When', 'Four days at a time.', [['confirm', 'Time chosen'], ['full', 'Nothing free']]),
  step('confirm', 'Is this right', 'With the price.', [['booked', 'Book it'], ['when', 'Change']]), step('booked', 'Booked', 'And a message one day before.', [], 'end'),
  v > 1 ? step('urgent', 'Emergency', 'The number to call.', [['why', 'Not urgent']], 'end') : step('urgent', 'Emergency', 'Booking goes on as always.', [['confirm', 'Time chosen']]), step('full', 'Nothing free', 'The next free time, or a message.', [['confirm', 'Take it']])];
const css = Object.fromEntries([...readFileSync(here('../app/index.html'), 'utf8').matchAll(/--(\w+):(#\w{6})/g)].map((m) => [m[1], m[2]])); // the colors come from the app itself
const look = [{ id: 'K-colors', name: 'Colors', text: 'Red is only for emergencies.', colors: [['Text', css.ink], ['Main button', css.deep], ['Choices', css.lav], ['Top, warnings', css.sun], ['Emergency', css.red], ['Lines', css.line]] },
  { id: 'K-buttons', name: 'Buttons and choices', text: 'At least 58 pixels high, for a thumb that holds a dog.', pics: ['shots/sheet/buttons.png'] }];
const drawings = ANIMALS.map(([id, name, on]) => ({ id: 'A-' + id, name, facts: [['On', on]], pics: [`shots/animal/${id}.png`] }));

const Y = 'Your turn', L = 'The app as it is now', B = 'Behind the app';
write('content.json', { project: 'Northside Vets', id: 'example-clinic', lang2: 'es', theme: { accent: '#5a45c4', mode: 'light' }, leftOut: [{ what: 'Icons and a logo', why: 'The clinic has not chosen a logo, and the app uses drawings instead of icons', part: 'icons' }], parts: [
  ...(decide.length ? [{ id: 'decide', name: 'Decide', group: Y, say: 'Questions only the clinic can answer.', items: decide }] : []),
  { id: 'book', name: 'Booking on a phone', holds: 'screens', group: Y, say: 'What clients see.', layout: 'grid', items: PHONE.map(thing('phone')) }, { id: 'trouble', name: 'When it goes wrong', group: Y, say: 'Emergencies and full days.', layout: 'grid', items: TROUBLE.map(thing('phone')) },
  { id: 'desk', name: 'Reception', group: Y, say: 'What the clinic sees.', items: DESK.map(thing('computer')) }, { id: 'words', name: 'Words', group: Y, say: 'On the pages and in messages.', cols: ['English', 'Español'], colLangs: ['en', 'es'], items: words.map(([k, en, es]) => ({ id: 'W-' + k, cells: [en, es], tick: true })) },
  { id: 'prices', name: 'Prices', group: Y, say: 'As the site will charge them.', cols: ['What', 'Price'], items: prices.map(([k, a, b]) => ({ id: 'N-' + k, cells: [a, b], tick: true })) }, { id: 'flow', name: 'The way to a visit', holds: 'guide', group: L, say: 'Every step, with the ways out.', flow: true, items: flow },
  { id: 'may', name: 'Who may do what', group: L, say: 'The owner may do everything.', cols: ['', 'Reception', 'Vet', 'Nurse'], items: may.map(([k, ...cells]) => ({ id: 'R-' + k, cells })) },
  { id: 'look', name: 'Look', group: L, say: 'The design of the app: colors and buttons.', items: look }, { id: 'assets', name: 'Drawings', group: L, say: `All ${drawings.length} animals.`, layout: 'grid', maxSide: 400, items: drawings },
  { id: 'plans', name: 'Plans', group: B, say: 'What is next, and what is missing.', file: '../docs/plan.md' }, { id: 'decisions', name: 'Decisions', group: B, say: 'What was decided, and why.', file: '../docs/decisions.md' }, { id: 'docs', name: 'What the clinic asked for', group: B, say: 'From the first talk with the clinic.', file: '../docs/brief.md' }] });
