import { COLUMNS, exportCsv } from './columns';
import { parseCsv, stringifyCsv } from './csv';
import { demoInvestments } from './demo-data';
import { editInvestment, editValues, editWebsite, type EditValues } from './edit';
import { parseInvestmentsCsv } from './import-csv';
import { planImport } from './plan-import';
import type { Investment } from './types';

const TODAY = '2025-12-31';
const parse = (text: string) => parseInvestmentsCsv(text, TODAY).valid;

const CROWDCUBE =
  'Company Name,Company Status,Total Amount Invested,Total Number of Shares,Share Price at Issue,' +
  'Share Issue Date,SEIS Share Issue Date';
const REPUBLIC_EUROPE = 'Business,Company Number,Investment made,Shares,Current price,State';
const WEFUNDER =
  'Company,Status,Asset Type,Date Invested,Investment,Current Value,Multiple,Unrealized Returns,' +
  'Realized Returns';

/** Invented rows, written the way each platform writes them. */
const crowdcubeRow = ({ invested = '€150.00', shares = '600', date = '15/01/2025' } = {}) =>
  `PLATYPUS TEST FOUNDRY,Trading,${invested},${shares},€0.25,${date},N/A`;
const republicRow = ({ shares = '80', price = '£2.50', state = 'Active' } = {}) =>
  `Kettle Test Lighthouse,00000000,£200.00,${shares},${price},${state}`;
const wefunderRow = ({ date = '2025-03-12', value = '100.00', status = 'active' } = {}) =>
  `Accordion Test Orchard,${status},company,${date},100.00,${value},1.00,0.00,0.00`;

const download = (header: string, ...rows: string[]) => parse([header, ...rows].join('\n'));
const crowdcube = (...rows: string[]) => download(CROWDCUBE, ...rows);
const republicEurope = (...rows: string[]) => download(REPUBLIC_EUROPE, ...rows);
const wefunder = (...rows: string[]) => download(WEFUNDER, ...rows);

/** Saves a file into what is stored, the way the import screen does. */
function save(stored: readonly Investment[], rows: ReturnType<typeof parse>): Investment[] {
  const next = new Map(stored.map((investment) => [investment.id, investment]));
  for (const { investment } of planImport(stored, rows)) next.set(investment.id, investment);
  return [...next.values()].sort((a, b) => a.date.localeCompare(b.date) || (a.id < b.id ? -1 : 1));
}

function edit(investment: Investment, changes: Partial<EditValues>): Investment {
  const result = editInvestment(investment, { ...editValues(investment), ...changes }, TODAY);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.investment;
}

const actions = (stored: readonly Investment[], rows: ReturnType<typeof parse>) =>
  planImport(stored, rows).map((planned) => planned.action);

