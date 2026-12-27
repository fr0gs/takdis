/** What the app and the server say to each other. The app imports these types, and nothing else. */

export interface SyncedCompany {
  name: string;
  industry: string;
  /** '' without one. */
  website: string;
  /** The pages of the campaigns that it was bought in. */
  campaignLinks: string[];
}

/** `POST /sync`. The complete list: what isn't in it is deleted from the server. */
export interface SyncRequest {
  companies: SyncedCompany[];
}

export interface NewsArticle {
  title: string;
  /** Always `http` or `https`. */
  url: string;
  publisher: string;
  /** ISO 8601, in UTC. */
  publishedAt: string;
  /** '' when the source has none. */
  summary: string;
  /** The names of the companies it is about, as the app wrote them. */
  companies: string[];
}

export interface NewsFeed {
  /** When the last search ended, ISO 8601. Null before the first one. */
  updatedAt: string | null;
  /** Newest first. */
  articles: NewsArticle[];
  /** The companies that no search has covered yet. */
  waiting: string[];
  /** The names of the news sources that failed in their last search. */
  failing: string[];
}
