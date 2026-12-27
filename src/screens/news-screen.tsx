import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Divider } from '@/components/layout';
import { Notice } from '@/components/notice';
import { useAction } from '@/components/use-action';
import type { NewsArticle, NewsFeed } from '@/news/feed';
import { syncNews } from '@/news/fetch';
import { getNewsServer } from '@/news/saved-server';
import type { Company } from '@/portfolio/companies';
import { formatDate, formatList, formatTime } from '@/portfolio/format';
import { usePortfolio } from '@/state/portfolio-provider';
import { MAX_WIDTH, spacing, useTheme } from '@/theme';

type Load =
  | { status: 'loading' }
  | { status: 'no-server' }
  | { status: 'error'; message: string }
  | { status: 'ready'; feed: NewsFeed };

async function load(companies: readonly Company[]): Promise<Load> {
  try {
    const server = await getNewsServer();
    if (!server) return { status: 'no-server' };
    return { status: 'ready', feed: await syncNews(server, companies) };
  } catch (error) {
    return { status: 'error', message: error instanceof Error ? error.message : String(error) };
  }
}

/** Instead of the feed: why there is none, and what to do about it. */
function Message({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <View style={styles.message}>
      <AppText tone="mutedText">{text}</AppText>
      {children}
    </View>
  );
}

function ArticleRow({ article }: { article: NewsArticle }) {
  const { result, run } = useAction();
  const open = () =>
    run('open', async () => {
      await Linking.openURL(article.url);
    });
  return (
    <View testID="article">
      <Pressable role="link" onPress={open}>
        {({ pressed }) => (
          <View style={[styles.article, pressed && styles.pressed]}>
            <AppText variant="small" tone="accent">
              {article.companies.join(' · ')}
            </AppText>
            <AppText variant="strong">{article.title}</AppText>
            {article.summary ? (
              <AppText variant="small" tone="mutedText" numberOfLines={3}>
                {article.summary}
              </AppText>
            ) : null}
            <AppText variant="small" tone="mutedText">
              {[article.publisher, formatDate(article.publishedAt.slice(0, 10))]
                .filter(Boolean)
                .join(' · ')}
            </AppText>
          </View>
        )}
      </Pressable>
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
    </View>
  );
}

function FeedHeader({ feed }: { feed: NewsFeed }) {
  const { updatedAt, waiting, failing } = feed;
  return (
    <View style={styles.header}>
      {updatedAt ? (
        <AppText variant="small" tone="mutedText">
          {`Last searched on ${formatTime(updatedAt)}`}
        </AppText>
      ) : null}
      {waiting.length > 0 ? (
        <Notice>{`Not searched yet: ${formatList(waiting, 3)}. Their news comes with the next search.`}</Notice>
      ) : null}
      {failing.length > 0 ? (
        <Notice>{`${formatList(failing, 3)} did not answer the last time, so some news may be missing.`}</Notice>
      ) : null}
    </View>
  );
}

function Feed({ companies }: { companies: readonly Company[] }) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const [state, setState] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  // As they are when the screen opens: new exchange rates make a new list of the same companies,
  // and that is no reason to sync again.
  const [synced] = useState(companies);

  useEffect(() => {
    let current = true;
    void load(synced).then((next) => {
      if (current) setState(next);
    });
    return () => {
      current = false;
    };
  }, [synced, attempt]);

  // They are synced all the same: the server then deletes the companies it had.
  if (companies.length === 0) {
    return (
      <Message text="No investments yet, so there is no news.">
        <Button title="Import a CSV file" onPress={() => router.push('/import')} />
      </Message>
    );
  }
  if (state.status === 'loading') {
    return (
      <View style={styles.message}>
        <ActivityIndicator color={colors.accent} aria-label="Loading" />
        <AppText tone="mutedText" style={styles.centered}>
          Getting the news. The first time, this can take a minute.
        </AppText>
      </View>
    );
  }
  if (state.status === 'no-server') {
    return (
      <Message text="News comes from your own news server. Fill in its address in Settings.">
        <Button title="Open Settings" onPress={() => router.dismissTo('/settings')} />
      </Message>
    );
  }
  if (state.status === 'error') {
    const retry = () => {
      setState({ status: 'loading' });
      setAttempt(attempt + 1);
    };
    return (
      <View style={styles.message}>
        <Notice tone="error">{state.message}</Notice>
        <Button title="Try again" onPress={retry} />
      </View>
    );
  }
  return (
    <FlatList
      data={state.feed.articles}
      keyExtractor={(article) => article.url}
      renderItem={({ item }) => <ArticleRow article={item} />}
      ItemSeparatorComponent={Divider}
      contentContainerStyle={[styles.list, { paddingBottom: spacing.xl + bottom }]}
      ListHeaderComponent={<FeedHeader feed={state.feed} />}
      ListEmptyComponent={
        <AppText tone="mutedText">No news about your companies in the last three months.</AppText>
      }
    />
  );
}

export function NewsScreen() {
  const { companies, isDemo } = usePortfolio();
  // The server makes its list the same as this one, so invented companies would replace real ones.
  if (isDemo) {
    return <Message text="These are invented companies, so there is no news about them." />;
  }
  return <Feed companies={companies} />;
}

const styles = StyleSheet.create({
  message: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  centered: { textAlign: 'center' },
  list: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: spacing.lg },
  header: { gap: spacing.md, paddingBottom: spacing.sm },
  article: { gap: spacing.xs, paddingVertical: spacing.md },
  pressed: { opacity: 0.6 },
});