describe('changing a round by hand', () => {
  const [stored] = save([], crowdcube(crowdcubeRow())) as [Investment];

  test('marks only what changed', () => {
    const next = edit(stored, { date: '03/01/2025', shares: '500', sharePrice: '0,3' });
    expect(next).toEqual({
      ...stored,
      date: '2025-01-03',
      shares: 500,
      sharePrice: 0.3,
      edited: ['date', 'shares', 'sharePrice'],
    });
    expect(edit(next, { industry: 'Robotics' }).edited).toEqual([
      'industry',
      'date',
      'shares',
      'sharePrice',
    ]);
  });

  test('marks nothing that was not touched, or only written differently', () => {
    expect(edit(stored, {})).toEqual(stored);
    expect(edit(stored, { date: '15/01/2025', sharePrice: '0.2500', shares: ' 600 ' })).toEqual(stored);
  });

  test('takes every field that the downloads leave blank', () => {
    const next = edit(stored, {
      currentValue: '1.234,50',
      valuationDate: '2025-06-30',
      instrument: 'SAFE',
      industry: 'Robotics',
      country: 'Spain',
      status: 'partially_exited',
      proceeds: '50',
    });
    expect(next).toMatchObject({
      currentValue: 1234.5,
      valuationDate: '2025-06-30',
      instrument: 'SAFE',
      industry: 'Robotics',
      country: 'Spain',
      status: 'partially_exited',
      proceeds: 50,
    });
  });

  test('can empty a field', () => {
    expect(edit(stored, { shares: '' })).toMatchObject({ shares: null, edited: ['shares'] });
  });

  test.each<[keyof EditValues, string, string]>([
    ['date', '2026-01-01', 'in the future'],
    ['date', '2025-02-30', 'not a real date'],
    ['date', '', 'required'],
    ['valuationDate', '2026-01-01', 'in the future'],
    ['shares', '-1', 'negative'],
    ['shares', '1,234', 'could mean'],
    ['sharePrice', '€2', 'Leave out currency symbols'],
    ['currentValue', 'lots', 'not a number'],
    ['proceeds', '-5', 'negative'],
  ])('refuses %s "%s", as the import does', (field, value, reason) => {
    const result = editInvestment(stored, { ...editValues(stored), [field]: value }, TODAY);
    expect(result).toMatchObject({ ok: false, errors: { [field]: expect.stringContaining(reason) } });
  });

  test('warns as the import does', () => {
    const result = editInvestment(stored, { ...editValues(stored), shares: '6' }, TODAY);
    expect(result).toMatchObject({ ok: true, warnings: [expect.stringContaining('Shares × share price')] });
  });

  test('can leave a Republic Europe date empty', () => {
    const [round] = save([], republicEurope(republicRow())) as [Investment];
    const dated = edit(round, { date: '2023-04-05' });
    expect(edit(dated, { date: '' })).toMatchObject({ date: '', edited: ['date'] });
  });
});

describe('the same download again, after a change by hand', () => {
  test.each([
    ['Crowdcube', crowdcube(crowdcubeRow()), { date: '2025-01-03', shares: '500', sharePrice: '0.3' }],
    ['Republic Europe', republicEurope(republicRow()), { date: '2023-04-05', shares: '90', currentValue: '999' }],
    ['Wefunder', wefunder(wefunderRow()), { date: '2025-03-01', shares: '20', sharePrice: '5' }],
  ])('from %s changes nothing and adds nothing', (_platform, rows, changes) => {
    const stored = save([], rows);
    const changed = [edit(stored[0]!, changes)];

    const [planned, ...others] = planImport(changed, rows);
    expect(others).toEqual([]);
    expect(planned?.action).toBe('unchanged');
    expect(planned?.investment).toEqual(changed[0]);
    expect(save(changed, rows)).toEqual(changed);
  });

  test('says which changes it left alone', () => {
    const rows = crowdcube(crowdcubeRow());
    const changed = edit(save([], rows)[0]!, { date: '2025-01-03', shares: '500', industry: 'Robotics' });
    // The download has no industry, so there is nothing to say about that.
    expect(planImport([changed], rows)[0]?.kept).toEqual(['date', 'shares']);
  });

  test('keeps the valuation date of a value set by hand', () => {
    const rows = wefunder(wefunderRow());
    const changed = edit(save([], rows)[0]!, { currentValue: '250', valuationDate: '2025-06-30' });
    expect(save([changed], rows)).toEqual([changed]);

    // Also when only the value was changed, and the date was there before.
    const dated = { ...save([], rows)[0]!, valuationDate: '2025-06-30' };
    const revalued = edit(dated, { currentValue: '250' });
    expect(save([revalued], rows)).toEqual([revalued]);
    expect(revalued.valuationDate).toBe('2025-06-30');
  });

  test('keeps two equal purchases apart, also when one moves to the date of the other', () => {
    const rows = crowdcube(
      crowdcubeRow({ date: '15/01/2025', shares: '600' }),
      crowdcubeRow({ date: '20/02/2025', shares: '500' }),
      crowdcubeRow({ date: '20/02/2025', shares: '400' }),
    );
    const stored = save([], rows);
    // The first moves onto the date of the other two, and one of those moves away.
    const changed = [
      edit(stored[0]!, { date: '2025-02-20' }),
      edit(stored[1]!, { date: '2025-03-01' }),
      stored[2]!,
    ];
    expect(actions(changed, rows)).toEqual(['unchanged', 'unchanged', 'unchanged']);
    expect(save(changed, rows)).toHaveLength(3);
  });

  test('still adds a real new purchase on the date the old one had', () => {
    const changed = [edit(save([], crowdcube(crowdcubeRow()))[0]!, { date: '2025-01-03' })];
    const rows = crowdcube(crowdcubeRow(), crowdcubeRow());
    expect(actions(changed, rows)).toEqual(['unchanged', 'add']);
    const all = save(changed, rows);
    expect(new Set(all.map((investment) => investment.id)).size).toBe(2);
  });
});

