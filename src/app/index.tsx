import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useCompactLayout } from '@/hooks/use-compact-layout';
import { fileAction, listEntries, runAction, type Item } from '@/lib/actions';
import { answer, loadCloud, signIn, stopWorker, type Mode, type Turn } from '@/lib/assistant';

const web = Platform.OS === 'web';
const serif = web ? 'Georgia, "Times New Roman", serif' : Platform.OS === 'ios' ? 'Georgia' : 'serif';
const suggestions = [
  ['01', 'Plan my day', 'Create a checklist: Review notes, Walk, Prepare slides'],
  ['02', 'Do the maths', 'Calculate 18% of 2250'],
  ['03', 'Write a draft', 'Write a short email thanking the team after an interview.'],
];
const modes: Mode[] = web
  ? process.env.EXPO_PUBLIC_SERVER_CHAT === 'yes'
    ? ['Device', 'Cloud', 'Server']
    : ['Direct', 'Device', 'Cloud']
  : ['Server'];

function persist(items: Item[]) {
  if (web)
    try {
      localStorage.setItem('mishirji.checklist', JSON.stringify(items));
    } catch {
      /* session only */
    }
}
export default function HomeScreen() {
  const dark = useColorScheme() === 'dark',
    compact = useCompactLayout();
  const c = dark
    ? {
        bg: '#18211d',
        surface: '#222e27',
        text: '#edf3ed',
        muted: '#b3bcaf',
        border: '#445346',
        accent: '#cddbbf',
        ink: '#192c21',
        wash: '#303f34',
      }
    : {
        bg: '#f8f5ec',
        surface: '#fffdf8',
        text: '#24392e',
        muted: '#64695f',
        border: '#d9d5c7',
        accent: '#264c38',
        ink: '#fffcf2',
        wash: '#e8ecdf',
      };
  const [options, setOptions] = useState(false);
  const [mode, setMode] = useState<Mode>(modes[0]);
  const [cloud, setCloud] = useState<'idle' | 'loading' | 'connect' | 'ready'>('idle');
  const [draft, setDraft] = useState(''),
    [messages, setMessages] = useState<Turn[]>([]);
  const [items, setItems] = useState<Item[]>([]),
    [list, setList] = useState(false);
  const [status, setStatus] = useState(''),
    [error, setError] = useState(''),
    [partial, setPartial] = useState('');
  const [consent, setConsent] = useState(false),
    [allowDownload, setAllowDownload] = useState(false);
  const [file, setFile] = useState(''),
    [notice, setNotice] = useState('');
  const job = useRef<AbortController | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null),
    scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (web)
      try {
        if (localStorage.getItem('mishirji.offline') === 'ready') {
          setAllowDownload(true);
          if (localStorage.getItem('mishirji.preferLocal') !== 'no' || !navigator.onLine)
            setMode('Device');
        }
        const saved = JSON.parse(localStorage.getItem('mishirji.checklist') || '[]');
        if (
          Array.isArray(saved) &&
          saved.length <= 100 &&
          saved.every((x) => typeof x?.label === 'string' && typeof x.done === 'boolean')
        )
          setItems(saved);
      } catch {
        /* start empty */
      }
    return () => {
      job.current?.abort();
      stopWorker();
    };
  }, []);
  const busy = !!status;
  function update(next: Item[]) {
    setItems(next);
    persist(next);
  }
  function stop() {
    const old = job.current;
    job.current = null;
    old?.abort();
    setStatus('');
    setPartial('');
    setConsent(false);
    if (old) setError('Stopped. You can retry or send another message.');
  }
  function reset() {
    stop();
    setDraft('');
    setMessages([]);
    setError('');
    setNotice('');
    setList(false);
    setFile('');
    input.current?.focus();
  }
  async function choose(next: Mode) {
    setOptions(false);
    if (next === mode && cloud !== 'idle') return;
    if (next !== mode) {
      reset();
      stopWorker();
      setMode(next);
      if (web)
        try {
          localStorage.setItem('mishirji.preferLocal', next === 'Device' ? 'yes' : 'no');
        } catch {}
    }
    if (next === 'Cloud') {
      setCloud('loading');
      try {
        const p = await loadCloud();
        setCloud(p.auth.isSignedIn() ? 'ready' : 'connect');
      } catch (e) {
        setCloud('idle');
        setError((e as Error).message);
      }
    }
  }
  async function connect() {
    setError('');
    try {
      await signIn();
      setCloud('ready');
    } catch {
      setError('Sign-in did not finish. Allow the Puter popup or use Offline AI.');
    }
  }
  async function enableOffline() {
    if (job.current) return;
    setOptions(false);
    setMode('Device');
    setConsent(false);
    setError('');
    setAllowDownload(true);
    try {
      localStorage.setItem('mishirji.preferLocal', 'yes');
    } catch {}
    await reply(messages.at(-1)?.role === 'user' ? messages : [], true, 'Device');
  }
  async function reply(history: Turn[], approved = allowDownload, selected = mode) {
    if (job.current) return;
    setError('');
    setNotice('');
    if (selected === 'Device' && !approved) {
      setConsent(true);
      return;
    }
    if (selected === 'Cloud' && cloud !== 'ready') {
      setError('Connect Puter, then retry your message.');
      return;
    }
    const active = new AbortController();
    job.current = active;
    setStatus('Thinking…');
    setPartial('');
    const timeout = setTimeout(
      () => active.abort(),
      selected === 'Device' ? 600000 : selected === 'Direct' ? 245000 : 75000,
    );
    const waking = setTimeout(() => {
      if (selected === 'Direct' && job.current === active)
        setStatus((prev) =>
          prev === 'Thinking…' ? 'Starting chat… The first reply may take a minute.' : prev,
        );
    }, 5000);
    const cancel = new Promise<never>((_, reject) =>
      active.signal.addEventListener('abort', () => reject(Error('Request timed out. You can retry.')), {
        once: true,
      }),
    );
    try {
      const text = await Promise.race([
        answer(selected, history, active.signal, (label, part) => {
          if (job.current === active) {
            setStatus(label);
            if (part) setPartial(part);
          }
        }),
        cancel,
      ]);
      if (job.current === active && !history.length) {
        setNotice('Offline AI is ready. This browser will use it automatically.');
        return;
      }
      if (job.current === active) setMessages([...history, { role: 'assistant', text }]);
    } catch (e) {
      if (job.current === active)
        setError(
          e instanceof Error ? e.message : 'The AI service is unavailable. Try again or switch modes.',
        );
    } finally {
      clearTimeout(timeout);
      clearTimeout(waking);
      if (job.current === active) {
        job.current = null;
        setStatus('');
        setPartial('');
      }
    }
  }
  function send(raw = draft) {
    if (job.current || consent || !raw.trim()) return;
    setOptions(false);
    const text = raw.trim(),
      result = file ? fileAction(text, file) : runAction(text, items);
    const history: Turn[] = [
      ...messages,
      {
        role: 'user',
        text: file
          ? 'Source text:\n' + file + '\n\nUse the source above to answer this request:\n' + text
          : text,
        tool: !!result,
      },
    ];
    setError('');
    setNotice('');
    setDraft('');
    setFile('');
    setList(false);
    if (result) {
      if (result.items) update(result.items);
      setMessages([...history, { role: 'assistant', text: result.text, tool: true }]);
    } else {
      setMessages(history);
      void reply(history);
    }
  }
  function attach() {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.txt,.md,.csv,.json,.js,.ts,.py';
    picker.onchange = async () => {
      const f = picker.files?.[0];
      if (!f) return;
      if (f.size > 20000) {
        setNotice('Choose a text file under 20 KB.');
        return;
      }
      try {
        const data = await f.text();
        if (!data.trim() || data.includes('\0') || data.length > 3000) {
          setNotice('Select plain text with 1–3,000 characters.');
          return;
        }
        setFile(data);
        setNotice('');
      } catch {
        setNotice('Could not open that file.');
      }
    };
    picker.click();
  }
  async function save(text: string, name: string) {
    if (!web) {
      await Share.share({ message: text });
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    a.download = name + '.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  const last = messages.at(-1);
  function link(label: string, fn: () => void) {
    return (
      <Pressable accessibilityRole="button" onPress={fn} hitSlop={5} style={{ paddingVertical: 5 }}>
        <Text style={{ fontSize: 14, fontWeight: '500', color: c.accent }}>{label}</Text>
      </Pressable>
    );
  }
  function bubble(m: Turn, i: number) {
    const user = m.role === 'user';
    const labels =
      user || m.tool || i < 0
        ? []
        : listEntries(m.text).filter((label) => !items.some((x) => x.label === label));
    return (
      <View
        key={i}
        style={{
          alignSelf: user ? 'flex-end' : 'flex-start',
          maxWidth: user ? '90%' : '100%',
          backgroundColor: user ? c.wash : 'transparent',
          padding: user ? 15 : 0,
          borderRadius: 14,
          gap: 7,
        }}
      >
        {!user && (
          <Text style={[s.label, { color: c.muted }]}>{m.tool ? 'BUILT-IN TOOL' : 'MISHIRJI'}</Text>
        )}
        <Text selectable style={{ color: c.text, fontSize: 16, lineHeight: 25 }}>
          {m.text}
        </Text>
        {!user && i >= 0 && (
          <View style={s.row}>
            {web &&
              link('Copy', async () => {
                try {
                  await navigator.clipboard.writeText(m.text);
                  setNotice('Copied.');
                } catch {
                  setNotice('Select the text to copy it.');
                }
              })}
            {link(web ? 'Download' : 'Share', () => void save(m.text, 'reply'))}
            {labels.length > 0 &&
              link('Add to tasks (' + labels.length + ')', () => {
                if (items.length + labels.length > 100) {
                  setNotice('Remove some tasks first. The maximum is 100.');
                  return;
                }
                update([...items, ...labels.map((label) => ({ label, done: false }))]);
                setList(true);
              })}
            {m === last &&
              !m.tool &&
              !busy &&
              link('Regenerate', () => {
                const prev = messages.slice(0, -1);
                setMessages(prev);
                void reply(prev);
              })}
          </View>
        )}
      </View>
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[s.page, { paddingHorizontal: compact ? 16 : 30 }]}>
          <View style={[s.bar, { borderColor: c.border }]}>
            <Text style={{ fontFamily: serif, fontSize: compact ? 23 : 29, color: c.text }}>
              Mishirji
            </Text>
            <View style={s.row}>
              {link(list ? 'Back to chat' : 'Tasks · ' + items.filter((x) => !x.done).length, () =>
                setList(!list),
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Start a new chat"
                onPress={reset}
                style={[s.pill, { borderColor: c.border, backgroundColor: c.surface }]}
              >
                <Text style={{ color: c.text }}>{compact ? '+ New' : '+ New chat'}</Text>
              </Pressable>
            </View>
          </View>
          {!list && (
            <View style={[s.row, { paddingVertical: 10, justifyContent: 'space-between' }]}>
              <View style={[s.row, { gap: 4 }]}>
                {!web &&
                  link('Open web AI', () => void Linking.openURL('https://mishirji-chat.onrender.com'))}
                {web &&
                  link(
                    options
                      ? 'Close options'
                      : mode === 'Direct'
                        ? 'Chat options'
                        : mode === 'Device'
                          ? 'Offline AI ▾'
                          : mode + ' AI ▾',
                    () => setOptions(!options),
                  )}
                {options &&
                  modes.map((x) => (
                    <Pressable
                      key={x}
                      accessibilityRole="button"
                      accessibilityState={{ selected: x === mode }}
                      onPress={() => void choose(x)}
                      style={[
                        s.pill,
                        {
                          backgroundColor: x === mode ? c.accent : 'transparent',
                          borderColor: x === mode ? c.accent : c.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 13, color: x === mode ? c.ink : c.text }}>
                        {x === 'Direct' ? 'Direct chat' : x === 'Device' ? 'Offline AI' : x + ' AI'}
                      </Text>
                    </Pressable>
                  ))}
              </View>
              {messages.length > 0 &&
                link(
                  web ? 'Save chat' : 'Share chat',
                  () =>
                    void save(
                      messages
                        .map((x) => (x.role === 'user' ? 'You' : 'Mishirji') + '\n' + x.text)
                        .join('\n\n'),
                      'conversation',
                    ),
                )}
            </View>
          )}
          {list ? (
            <ScrollView contentContainerStyle={{ paddingVertical: 24, gap: 12 }}>
              <Text style={[s.title, { color: c.text }]}>My checklist</Text>
              <Text style={[s.note, { color: c.muted }]}>
                {web ? 'Saved in this browser' : 'Kept for this session'} ·{' '}
                {items.filter((x) => x.done).length} of {items.length} done
              </Text>
              {items.map((x, i) => (
                <View key={i} style={[s.bar, { borderColor: c.border, gap: 14 }]}>
                  <Pressable
                    style={{ flex: 1 }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: x.done }}
                    onPress={() => update(items.map((y, j) => (j === i ? { ...y, done: !y.done } : y)))}
                  >
                    <Text
                      style={{
                        fontSize: 16,
                        color: x.done ? c.muted : c.text,
                        textDecorationLine: x.done ? 'line-through' : 'none',
                      }}
                    >
                      {x.done ? '✓' : '○'} {i + 1}. {x.label}
                    </Text>
                  </Pressable>
                  {link('Remove', () => update(items.filter((_, j) => i !== j)))}
                </View>
              ))}
              {link('+ Add task', () => {
                setList(false);
                setDraft('Add task: ');
                input.current?.focus();
              })}
              {items.length > 0 &&
                link(
                  web ? 'Download checklist' : 'Share checklist',
                  () =>
                    void save(
                      items.map((x) => (x.done ? '[x] ' : '[ ] ') + x.label).join('\n'),
                      'checklist',
                    ),
                )}
            </ScrollView>
          ) : (
            <>
              <ScrollView
                ref={scroll}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[s.thread, !messages.length && { justifyContent: 'center' }]}
                onContentSizeChange={() => {
                  if (messages.length) scroll.current?.scrollToEnd({ animated: false });
                }}
              >
                {!messages.length && (
                  <View style={{ gap: 18 }}>
                    <Text style={[s.label, { color: c.muted }]}>MISHIRJI / PERSONAL ASSISTANT</Text>
                    <Text
                      accessibilityRole="header"
                      style={[s.title, { fontSize: compact ? 39 : 57, color: c.text }]}
                    >
                      What’s on your mind?
                    </Text>
                    <Text style={{ fontSize: 16, lineHeight: 24, color: c.muted }}>
                      Ask a question, write a draft or make a plan.
                    </Text>
                    <View style={{ flexDirection: compact ? 'column' : 'row', gap: 10, marginTop: 10 }}>
                      {suggestions.map(([no, title, prompt]) => (
                        <Pressable
                          key={title}
                          accessibilityRole="button"
                          onPress={() => {
                            if (!draft && !file) send(prompt);
                            else input.current?.focus();
                          }}
                          style={[
                            s.card,
                            {
                              flex: compact ? undefined : 1,
                              borderColor: c.border,
                              backgroundColor: c.surface,
                            },
                          ]}
                        >
                          <View style={s.row}>
                            <Text style={[s.label, { color: c.muted }]}>{no}</Text>
                            <Text style={{ fontSize: 17, color: c.text, fontWeight: '500' }}>
                              {title}
                            </Text>
                          </View>
                          <Text style={[s.note, { color: c.muted }]}>{prompt}</Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={[s.note, { color: c.muted }]}>
                      {mode === 'Direct'
                        ? 'Type and send, or save the model here to chat without a server.'
                        : 'Switching AI starts a fresh chat.'}
                    </Text>
                    {mode === 'Direct' &&
                      !busy &&
                      link(
                        allowDownload ? 'Use offline AI' : 'Enable offline AI · 240 MB',
                        () => void enableOffline(),
                      )}
                  </View>
                )}
                {messages.map(bubble)}
                {!!partial && bubble({ role: 'assistant', text: partial }, -1)}
              </ScrollView>
              {mode === 'Cloud' && cloud !== 'ready' && (
                <View style={{ gap: 6 }}>
                  <Text style={[s.note, { color: c.muted }]}>
                    Puter provides cloud replies using your account. Recent messages and attached text go
                    to the provider. Usage limits and charges may apply.
                  </Text>
                  {cloud === 'connect' ? (
                    link('Connect Puter', () => void connect())
                  ) : cloud === 'idle' ? (
                    link('Load Puter', () => void choose('Cloud'))
                  ) : (
                    <Text style={{ color: c.text }}>Loading…</Text>
                  )}
                </View>
              )}
              {consent && (
                <View style={[s.card, { borderColor: c.border, backgroundColor: c.surface }]}>
                  <Text style={{ color: c.text, lineHeight: 21 }}>
                    Offline AI saves the model and app in your browser (about 240 MB) on first use. Your
                    prompt stays in this browser. Use Wi-Fi and keep this tab open.
                  </Text>
                  <View style={s.row}>
                    {link('Download and answer', () => {
                      setAllowDownload(true);
                      setConsent(false);
                      void reply(messages, true);
                    })}
                    {link('Cancel', () => {
                      setConsent(false);
                      setDraft(last?.text || '');
                      setMessages(messages.slice(0, -1));
                    })}
                  </View>
                </View>
              )}
              {!!error && (
                <View accessibilityRole="alert" style={{ gap: 4 }}>
                  <Text style={{ color: c.text }}>{error}</Text>
                  {last?.role === 'user' && link('Retry reply', () => void reply(messages))}
                  {mode === 'Direct' &&
                    link(
                      allowDownload ? 'Answer offline' : 'Download & answer offline · 240 MB',
                      () => void enableOffline(),
                    )}
                </View>
              )}
              {busy && (
                <View style={s.row}>
                  <Text accessibilityLiveRegion="polite" style={[s.note, { color: c.muted }]}>
                    {status}
                  </Text>
                  {link('Stop', stop)}
                  {mode === 'Direct' &&
                    !partial &&
                    link(allowDownload ? 'Answer offline' : 'Answer offline · 240 MB', () => {
                      stop();
                      void enableOffline();
                    })}
                </View>
              )}
              {!!notice && <Text style={[s.note, { color: c.muted }]}>{notice}</Text>}
              {!!file &&
                link('Attached text · ' + file.length + ' characters  × Remove', () => setFile(''))}
              <View style={[s.composer, { borderColor: c.border, backgroundColor: c.surface }]}>
                {web && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Attach a text file"
                    onPress={attach}
                    style={s.icon}
                  >
                    <Text style={{ color: c.accent, fontSize: 24 }}>＋</Text>
                  </Pressable>
                )}
                <TextInput
                  ref={input}
                  value={draft}
                  onChangeText={setDraft}
                  multiline
                  maxLength={4000}
                  accessibilityLabel="Message mishirji ka bot"
                  placeholder="Ask Mishirji…"
                  placeholderTextColor={c.muted}
                  style={{
                    flex: 1,
                    color: c.text,
                    fontSize: 16,
                    lineHeight: 24,
                    padding: 10,
                    minHeight: 44,
                    maxHeight: 140,
                  }}
                  onKeyPress={(e) => {
                    const k = e.nativeEvent as {
                      key: string;
                      shiftKey?: boolean;
                      isComposing?: boolean;
                      keyCode?: number;
                    };
                    if (web && k.key === 'Enter' && !k.shiftKey && !k.isComposing && k.keyCode !== 229) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Send message"
                  onPress={() => send()}
                  disabled={!draft.trim() || busy || consent}
                  style={[
                    s.icon,
                    { backgroundColor: c.accent, opacity: !draft.trim() || busy || consent ? 0.42 : 1 },
                  ]}
                >
                  <Text style={{ color: c.ink, fontSize: 25 }}>↑</Text>
                </Pressable>
              </View>
              <Text style={[s.note, { color: c.muted, textAlign: 'center', paddingVertical: 10 }]}>
                {mode === 'Direct'
                  ? 'Chat and files go to Mishirji on Render'
                  : mode === 'Device'
                    ? 'Offline AI · On this device'
                    : mode === 'Cloud'
                      ? 'Puter · Cloud usage limits apply'
                      : 'Server · Provider access required'}{' '}
                · AI can make mistakes.
              </Text>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: { width: '100%', maxWidth: 940, flex: 1, alignSelf: 'center' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center', flexWrap: 'wrap' },
  pill: { borderWidth: 1, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20 },
  title: { fontFamily: serif, fontSize: 38, letterSpacing: -1.4 },
  note: { fontSize: 13, lineHeight: 20 },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 1.5 },
  thread: { paddingVertical: 22, flexGrow: 1, gap: 24 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 10 },
  composer: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 10,
  },
  icon: { width: 44, height: 44, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
