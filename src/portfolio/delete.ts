import type { Company } from './companies';
import { formatDate, formatList, formatMoney } from './format';
import type { Investment } from './types';

const when = ({ date }: Investment) => (date ? `of ${formatDate(date)}` : 'without a date');

/**
 * What is asked before rounds of a company are deleted. The rounds can be fewer than the company
 * has, such as the ones that the filters show, and then it says what stays.
 */
export function deletionQuestion(company: Company, rounds: readonly Investment[]): string {
  const { name } = company;
  const total = company.rounds.length;
  const rest = total - rounds.length;
  const stay = rest === 1 ? 'The other one stays.' : `The other ${rest} stay.`;
  const [first] = rounds;

  let question: string;
  if (rounds.length === 1 && first) {
    const round = `${when(first)} (${formatMoney(first.amountInvested, first.currency)})`;
    question =
      rest === 0
        ? `Delete ${name}, with its only round, the one ${round}?`
        : `Delete the round ${round} of ${name}? ${stay}`;
  } else if (rest === 0) {
    question = `Delete ${name} with all ${total} rounds?`;
  } else {
    const dates = formatList(rounds.map((round) => formatDate(round.date)), rounds.length);
    question = `Delete ${rounds.length} of the ${total} rounds of ${name} (${dates})? ${stay}`;
  }
  return `${question} This can’t be undone.`;
}
