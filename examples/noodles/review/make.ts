// Writes content.json for one version of the noodle bar: node make.ts 1   or   node make.ts 2
// A small script like this is worth it when a page has many things, or is made more than once.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const v = Number(process.argv[2] ?? 2), shot = (size: string, name: string) => `shots/${size}/${name}.png`;
const decide = [
  ...(v === 1 ? [{ id: 'D1', name: 'When do we ask for the phone number?', text: 'Now: at the start, as part of an account with name, email and password.',
    options: { A: 'At the start, with an account', B: 'At payment, as one field', C: 'Never. The number on the screen is enough' }, advice: 'B', why: 'We only need it to say that the bowl is ready. An account costs three fields before anyone has eaten.' }] : []),
  { id: 'D2', name: 'Where does the bowl go on a computer?', text: 'The phone looks the same either way.',
    options: { A: { text: 'At the side, large and cut off', pic: shot('desktop', 'home-side') }, B: { text: 'Below, with the words in the middle', pic: shot('desktop', 'home-middle') } }, advice: 'A', why: 'The headline can be larger, and the egg stays in the picture.' },
  ...(v === 2 ? [{ id: 'D3', name: 'What happens when a bowl sells out while it is in a basket?', text: 'Now: nothing. The person pays for a bowl that does not exist.',
    options: { A: 'Say so in the basket and offer the nearest bowl', B: 'Keep one bowl for each open basket, for 10 minutes' }, advice: 'A', why: 'With B, a full basket that nobody pays for blocks the kitchen at its busiest hour.' }] : [])];

const pages = [['home', 'phone', 'Home, phone', 'The first thing people see.'], ['home', 'desktop', 'Home, computer', 'The first thing people see.'], ['menu', 'phone', 'Menu, phone', 'Six bowls. One is sold out.'], ['menu', 'desktop', 'Menu, computer', 'Six bowls. One is sold out.'],
  ['bowl', 'phone', 'One bowl, phone', 'Noodles, how hot, and what else goes in.'], ['basket', 'phone', 'Basket, phone', 'Two bowls and the time to pick them up.'], ['pay', 'phone', 'Payment, phone', 'The last step before cooking starts.'], ['ready', 'phone', 'Your number, phone', 'What people show at the counter.']] as const;
const states = [['declined', 'Card declined', 'Nothing was paid, and the bowls are kept.'], ['closed', 'Kitchen closed', 'Before 18:00 and after 3:00.']] as const;
const thing = (id: string, name: string, text: string, pic: string, more = {}) => ({ id, name, text, tick: true, pics: [pic], ...more });

const words = [['choose', 'Choose a bowl', 'เลือกก๋วยเตี๋ยว'], ['add', 'Add to basket', v === 1 ? 'หยิบใส่รถเข็น' : 'ใส่ตะกร้า'], ['pay', 'Go to payment', 'ไปชำระเงิน'], ['counter', 'Pay at the counter', 'จ่ายที่ร้าน'], ['sold', 'Sold out', 'หมดแล้ว'], ['no', 'The bank said no to this card', 'ธนาคารไม่อนุมัติบัตรนี้'], ['ready', 'Show this number at the counter', 'แสดงหมายเลขนี้ที่เคาน์เตอร์'],
  ...(v === 2 ? [['closes', 'Kitchen closes at 3:00', 'ครัวปิดตี 3']] : [])] as [string, string, string][];

const step = (id: string, name: string, text: string, next: [string, string][], kind = 'step') => ({ id: 'F-' + id, name, text, kind, next: next.map(([to, label]) => ({ to: 'F-' + to, label })), pics: [shot('phone', id)] });
const flow = [step('home', 'Open the page', 'No account is needed to look.', [['menu', ''], ['closed', 'Kitchen closed']], 'start'), step('menu', 'Choose a bowl', 'Sold out bowls stay in the list, in gray.', [['bowl', '']]), step('bowl', 'Make it yours', 'Noodles, how hot, and more.', [['basket', '']]),
  step('basket', 'Check the basket', 'Shows when the bowls are ready.', [['pay', 'Go on'], ['menu', 'Another bowl']]), step('pay', 'Pay', v === 2 ? 'Card, or money at the counter.' : 'An account comes first.', [['ready', 'Paid'], ['declined', 'Declined']]), step('ready', 'Show the number', '47, and the time.', [], 'end'),
  step('declined', 'Card declined', 'The bowls are kept until 1:20.', [['pay', 'Try again'], ['ready', 'Pay at counter']]), step('closed', 'Kitchen closed', 'Order now for the evening.', [['menu', 'For tonight']])];

const numbers = [['open', 'Open', '18:00 to 3:00'], ['last', 'Last order', '2:40'], ['wait', 'Time until a bowl is ready', '12 minutes'], ['most', 'Most bowls in one order', '8'], ['keep', 'How long a basket is kept after a declined card', '7 minutes']];
writeFileSync(join(import.meta.dirname, 'content.json'), JSON.stringify({ project: 'Red Stool Noodles', id: 'example-noodles', lang2: 'th', theme: { accent: '#c22534', mode: 'light' }, leftOut: [{ what: 'Plans and decisions', why: 'This example is about ordering a bowl, and nothing else', all: true }], parts: [
  { id: 'decide', name: 'Decide', group: 'Your turn', say: 'Questions only you can answer.', items: decide },
  { id: 'pages', name: 'Pages', group: 'Your turn', say: 'Every page. Tick what is good, comment on the rest.', layout: 'grid', items: pages.map(([p, s, n, t]) => thing(`P-${p}-${s}`, n, t, shot(s, p), { tags: [s] })) },
  { id: 'states', name: 'When something goes wrong', group: 'Your turn', say: 'Pages that nobody hopes to see.', layout: 'grid', items: states.map(([p, n, t]) => thing('S-' + p, n, t, shot('phone', p))) },
  { id: 'words', name: 'Words', group: 'Your turn', say: 'I wrote the Thai myself, so please read it.', seen: 'shots/words.json', cols: ['Where', 'English', 'ไทย'], colLangs: ['en', 'en', 'th'], items: words.map(([k, en, th]) => ({ id: 'W-' + k, cells: [['sold', 'no', 'ready', 'closes'].includes(k) ? 'Text' : 'Button', en, th], tick: true })) },
  { id: 'flow', name: 'From hungry to eating', group: 'To look up', say: 'The whole way, with the ways back.', flow: true, items: flow },
  { id: 'numbers', name: 'Numbers', group: 'To look up', say: 'Every rule with a number.', cols: ['Rule', 'Now'], items: numbers.map(([k, a, b]) => ({ id: 'N-' + k, cells: [a, b] })) }] }, null, 1) + '\n');
