import { groupByCompany } from './companies';
import { deletionQuestion } from './delete';
import { demoInvestments } from './demo-data';
import { formatDate, formatMoney } from './format';

const companies = groupByCompany(demoInvestments());
const company = (name: string) => companies.find((one) => one.name === name)!;
const bramblebot = company('Bramblebot Robotics'); // 3 rounds, newest first
const kettle = company('Lumi Kettle'); // 1 round

const pounds = (amount: number) => formatMoney(amount, 'GBP');
const UNDONE = 'This can’t be undone.';

test('names the only round of a company', () => {
  expect(deletionQuestion(kettle, kettle.rounds)).toBe(
    `Delete Lumi Kettle, with its only round, the one of ${formatDate('2022-02-02')} ` +
      `(${formatMoney(350, 'EUR')})? ${UNDONE}`,
  );
});

test('says how many rounds go when all of them do', () => {
  expect(deletionQuestion(bramblebot, bramblebot.rounds)).toBe(
    `Delete Bramblebot Robotics with all 3 rounds? ${UNDONE}`,
  );
});

test('says which round goes and how many stay', () => {
  expect(deletionQuestion(bramblebot, bramblebot.rounds.slice(0, 1))).toBe(
    `Delete the round of ${formatDate('2024-05-20')} (${pounds(300)}) of Bramblebot Robotics? ` +
      `The other 2 stay. ${UNDONE}`,
  );
});

test('lists the dates when several rounds go and some stay', () => {
  expect(deletionQuestion(bramblebot, bramblebot.rounds.slice(1))).toBe(
    `Delete 2 of the 3 rounds of Bramblebot Robotics (${formatDate('2022-09-05')}, ` +
      `${formatDate('2020-02-14')})? The other one stays. ${UNDONE}`,
  );
});

test('copes with a round without a date', () => {
  const undated = { ...kettle.rounds[0]!, date: '' };
  expect(deletionQuestion({ ...kettle, rounds: [undated] }, [undated])).toContain(
    'the one without a date (',
  );
});
