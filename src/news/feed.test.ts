import { groupByCompany } from '@/portfolio/companies';
import { demoInvestments } from '@/portfolio/demo-data';

import { readNewsFeed, syncRequest } from './feed';

test('sends what identifies a company, and nothing about the investment', () => {
  const investments = demoInvestments()
    .filter(({ company }) => company === 'Bramblebot Robotics')
    .map((round, index) => ({
      ...round,
      companyWebsite: 'https://bramblebot.example',
      campaignLink: ['', 'https://crowdcube.example/b', 'https://crowdcube.example/b'][index]!,
    }));
  expect(syncRequest(groupByCompany(investments))).toEqual({
    companies: [
      {
        name: 'Bramblebot Robotics',
        industry: 'Robotics',
        website: 'https://bramblebot.example',
        campaignLinks: ['https://crowdcube.example/b'],
      },
    ],
  });
});

const article = {
  title: 'Bramblebot opens an office',
  url: 'https://news.example/1',
  publisher: 'The Example',
  publishedAt: '2026-03-09T10:00:00.000Z',
  summary: '',
  companies: ['Bramblebot Robotics'],
};

test('reads the feed, without the articles that can’t be opened or dated', () => {
  const feed = {
    updatedAt: '2026-03-10T08:00:00.000Z',
    articles: [
      article,
      { ...article, url: 'intent://something' },
      { ...article, publishedAt: 'yesterday' },
      { ...article, title: undefined },
      null,
    ],
    waiting: ['Tidewell Marine'],
    failing: [],
  };
  expect(readNewsFeed(feed)).toEqual({ ...feed, articles: [article] });
});

test('fills in what is missing', () => {
  expect(readNewsFeed({ articles: [], updatedAt: 'x' })).toEqual({
    articles: [],
    updatedAt: null,
    waiting: [],
    failing: [],
  });
});

test.each([null, 'text', [], {}, { articles: 'none' }])('%j is not a feed', (body) => {
  expect(readNewsFeed(body)).toBeNull();
});