describe('a round that was first typed into a file, with another date', () => {
  const typed = parse(
    'platform,company,date,currency,amount_invested\n' +
      'Crowdcube,PLATYPUS TEST FOUNDRY,2025-01-02,EUR,150',
  );
  const rows = crowdcube(crowdcubeRow());

  test('is still found after the date is corrected, imported and changed again', () => {
    const corrected = [edit(save([], typed)[0]!, { date: '2025-01-15' })];
    const [planned] = planImport(corrected, rows);
    expect(planned?.investment).toMatchObject({ downloadDate: '2025-01-15', shares: 600 });

    const downloaded = save(corrected, rows);
    const changed = [edit(downloaded[0]!, { date: '2025-01-03' })];
    expect(actions(changed, rows)).toEqual(['unchanged']);
    expect(actions(save([], parse(exportCsv(changed))), rows)).toEqual(['unchanged']);
  });
});

describe('a newer download', () => {
  test('brings what was not changed by hand, and not what was', () => {
    const rows = republicEurope(republicRow());
    const changed = edit(save([], rows)[0]!, { date: '2023-04-05', shares: '90' });
    const [planned] = planImport([changed], republicEurope(republicRow({ price: '£4.00' })));
    expect(planned?.investment).toEqual({ ...changed, currentValue: 320 });
    const exit = republicEurope(republicRow({ state: 'Exited' }));
    expect(planImport([changed], exit)[0]?.investment).toEqual({ ...changed, status: 'exited' });
  });

  test('does not replace a value or status set by hand', () => {
    const rows = wefunder(wefunderRow());
    const changed = edit(save([], rows)[0]!, { currentValue: '250', status: 'partially_exited' });
    for (const [newer, kept] of [
      [wefunder(wefunderRow({ value: '180.00' })), 'currentValue'],
      [wefunder(wefunderRow({ status: 'exited' })), 'status'],
    ] as const) {
      const [planned] = planImport([changed], newer);
      expect(planned?.investment).toMatchObject({ currentValue: 250, status: 'partially_exited' });
      expect(planned?.kept).toEqual([kept]);
    }
  });

  test('brings a new value without the date of the old one', () => {
    const rows = wefunder(wefunderRow());
    const changed = edit(save([], rows)[0]!, { valuationDate: '2025-06-30' });
    expect(save([changed], rows)).toEqual([changed]);
    const [planned] = planImport([changed], wefunder(wefunderRow({ value: '180.00' })));
    expect(planned?.investment).toMatchObject({ currentValue: 180, valuationDate: null });
  });
});

