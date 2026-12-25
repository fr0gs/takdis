import { exportCsv } from './columns';
import { parseInvestmentsCsv } from './import-csv';
import type { Investment } from './types';

/** Invented companies and numbers. Any resemblance to a real investment is a coincidence. */
const ROWS = `platform,company,industry,country,date,instrument,currency,amount_invested,shares,share_price,current_value,valuation_date,status,proceeds
Crowdcube,Bramblebot Robotics,Robotics,United Kingdom,2020-02-14,Equity,GBP,500,400,1.25,1320,2025-06-30,active,
Crowdcube,Bramblebot Robotics,Robotics,United Kingdom,2022-09-05,Equity,GBP,750,250,3,825,2025-06-30,active,
Republic Europe,Bramblebot Robotics,Robotics,United Kingdom,2024-05-20,Convertible,GBP,300,,,,,active,
Crowdcube,Dotty Oat Foods,Food & drink,Ireland,2019-11-08,Equity,EUR,250,125,2,0,2023-03-01,written_off,
Crowdcube,Casa Tejado Solar,Energy,Spain,2023-03-17,Equity,EUR,1200,960,1.25,1536,2025-09-30,active,
Republic Europe,Tidewell Marine,Energy,Portugal,2021-07-01,Equity,EUR,1000,500,2,1450,2025-05-15,active,
Republic Europe,Tidewell Marine,Energy,Portugal,2023-10-12,Equity,EUR,600,220,2.72,638,2025-05-15,active,
Republic Europe,Pinefold Finance,Fintech,United Kingdom,2018-04-25,Equity,GBP,400,800,0.5,0,2022-01-20,exited,1180
Republic Europe,Lumi Kettle,Consumer,Germany,2022-02-02,Equity,EUR,350,70,5,280,2024-12-31,active,
Republic Europe,Quillmark Learning,Education,Estonia,2021-12-10,Equity,EUR,800,1600,0.5,560,2025-04-01,partially_exited,420
Wefunder,Harbor & Finch Coffee,Food & drink,United States,2021-05-19,SAFE,USD,1000,,,1000,2024-08-01,active,
Wefunder,Nimbus Ledger,Fintech,United States,2022-06-30,SAFE,USD,500,,,900,2025-02-10,active,
Wefunder,Petal Diagnostics,Health,United States,2023-01-24,Convertible,USD,750,,,,,active,
Wefunder,Skyloft Gardens,Consumer,United States,2020-08-11,Equity,USD,300,150,2,0,2022-11-05,written_off,
`;

export function demoInvestments(): Investment[] {
  const { valid } = parseInvestmentsCsv(ROWS, '2025-12-31');
  return valid.map(({ investment }) => ({ ...investment, isDemo: true }));
}

/** A round trip through the real export, for tests and for trying out the import. */
export function demoCsv(): string {
  return exportCsv(demoInvestments());
}
