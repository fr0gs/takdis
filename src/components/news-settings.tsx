import { useEffect, useState } from 'react';

import { syncNews } from '@/news/fetch';
import { deleteNewsServer, getNewsServer, saveNewsServer } from '@/news/saved-server';
import { parseNewsServer, type NewsServer } from '@/news/server';
import { linkHost } from '@/portfolio/links';

import { AppText } from './app-text';
import { Button } from './button';
import { Field } from './field';
import { Fact, Section } from './layout';
import { LINK_INPUT } from './link-input';
import { Notice } from './notice';
import { useAction } from './use-action';

function ServerForm({
  server,
  onSaved,
  onCancel,
}: {
  server: NewsServer | null;
  onSaved: (server: NewsServer) => void;
  onCancel?: () => void;
}) {
  const { busy, result, run } = useAction();
  const [url, setUrl] = useState(server?.url ?? '');
  const [secret, setSecret] = useState('');
  const [errors, setErrors] = useState<{ url?: string; secret?: string }>({});

  const save = () => {
    const parsed = parseNewsServer(url, secret);
    setErrors(parsed.ok ? {} : parsed.errors);
    if (!parsed.ok) return;
    void run('save', async () => {
      await saveNewsServer(parsed.server);
      onSaved(parsed.server);
    });
  };

  return (
    <>
      <Field
        {...LINK_INPUT}
        label="Server address"
        value={url}
        onChangeText={setUrl}
        placeholder="https://…"
        error={errors.url}
      />
      <Field
        label="Shared secret"
        value={secret}
        onChangeText={setSecret}
        onSubmitEditing={save}
        autoCapitalize="none"
        autoComplete="off"
        secureTextEntry
        error={errors.secret}
        hint="The NEWS_SECRET of your server."
      />
      <Button title="Save news server" variant="secondary" busy={busy !== null} onPress={save} />
      {onCancel ? <Button title="Cancel" variant="secondary" onPress={onCancel} /> : null}
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
    </>
  );
}

/** Where the news comes from. Nothing leaves the phone for it until a server is filled in. */
export function NewsSettings() {
  const { busy, result, run } = useAction();
  /** Undefined until it is read. */
  const [server, setServer] = useState<NewsServer | null>();
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    // One that can't be read is as good as none: the form replaces it.
    void getNewsServer().then(setServer, () => setServer(null));
  }, []);

  const stop = () =>
    run('stop', async () => {
      if (!server) return;
      const isDeleted = await syncNews(server, []).then(
        () => true,
        () => false,
      );
      await deleteNewsServer();
      setServer(null);
      return isDeleted
        ? 'News is off. The server deleted your companies.'
        : 'News is off, but the server did not answer, so it may still have your companies.';
    });

  return (
    <Section title="News">
      <AppText tone="mutedText">
        News comes from your own server, which searches once a day. It gets the names, industries,
        websites and campaign links of your companies, and never an amount.
      </AppText>
      {server && !changing ? (
        <>
          <Fact label="Server">{linkHost(server.url)}</Fact>
          <Button title="Change news server" variant="secondary" onPress={() => setChanging(true)} />
          <Button title="Stop the news" variant="danger" busy={busy !== null} onPress={stop} />
        </>
      ) : null}
      {server === null || changing ? (
        <ServerForm
          server={server ?? null}
          onSaved={(saved) => {
            setServer(saved);
            setChanging(false);
          }}
          onCancel={changing ? () => setChanging(false) : undefined}
        />
      ) : null}
      {/* "News is off" is no longer true once a server is filled in again. */}
      {result && (result.kind === 'error' || !server) ? (
        <Notice tone={result.kind === 'error' ? 'error' : 'info'}>{result.message}</Notice>
      ) : null}
    </Section>
  );
}