describe('the app’s own CSV file', () => {
  const rows = [
    ...crowdcube(crowdcubeRow()),
    ...republicEurope(republicRow()),
    ...wefunder(wefunderRow()),
  ];
  const downloaded = save([], rows);
  const changed = downloaded.map((investment) =>
    edit(investment, { date: '2023-04-05', shares: '7' }),
  );
  const exported = parse(exportCsv(changed));

  test('lists the changes made by hand, and the date that the download has', () => {
    const [header, ...lines] = exportCsv(changed).trim().split('\r\n');
    expect(header?.replace('\ufeff', '')).toBe(COLUMNS.join(','));
    expect(lines.map((line) => line.split(',').slice(-2).join(','))).toEqual(
      expect.arrayContaining([
        '2025-01-15,date shares',
        'unknown,date shares',
        '2025-03-12,date shares',
      ]),
    );
  });

  test('imported again changes nothing', () => {
    expect(actions(changed, exported)).toEqual(['unchanged', 'unchanged', 'unchanged']);
  });

  test('brings everything back after deleting, so that downloads still match', () => {
    const restored = save([], exported);
    expect(restored).toHaveLength(changed.length);
    expect(restored).toEqual(expect.arrayContaining(changed));
    expect(actions(restored, rows)).toEqual(['unchanged', 'unchanged', 'unchanged']);
    expect(save(restored, rows)).toEqual(restored);
  });

  test('from before a change brings back what it has, without adding anything', () => {
    const older = parse(exportCsv(downloaded));
    expect(actions(changed, older)).toEqual(['update', 'update', 'update']);
    const reverted = save(changed, older);
    expect(reverted).toHaveLength(3);
    // Republic Europe's date cell was still empty then, which takes nothing away.
    expect(reverted.map((i) => i.date).sort()).toEqual(['2023-04-05', '2025-01-15', '2025-03-12']);
    // The owner's file is a correction too, so downloads leave its values alone.
    expect(save(reverted, rows)).toEqual(reverted);
  });

  test.each([
    ['Crowdcube', crowdcube(crowdcubeRow())],
    ['Republic Europe', republicEurope(republicRow())],
    ['Wefunder', wefunder(wefunderRow())],
  ])('a %s date corrected in the file is kept by later downloads', (_platform, rowsOfIt) => {
    /** The export with another date typed into its `date` cell, as in a spreadsheet. */
    const retype = (investments: Investment[], date: string) => {
      const csv = parseCsv(exportCsv(investments));
      const [header, row] = (csv.ok ? csv.rows : []).map(({ cells }) => cells);
      row![header!.indexOf('date')] = date;
      return parse(stringifyCsv([header!, row!]));
    };
    const stored = save([], rowsOfIt);

    const corrected = save(stored, retype(stored, '2024-12-24'));
    expect(corrected).toEqual([{ ...stored[0]!, date: '2024-12-24', edited: ['date'] }]);
    expect(save(corrected, rowsOfIt)).toEqual(corrected);

    // And again, to another date.
    const again = save(corrected, retype(corrected, '2024-11-11'));
    expect(again).toEqual([{ ...corrected[0]!, date: '2024-11-11' }]);
  });

  test('takes away nothing set by hand with an empty cell or a missing column', () => {
    const stored = save([], wefunder(wefunderRow()));
    const byHand = [edit(stored[0]!, { shares: '20', industry: 'Food', currentValue: '250' })];
    const sparse = parse(
      'platform,company,industry,date,currency,amount_invested,country\n' +
        'Wefunder,Accordion Test Orchard,,2025-03-12,USD,100,Spain',
    );
    const [planned] = planImport(byHand, sparse);
    expect(planned?.investment).toMatchObject({
      industry: 'Food',
      country: 'Spain',
      shares: 20,
      currentValue: 250,
      edited: ['industry', 'country', 'shares', 'currentValue'],
    });
    expect(planned?.changes).toEqual(['country']);
  });

  test('drops the date of a value that it replaces', () => {
    const stored = save([], wefunder(wefunderRow()));
    const byHand = [edit(stored[0]!, { currentValue: '250', valuationDate: '2025-06-30' })];
    const file = parse(
      'platform,company,date,currency,amount_invested,current_value\n' +
        'Wefunder,Accordion Test Orchard,2025-03-12,USD,100,300',
    );
    expect(planImport(byHand, file)[0]?.investment).toMatchObject({
      currentValue: 300,
      valuationDate: null,
    });
  });

  test('can mark values as set by hand without changing them', () => {
    const marked = changed.map((investment) => ({ ...investment, edited: ['date' as const] }));
    const plan = planImport(marked, exported);
    expect(plan.map((planned) => planned.changes)).toEqual([['edited'], ['edited'], ['edited']]);
  });

  test('refuses an unknown name in hand_edited', () => {
    const { failed } = parseInvestmentsCsv(
      'platform,company,date,currency,amount_invested,hand_edited\n' +
        'Wefunder,Accordion Test Orchard,2025-03-12,USD,100,company',
      TODAY,
    );
    expect(failed[0]?.errors[0]?.column).toBe('hand_edited');
  });

  test('every demo investment can be opened and saved as it is', () => {
    for (const investment of demoInvestments()) {
      expect(edit(investment, {})).toEqual(investment);
    }
  });
});

describe('links', () => {
  const [first, second] = save(
    [],
    crowdcube(crowdcubeRow(), crowdcubeRow({ date: '20/06/2025', invested: '€200.00' })),
  ) as [Investment, Investment];
  const withLinks = () => {
    const website = editWebsite([first, second], 'platypus.example');
    if (!website.ok) throw new Error(website.error);
    const [one, two] = website.investments as [Investment, Investment];
    return [edit(one, { campaignLink: 'https://crowdcube.example/platypus' }), two];
  };

  test('the campaign link belongs to one round, and is checked like any field', () => {
    const next = edit(first, { campaignLink: 'crowdcube.example/platypus' });
    expect(next).toMatchObject({
      campaignLink: 'https://crowdcube.example/platypus',
      edited: ['campaignLink'],
    });
    const result = editInvestment(first, { ...editValues(first), campaignLink: 'soon' }, TODAY);
    expect(result).toEqual({
      ok: false,
      errors: { campaignLink: expect.stringContaining('not a web address') },
    });
  });

  test('the website is set on every round of the company', () => {
    const result = editWebsite([first, second], ' platypus.example ');
    expect(result).toEqual({
      ok: true,
      investments: [first, second].map((round) => ({
        ...round,
        companyWebsite: 'https://platypus.example',
        edited: ['companyWebsite'],
      })),
    });
  });

  test('saves only the rounds whose website changes, and an empty text removes it', () => {
    const [one, two] = withLinks() as [Investment, Investment];
    expect(editWebsite([one, two], 'https://platypus.example')).toEqual({ ok: true, investments: [] });
    const removed = editWebsite([one, { ...two, companyWebsite: '' }], '');
    expect(removed).toMatchObject({ ok: true, investments: [{ id: one.id, companyWebsite: '' }] });
    expect(editWebsite([one], 'no address')).toEqual({
      ok: false,
      error: expect.stringContaining('not a web address'),
    });
  });

  test.each([
    ['Crowdcube', crowdcube(crowdcubeRow())],
    ['Republic Europe', republicEurope(republicRow())],
    ['Wefunder', wefunder(wefunderRow())],
  ])('a %s download keeps the links, also ones that came from a file', (_name, rows) => {
    // Not marked as set by hand, as after importing a file of your own that has them.
    const [stored] = save([], rows).map((investment) => ({
      ...investment,
      campaignLink: 'https://campaign.example',
      companyWebsite: 'https://company.example',
    })) as [Investment];
    expect(actions([stored], rows)).toEqual(['unchanged']);
    expect(save([stored], rows)).toEqual([stored]);
  });

  test('an export brings the links back', () => {
    const stored = withLinks();
    const again = parse(exportCsv(stored));
    expect(again.map((row) => row.investment)).toEqual(stored);
  });

  test('a file without link columns, as from before, takes no link away', () => {
    const stored = withLinks();
    const old = parse(
      'platform,company,date,currency,amount_invested\n' +
        'Crowdcube,PLATYPUS TEST FOUNDRY,2025-01-15,EUR,150',
    );
    expect(save(stored, old)[0]).toMatchObject({
      campaignLink: 'https://crowdcube.example/platypus',
      companyWebsite: 'https://platypus.example',
    });
  });

  test('a row of a file with something else than a web address is not imported', () => {
    const result = parseInvestmentsCsv(
      'platform,company,date,currency,amount_invested,campaign_link,company_website\n' +
        'Wefunder,Acme,2024-01-02,USD,100,javascript:alert(1),example.com',
      TODAY,
    );
    expect(result.valid).toEqual([]);
    expect(result.failed[0]?.errors).toEqual([
      { column: 'campaign_link', message: expect.stringContaining('not a web address') },
    ]);
  });
});
