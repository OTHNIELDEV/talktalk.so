import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Archive,
  ArrowUp,
  ArrowUpRight,
  AudioLines,
  BadgeCheck,
  Ban,
  BatteryFull,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleHelp,
  CircleMinus,
  CircleParking,
  ContactRound,
  Copy,
  Eye,
  Flag,
  Flame,
  FlaskConical,
  Gift,
  Globe,
  Heart,
  Home,
  Images,
  KeyRound,
  Languages,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Pencil,
  Phone,
  Pin,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Signal,
  Sparkles,
  Square,
  SquareCheck,
  Star,
  Ticket,
  UserRound,
  UserRoundX,
  Wifi,
  X
} from 'lucide-react';
import { aiInterviewSteps, navItems, photo } from './data';
import { ttEngine } from './engine/client';
import { SUPPORTED_LANGUAGES, createTranslator, getLangMeta } from './i18n';
import { AccountCenter, GlobalAuth } from './components/GlobalMembership';
import { AdminBackoffice, AvatarUploader, LegalView } from './components/LaunchSuites';
import './style.css';

const Icons = {
  Archive,
  ArrowUp,
  ArrowUpRight,
  AudioLines,
  BadgeCheck,
  Ban,
  BatteryFull,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleHelp,
  CircleMinus,
  CircleParking,
  ContactRound,
  Copy,
  Eye,
  Flag,
  Flame,
  FlaskConical,
  Gift,
  Globe,
  Heart,
  Home,
  Images,
  KeyRound,
  Languages,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Pencil,
  Phone,
  Pin,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Signal,
  Sparkles,
  Square,
  SquareCheck,
  Star,
  Ticket,
  UserRound,
  UserRoundX,
  Wifi,
  X
};

function Icon({ name, size = 20, strokeWidth = 1.65, ...props }) {
  const Component = Icons[name] || Icons.Circle;
  return <Component size={size} strokeWidth={strokeWidth} {...props} />;
}

function Wordmark({ className = '' }) {
  return (
    <span className={`brand-wordmark ${className}`}>
      talktalk<i>.so</i>
    </span>
  );
}

function normalizeUserId(raw) {
  if (!raw) return 'p-1';
  if (/^\d+$/.test(raw)) return `p-${raw}`;
  return raw;
}

function getInitialSavedLanguage() {
  try {
    const saved = localStorage.getItem('ttso_lang');
    if (saved && SUPPORTED_LANGUAGES.some((l) => l.label === saved)) return saved;
  } catch {
    // ignore storage restrictions
  }
  return null;
}

function App() {
  const [route, setRoute] = useState(() => location.hash.slice(1) || 'inbox');
  const [booting, setBooting] = useState(true);
  const [engineInfo, setEngineInfo] = useState(null);

  // Server-backed canonical state
  const [me, setMe] = useState({
    id: 'u-demo',
    handle: 'talktalk_so',
    name: '민준',
    gender: 'male',
    age: 29,
    region: '서울특별시 성동구',
    bio: '늦은 밤 LP 음악과 따뜻한 대화 한 잔을 좋아해요.',
    mood: '차분한 심야 톤'
  });
  const [settings, setSettings] = useState(() => ({
    notifications: true,
    voice: true,
    public: true,
    translate: true,
    font: '보통',
    translation: '자동',
    language: getInitialSavedLanguage() || '한국어',
    blindNickname: '가을같은편지'
  }));
  const [peopleList, setPeopleList] = useState([]);
  const [likes, setLikes] = useState([]);
  const [blockedIds, setBlockedIds] = useState([]);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [todayPosts, setTodayPosts] = useState([]);

  // Active Chat Room state (synced with REST + WebSocket)
  const [activeRoom, setActiveRoom] = useState(null);
  const [activeMessages, setActiveMessages] = useState([]);
  const [translations, setTranslations] = useState({});
  const [inboxTranslations, setInboxTranslations] = useState({});
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [switchingPersona, setSwitchingPersona] = useState(false);
  const [wingmanOpen, setWingmanOpen] = useState(true);
  const [wingmanTone, setWingmanTone] = useState('soft');
  const [wingmanText, setWingmanText] = useState('');
  const [wingmanLoading, setWingmanLoading] = useState(false);
  const [trustAlert, setTrustAlert] = useState(null);

  // UI states
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [homeTab, setHomeTab] = useState(0);
  const [mineTab, setMineTab] = useState(1);
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [inboxQuery, setInboxQuery] = useState('');
  const [locationOn, setLocationOn] = useState(false);
  const [purpose, setPurpose] = useState('데이트');
  const [city, setCity] = useState('서울특별시');
  const [tasteIdx, setTasteIdx] = useState(5);
  const [ratingMap, setRatingMap] = useState({});
  const [search, setSearch] = useState('');
  const [age, setAge] = useState('전체');
  const [draft, setDraft] = useState('');
  const [todayDraft, setTodayDraft] = useState('');
  const [matching, setMatching] = useState(false);
  const [gallery, setGallery] = useState(0);
  const [guide, setGuide] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState(null);

  const scrollRef = useRef(null);
  const voiceTimer = useRef(null);

  const [view, param] = route.split('/');
  const resolvedProfileId = normalizeUserId(param);
  const currentPerson =
    peopleList.find((p) => p.id === resolvedProfileId) || peopleList[0] || {
      id: 'p-1',
      name: '나니!',
      age: 28,
      region: '서울특별시 용산구',
      distance: '1.8km',
      bio: '',
      tags: [],
      interests: [],
      image: 1,
      purpose: '데이트',
      matchScore: 95,
      matchReason: '',
      compat: { tempo: 94, taste: 95, vibe: 93 },
      voiceMood: '따뜻한 카페 톤',
      voiceDuration: '0:14'
    };

  const unreadCount = rooms.filter((r) => r.unread).length;
  const hasBottomNav = navItems.some((n) => n[0] === view);
  const langMeta = getLangMeta(settings.language);
  const t = createTranslator(settings.language);

  const showToast = useCallback((text) => setToast(text), []);

  const go = useCallback((target) => {
    if (location.hash.slice(1) === target) {
      setRoute(target);
      return;
    }
    history.pushState({ talktalk: true }, '', `#${target}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, []);

  const back = useCallback(() => {
    setDrawer(false);
    if (history.state?.talktalk) history.back();
    else go('inbox');
  }, [go]);

  // Refresh all core server collections for authenticated user
  const hydrateSession = useCallback(async (sessionPayload) => {
    setMe(sessionPayload.user);
    const savedLang = getInitialSavedLanguage();
    let effectiveSettings = sessionPayload.settings;
    if (savedLang && savedLang !== sessionPayload.settings?.language) {
      try {
        const synced = await ttEngine.updateSettings({ language: savedLang, translate: true });
        if (synced?.settings) effectiveSettings = synced.settings;
      } catch {
        effectiveSettings = { ...sessionPayload.settings, language: savedLang, translate: true };
      }
    }
    setSettings(effectiveSettings);
    setLikes(sessionPayload.likes || []);
    setBlockedIds(sessionPayload.blocked || []);
    if (sessionPayload.health) setEngineInfo(sessionPayload.health);

    if (Array.isArray(sessionPayload.people) && Array.isArray(sessionPayload.rooms)) {
      setPeopleList(sessionPayload.people);
      setRooms(sessionPayload.rooms);
      // Secondary feeds load non-blocking in background so chat inbox renders immediately
      Promise.all([ttEngine.getTodayPosts().catch(() => null), ttEngine.getBlocks().catch(() => null)]).then(
        ([todayRes, blkRes]) => {
          if (todayRes?.posts) setTodayPosts(todayRes.posts);
          if (blkRes?.users) setBlockedUsers(blkRes.users);
        }
      );
      return;
    }

    const [disc, roomRes, todayRes, blkRes] = await Promise.all([
      ttEngine.getDiscovery(),
      ttEngine.listRooms(),
      ttEngine.getTodayPosts(),
      ttEngine.getBlocks()
    ]);
    setPeopleList(disc.people || []);
    setRooms(roomRes.rooms || []);
    setTodayPosts(todayRes.posts || []);
    setBlockedUsers(blkRes.users || []);
  }, []);

  // Initial engine bootstrap (honors ?persona=male|female for side-by-side mutual testing)
  useEffect(() => {
    let alive = true;
    async function boot() {
      try {
        const urlPersona = new URLSearchParams(window.location.search).get('persona');
        let session = null;
        if (urlPersona === 'female' || urlPersona === 'male') {
          session = await ttEngine.demoLogin(urlPersona, { tabScoped: true, includeBootstrap: true });
        } else {
          try {
            session = await ttEngine.bootstrap();
          } catch {
            session = await ttEngine.demoLogin('male', { includeBootstrap: true });
          }
        }
        if (alive && session) {
          await hydrateSession(session);
        }
      } catch (err) {
        if (alive) showToast(err.message || '엔진 연결에 실패했습니다.');
      } finally {
        if (alive) setBooting(false);
      }
    }
    boot();
    return () => {
      alive = false;
    };
  }, [hydrateSession, showToast]);

  // Real-time lightweight sync polling so two tabs (Male & Female) see each other's messages live on Vercel
  useEffect(() => {
    if (booting) return undefined;
    if (view === 'chat' && activeRoom?.id) {
      const id = setInterval(() => {
        ttEngine
          .getRoomMessages(activeRoom.id)
          .then((res) => {
            setActiveRoom(res.room);
            setActiveMessages((prev) =>
              prev.length !== (res.messages || []).length ||
              prev.at(-1)?.id !== (res.messages || []).at(-1)?.id
                ? res.messages || []
                : prev
            );
          })
          .catch(() => {});
      }, 2800);
      return () => clearInterval(id);
    }
    if (view === 'inbox') {
      const id = setInterval(() => {
        ttEngine
          .listRooms()
          .then((r) => setRooms(r.rooms || []))
          .catch(() => {});
      }, 4000);
      return () => clearInterval(id);
    }
    return undefined;
  }, [booting, view, activeRoom?.id]);

  // Authenticated WebSocket real-time listener
  useEffect(() => {
    if (booting) return undefined;
    return ttEngine.connectWs((event) => {
      if (event?.type === 'message:new') {
        ttEngine.listRooms().then((r) => setRooms(r.rooms || [])).catch(() => {});
        if (view === 'chat' && activeRoom?.id === event.roomId) {
          ttEngine
            .getRoomMessages(event.roomId)
            .then((res) => {
              setActiveRoom(res.room);
              setActiveMessages(res.messages || []);
            })
            .catch(() => {});
        }
      }
    });
  }, [booting, view, activeRoom?.id]);

  // Hash navigation listener
  useEffect(() => {
    const onHash = () => {
      setRoute(location.hash.slice(1) || 'inbox');
      setGallery(0);
      setDrawer(false);
      setLangMenuOpen(false);
      setDraft('');
      setTrustAlert(null);
      setPlayingVoiceId(null);
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.documentElement.lang = langMeta.code;
  }, [langMeta.code]);

  // Translate inbox preview snippets into user's chosen translation language
  useEffect(() => {
    if (view !== 'inbox' || !rooms.length) return;
    if (!settings.translate && langMeta.code === 'ko') return;
    let alive = true;
    const targetCode = langMeta.code;
    const pending = rooms
      .filter((r) => r.type !== 'blind' && r.lastMessage?.text)
      .filter((r) => {
        const key = `${r.id}:${targetCode}:${r.lastMessage.text}`;
        if (inboxTranslations[key]) return false;
        const txt = r.lastMessage.text;
        // Skip translating if message is already clearly in the target language
        if (targetCode === 'ko' && /[\uAC00-\uD7AF]/.test(txt)) return false;
        if (targetCode === 'en' && !/[\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FFFăâđêôơư]/i.test(txt))
          return false;
        return true;
      });
    if (!pending.length) return;
    Promise.all(
      pending.map((r) => {
        const key = `${r.id}:${targetCode}:${r.lastMessage.text}`;
        return ttEngine
          .translateMessage(r.lastMessage.text, r.partner?.id || undefined, targetCode)
          .then((res) => [key, res.translated])
          .catch(() => [key, '']);
      })
    ).then((entries) => {
      if (!alive) return;
      setInboxTranslations((prev) => {
        const next = { ...prev };
        for (const [k, v] of entries) {
          if (v) next[k] = v;
        }
        return next;
      });
    });
    return () => {
      alive = false;
    };
  }, [view, rooms, settings.translate, langMeta.code, inboxTranslations]);

  // Load room messages whenever entering #chat/:param
  useEffect(() => {
    if (view !== 'chat' || booting) return;
    let alive = true;
    async function loadRoom() {
      try {
        let targetRoomId = param;
        // Support legacy numeric shortcuts like #chat/1 or #chat/99 seamlessly
        if (param === '99') {
          const res = await ttEngine.openBlindRoom();
          targetRoomId = res.roomId;
        } else if (/^\d+$/.test(param)) {
          const res = await ttEngine.openDirectRoom(`p-${param}`);
          targetRoomId = res.roomId;
        }
        const data = await ttEngine.getRoomMessages(targetRoomId);
        if (!alive) return;
        setActiveRoom(data.room);
        setActiveMessages(data.messages || []);
        const latestRisk = [...(data.messages || [])].reverse().find((m) => m.risk)?.risk || null;
        setTrustAlert(latestRisk);
        const roomList = await ttEngine.listRooms();
        if (alive) setRooms(roomList.rooms || []);
      } catch (err) {
        if (alive) showToast(err.message || '대화방을 불러올 수 없습니다.');
      }
    }
    loadRoom();
    return () => {
      alive = false;
    };
  }, [view, param, booting, settings.language, settings.translate, showToast]);

  // Fetch contextual AI Wingman reply from backend engine
  useEffect(() => {
    if (view !== 'chat' || !activeRoom?.id || !wingmanOpen) return;
    let alive = true;
    setWingmanLoading(true);
    ttEngine
      .getWingmanReply(activeRoom.id, wingmanTone)
      .then((res) => {
        if (alive) setWingmanText(res.text || '');
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setWingmanLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [view, activeRoom?.id, wingmanTone, wingmanOpen, activeMessages.length]);

  // Fetch AI Nuance Translations from backend when translate toggle is ON
  useEffect(() => {
    if (view !== 'chat' || !settings.translate || !activeMessages.length) return;
    let alive = true;
    const targetCode = langMeta.code;
    const missing = activeMessages.filter((m) => !translations[`${m.id}:${targetCode}`]);
    if (!missing.length) return;
    Promise.all(
      missing.map((m) =>
        ttEngine
          .translateMessage(m.text, activeRoom?.partner?.id || undefined, targetCode)
          .then((res) => [`${m.id}:${targetCode}`, res.translated])
          .catch(() => [`${m.id}:${targetCode}`, ''])
      )
    ).then((entries) => {
      if (!alive) return;
      setTranslations((prev) => {
        const next = { ...prev };
        for (const [id, tr] of entries) {
          if (tr) next[id] = tr;
        }
        return next;
      });
    });
    return () => {
      alive = false;
    };
  }, [view, settings.translate, activeMessages, activeRoom?.partner?.id, translations, langMeta.code]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => () => clearTimeout(voiceTimer.current), []);

  useEffect(() => {
    if (view === 'chat') {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [activeMessages.length, view]);

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        setModal(null);
        setDrawer(false);
        setLangMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  const switchPerspective = async (targetGender) => {
    if (switchingPersona || me.gender === targetGender) return;
    setSwitchingPersona(true);
    try {
      const session = await ttEngine.demoLogin(targetGender, { tabScoped: true });
      setTranslations({});
      setInboxTranslations({});
      setActiveMessages([]);
      setTrustAlert(null);
      await hydrateSession(session);
      const nextT = createTranslator(session?.settings?.language || settings.language);
      showToast(targetGender === 'female' ? nextT.switchedToFemale : nextT.switchedToMale);
      // If currently inside the shared mutual room, stay right inside it from the opposite perspective!
      if (view === 'chat' && (activeRoom?.id === 'r-mutual-demo' || param === 'r-mutual-demo')) {
        const fresh = await ttEngine.getRoomMessages('r-mutual-demo');
        setActiveRoom(fresh.room);
        setActiveMessages(fresh.messages || []);
      } else {
        go('inbox');
      }
    } catch (err) {
      showToast(err.message || '시각 전환에 실패했습니다.');
    } finally {
      setSwitchingPersona(false);
    }
  };

  const openOppositeViewTab = () => {
    const opposite = me.gender === 'female' ? 'male' : 'female';
    const url = `${window.location.origin}/?persona=${opposite}#chat/r-mutual-demo`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const selectLanguage = async (langLabel) => {
    try {
      localStorage.setItem('ttso_lang', langLabel);
    } catch {
      // ignore storage errors
    }
    setLangMenuOpen(false);
    setTranslations({});
    setInboxTranslations({});
    setSettings((s) => ({ ...s, language: langLabel, translate: true }));
    const nextT = createTranslator(langLabel);
    showToast(nextT.langChangedToast(langLabel));
    try {
      const res = await ttEngine.updateSettings({ language: langLabel, translate: true });
      if (res?.settings) setSettings(res.settings);
    } catch (err) {
      showToast(err.message);
    }
  };

  const renderLanguageSwitcher = (variant = 'floating') => (
    <div className={`lang-switcher ${variant}`}>
      <button
        type="button"
        className={`lang-trigger ${langMenuOpen ? 'open' : ''}`}
        aria-haspopup="menu"
        aria-expanded={langMenuOpen}
        aria-label={t.langMenuTitle}
        onClick={(e) => {
          e.stopPropagation();
          setLangMenuOpen((v) => !v);
        }}
      >
        <Icon name="Globe" size={14} />
        <span>{langMeta.short}</span>
        {settings.translate && <i className="lang-live-dot" />}
        <Icon name="ChevronDown" size={12} />
      </button>

      {langMenuOpen && (
        <div className="lang-menu" role="menu" onClick={(e) => e.stopPropagation()}>
          <div className="lang-menu-head">
            <Icon name="Languages" size={13} />
            <span>{t.langMenuTitle}</span>
          </div>
          <div className="lang-options">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = settings.language === lang.label;
              return (
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  key={lang.code}
                  className={active ? 'active' : ''}
                  onClick={() => selectLanguage(lang.label)}
                >
                  <span className="lang-code-pill">{lang.short}</span>
                  <span className="lang-native">{lang.native}</span>
                  {active && <Icon name="Check" size={14} className="lang-check" />}
                </button>
              );
            })}
          </div>
          <div className="lang-menu-foot">
            <div>
              <strong>{t.autoTranslateLabel}</strong>
              <small>{settings.translate ? t.autoTranslateOn : t.autoTranslateOff}</small>
            </div>
            <button
              type="button"
              className={`toggle ${settings.translate ? 'on' : ''}`}
              role="switch"
              aria-checked={settings.translate}
              aria-label={t.autoTranslateLabel}
              onClick={() => updateSetting('translate', !settings.translate)}
            >
              <span />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // Server-backed Actions
  const toggleLike = async (targetId, e) => {
    if (e) e.stopPropagation();
    try {
      const res = await ttEngine.toggleLike(targetId);
      setLikes(res.likes || []);
      showToast(res.liked ? '관심회원에 저장했어요 ✦' : '관심회원에서 해제했어요.');
    } catch (err) {
      showToast(err.message);
    }
  };

  const updateSetting = async (key, value) => {
    setSettings((s) => ({ ...s, [key]: value }));
    try {
      const res = await ttEngine.updateSettings({ [key]: value });
      setSettings(res.settings);
    } catch (err) {
      showToast(err.message);
    }
  };

  const startChat = async (person = currentPerson) => {
    try {
      const res = await ttEngine.openDirectRoom(person.id);
      const roomList = await ttEngine.listRooms();
      setRooms(roomList.rooms || []);
      go(`chat/${res.roomId}`);
    } catch (err) {
      showToast(err.message);
    }
  };

  const sendChatText = async (text, isHostAnswer = false) => {
    const trimmed = text.trim();
    if (!trimmed || !activeRoom?.id) return;
    try {
      const res = await ttEngine.sendMessage(activeRoom.id, trimmed, isHostAnswer);
      setActiveMessages((prev) => [...prev, res.message]);
      if (res.blind) {
        setActiveRoom((prev) =>
          prev
            ? {
                ...prev,
                blind: res.blind,
                partner: res.blind.revealedPartner
                  ? { ...prev.partner, ...res.blind.revealedPartner }
                  : prev.partner
              }
            : prev
        );
      }
      if (res.trustAlert) {
        setTrustAlert(res.trustAlert);
      }
      const roomList = await ttEngine.listRooms();
      setRooms(roomList.rooms || []);
      return res;
    } catch (err) {
      showToast(err.message);
      return null;
    }
  };

  const handleSendSubmit = async (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft;
    setDraft('');
    await sendChatText(text);
  };

  const submitTodayPost = async (e) => {
    e.preventDefault();
    if (!todayDraft.trim()) return;
    try {
      const res = await ttEngine.createTodayPost(todayDraft.trim());
      setTodayPosts((prev) => [res.post, ...prev]);
      setTodayDraft('');
      showToast('오늘톡 저널에 저장했어요.');
    } catch (err) {
      showToast(err.message);
    }
  };

  const triggerVoicePreview = (person, e) => {
    if (e) e.stopPropagation();
    setPlayingVoiceId(person.id);
    clearTimeout(voiceTimer.current);
    voiceTimer.current = setTimeout(() => setPlayingVoiceId(null), 2200);
    showUnavailable(
      `${person.name}님의 보이스 노트 (${person.voiceMood || '스튜디오 보정'})`,
      'AI 잡음 제거·보이스 무드 분석 UI 체험입니다. 실제 음성 파일 스트리밍은 미디어 스토리지 연동 후 지원됩니다.'
    );
  };

  const showUnavailable = (
    title,
    body = '실제 외부 결제·음성·SMS 서비스 연동 후 사용할 수 있습니다.'
  ) => setModal({ type: 'notice', title, body });

  const iconButton = (name, label, fn, cls = '', size = 19) => (
    <button
      type="button"
      className={`icon-button ${cls}`}
      aria-label={label}
      onClick={fn}
    >
      <Icon name={name} size={size} />
    </button>
  );

  const pageHeader = (title, right = null) => (
    <header className="page-header">
      {iconButton('ChevronLeft', '뒤로', back)}
      <h1>{title}</h1>
      <div className="header-actions">{right}</div>
    </header>
  );

  const sectionHeader = (num, title, subtitle = '', action = true) => (
    <div className="section-head">
      <div>
        <span className="section-eyebrow">
          <em>{num}</em> {subtitle || 'CURATED'}
        </span>
        <h2>{title}</h2>
      </div>
      {action && (
        <button
          type="button"
          className="more-link"
          onClick={() => go(`collection/${encodeURIComponent(title)}`)}
        >
          전체 <Icon name="ArrowUpRight" size={13} />
        </button>
      )}
    </div>
  );

  const avatar = (person, online = false) => (
    <span className="avatar">
      <img src={photo(person)} alt="" />
      {online && <i className="online-dot" />}
    </span>
  );

  const galleryCard = (person, opts = {}) => {
    const { firstMessage = false, tall = false, wide = false } = opts;
    const liked = likes.includes(person.id);
    return (
      <article
        className={`gallery-card ${tall ? 'tall' : ''} ${wide ? 'wide' : ''}`}
        key={person.id}
      >
        <button
          type="button"
          className="card-image"
          aria-label={`${person.name} 프로필 보기`}
          onClick={() => go(`profile/${person.id}`)}
        >
          <img src={photo(person)} alt={`${person.name} 가상 프로필`} />
          <div className="card-top-badges">
            {person.isGlobal && <span className="global-mini-pill">AI 번역</span>}
            {person.matchScore && <span className="match-mini-pill">✦ {person.matchScore}%</span>}
            {person.online && <span className="live-pill">LIVE</span>}
          </div>
          <div className="card-shade">
            <strong>
              {person.name} <small>{person.age}</small>
            </strong>
            <span className="card-loc">{person.region}</span>
            {firstMessage ? (
              <span className="online-text">
                <i className={person.online ? 'on' : ''} />
                {person.activeText}
              </span>
            ) : (
              <div className="card-tags">
                {(person.tags || []).map((t) => (
                  <span key={t}>#{t}</span>
                ))}
              </div>
            )}
          </div>
        </button>
        <button
          type="button"
          className={`card-like-fab ${liked ? 'liked' : ''}`}
          aria-label={`${person.name} 관심회원 토글`}
          onClick={(e) => toggleLike(person.id, e)}
        >
          <Icon name="Heart" size={14} fill={liked ? 'currentColor' : 'none'} />
        </button>
        {firstMessage && (
          <button
            type="button"
            className="first-message"
            onClick={() => startChat(person)}
          >
            <Icon name="Send" size={12} /> 첫 메시지
          </button>
        )}
      </article>
    );
  };

  const salonRow = (person) => (
    <div key={person.id} className="salon-row-wrap">
      <button
        type="button"
        className="salon-row"
        onClick={() => go(`profile/${person.id}`)}
      >
        {avatar(person, person.online)}
        <span className="row-body">
          <strong>
            {person.name}
            <small>{person.age}</small>
            <em className="row-purpose">✦ {person.matchScore}%</em>
          </strong>
          <small className="row-loc">
            {person.region} · {person.purpose}
          </small>
          <p>{person.bio}</p>
        </span>
      </button>
      <button
        type="button"
        className="row-chat-btn"
        aria-label={`${person.name}와 대화하기`}
        onClick={() => startChat(person)}
      >
        <Icon name="MessageCircle" size={16} />
      </button>
    </div>
  );

  function HomeView() {
    if (!peopleList.length) {
      return (
        <>
          <header className="masthead">
            <span className="header-spacer" />
            <Wordmark />
            <span className="header-spacer" />
          </header>
          <Empty icon="Sparkles" text="tt.so AI 엔진에서 추천 멤버를 불러오는 중..." />
        </>
      );
    }

    const spotlightList = peopleList.slice(0, 5);
    const heroPerson = spotlightList[spotlightIdx % spotlightList.length] || peopleList[0];
    const heroLiked = likes.includes(heroPerson.id);

    const tastePerson = peopleList[tasteIdx % peopleList.length];
    const currentRating = ratingMap[tastePerson.id] || 0;
    const cityMatches = peopleList.filter((p) => p.region.startsWith(city));
    const purposeMatches = peopleList.filter((p) => p.purpose === purpose);
    const topBento = peopleList.slice(2, 5);
    const voiceMembers = peopleList.filter((p) => p.voiceDuration);

    return (
      <>
        <header className="masthead">
          <button
            type="button"
            className="loc-pill-btn"
            onClick={() => setModal({ type: 'location', title: '내 동네 설정' })}
          >
            <Icon name="MapPin" size={12} />
            <span>{locationOn ? city.replace('특별시', '').replace('광역시', '') : '위치'}</span>
          </button>
          <button
            type="button"
            className="wordmark-btn"
            aria-label="맨 위로"
            onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <Wordmark />
          </button>
          <div className="header-actions">
            {renderLanguageSwitcher('inline')}
            {iconButton('Bell', '알림메시지함', () => go('notifications'), '', 18)}
            {iconButton('Search', '회원 검색', () => go('search'), '', 18)}
          </div>
        </header>

        <div className="editorial-tabs sticky-tabs">
          {[
            ['DISCOVER', t.tabDiscover],
            ['JOURNAL', t.tabJournal]
          ].map(([en, label], i) => (
            <button
              type="button"
              key={en}
              className={homeTab === i ? 'active' : ''}
              onClick={() => setHomeTab(i)}
            >
              <small>{en}</small>
              <span>{label}</span>
            </button>
          ))}
        </div>

        {homeTab === 0 ? (
          <div className="home-content">
            <section className="hero-section">
              <div className="hero-cover">
                <button
                  type="button"
                  className="hero-photo-trigger"
                  aria-label={`${heroPerson.name} 프로필 보기`}
                  onClick={() => go(`profile/${heroPerson.id}`)}
                >
                  <img src={photo(heroPerson)} alt={`${heroPerson.name} 오늘의 큐레이션`} />
                </button>
                <div className="hero-top-row">
                  <div className="hero-tag-group">
                    <span className="issue-tag">TODAY&apos;S CURATION</span>
                    <span className="ai-match-badge">
                      <Icon name="Sparkles" size={11} /> AI 궁합 {heroPerson.matchScore}%
                    </span>
                  </div>
                  <button
                    type="button"
                    className={`hero-like-btn ${heroLiked ? 'liked' : ''}`}
                    aria-label={`${heroPerson.name} 관심회원 토글`}
                    onClick={(e) => toggleLike(heroPerson.id, e)}
                  >
                    <Icon name="Heart" size={16} fill={heroLiked ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <div className="hero-overlay">
                  <div className="hero-meta-row">
                    <span>{heroPerson.region}</span>
                    <i>·</i>
                    <span>{heroPerson.purpose}</span>
                  </div>
                  <h2>
                    {heroPerson.name} <em>{heroPerson.age}</em>
                  </h2>
                  <div className="ai-reason-line">
                    <Icon name="Sparkles" size={12} />
                    <span>{heroPerson.matchReason}</span>
                  </div>
                  <div className="hero-cta-row">
                    <button
                      type="button"
                      className="gold-cta"
                      onClick={() => startChat(heroPerson)}
                    >
                      대화 시작하기 <Icon name="ArrowUpRight" size={15} />
                    </button>
                    <button
                      type="button"
                      className="glass-cta"
                      onClick={() => go(`profile/${heroPerson.id}`)}
                    >
                      프로필
                    </button>
                  </div>
                </div>
              </div>

              <div className="spotlight-strip" aria-label="오늘의 추천 친구 선택">
                {spotlightList.map((p, i) => (
                  <button
                    type="button"
                    key={p.id}
                    className={spotlightIdx % spotlightList.length === i ? 'active' : ''}
                    onClick={() => setSpotlightIdx(i)}
                  >
                    <img src={photo(p)} alt={p.name} />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </section>

            <section>
              {sectionHeader('01', '방금 접속', 'AWAKE NOW')}
              <div className="film-rail">
                {peopleList
                  .filter((p) => p.online)
                  .map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      className="film-tile"
                      onClick={() => go(`profile/${p.id}`)}
                    >
                      <span className="film-frame">
                        <img src={photo(p)} alt={p.name} />
                        <i className="sage-dot" />
                      </span>
                      <strong>{p.name}</strong>
                      <small>{p.region.split(' ').at(-1)}</small>
                    </button>
                  ))}
              </div>
            </section>

            <section>
              {sectionHeader('02', '가까운 동네친구', locationOn ? `${city} LOUNGE` : 'NEARBY')}
              {locationOn ? (
                <>
                  <div className="lounge-active-strip">
                    <span>
                      <Icon name="MapPin" size={13} /> <strong>{city}</strong> 주변 멤버 큐레이션
                    </span>
                    <button
                      type="button"
                      onClick={() => setModal({ type: 'location', title: '내 동네 설정' })}
                    >
                      지역 변경
                    </button>
                  </div>
                  <div className="card-rail">
                    {(cityMatches.length ? cityMatches : peopleList.slice(0, 4)).map((p) =>
                      galleryCard(p)
                    )}
                  </div>
                </>
              ) : (
                <div className="nearby-lounge-card">
                  <div>
                    <span className="eyebrow-gold">LOCAL CONCIERGE</span>
                    <strong>가까운 동네의 멤버를 만나보세요</strong>
                    <p>위치를 활성화하면 같은 생활권의 멤버를 먼저 소개해드려요.</p>
                  </div>
                  <button
                    type="button"
                    className="outline-gold-btn"
                    onClick={() => setModal({ type: 'location', title: '내 동네 설정' })}
                  >
                    <Icon name="MapPin" size={14} /> 위치 활성화
                  </button>
                </div>
              )}
            </section>

            <section>
              {sectionHeader('03', '매력 상위 10%', 'SIGNATURE PICK')}
              {topBento.length >= 3 ? (
                <div className="bento-grid">
                  <div className="bento-left">{galleryCard(topBento[0], { tall: true })}</div>
                  <div className="bento-right">
                    {galleryCard(topBento[1], { wide: true })}
                    {galleryCard(topBento[2], { wide: true })}
                  </div>
                </div>
              ) : (
                <div className="card-rail">{topBento.map((p) => galleryCard(p))}</div>
              )}
            </section>

            <section>
              {sectionHeader('04', '새로운 인연', 'NEW ARRIVALS')}
              <div className="card-rail">{peopleList.slice(5).map((p) => galleryCard(p))}</div>
            </section>

            <section>
              {sectionHeader('05', '내 목소리 어때요?', 'AI VOICE LOUNGE')}
              <div className="voice-list">
                {voiceMembers.slice(0, 4).map((p) => {
                  const playing = playingVoiceId === p.id;
                  return (
                    <div key={p.id} className="voice-track">
                      <button
                        type="button"
                        className="voice-track-main"
                        onClick={() => go(`profile/${p.id}`)}
                      >
                        <img src={photo(p)} alt={p.name} />
                        <span className="voice-track-info">
                          <strong>
                            {p.name} <small>{p.age}</small>
                          </strong>
                          <span>
                            {p.voiceMood} · {p.region.split(' ').at(-1)}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`voice-play-pill ${playing ? 'playing' : ''}`}
                        aria-label={`${p.name} 음성 듣기`}
                        onClick={(e) => triggerVoicePreview(p, e)}
                      >
                        <Icon name="Play" size={11} fill="currentColor" />
                        <span className="eq-bars" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                        <small>{p.voiceDuration}</small>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section>
              {sectionHeader('06', '지역별 동네 모임', 'CITY SALON')}
              <div className="chips">
                {['서울특별시', '부산광역시', '인천광역시', '대전광역시'].map((c) => (
                  <button
                    type="button"
                    key={c}
                    className={city === c ? 'selected' : ''}
                    onClick={() => setCity(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="salon-surface">
                {cityMatches.length ? (
                  cityMatches.slice(0, 3).map(salonRow)
                ) : (
                  <Empty icon="MapPin" text="아직 이 지역에 추천 친구가 없어요." compact />
                )}
              </div>
            </section>

            <section>
              {sectionHeader('07', '이용 목적', 'INTENTION')}
              <div className="chips">
                {['데이트', '이성친구', '결혼', '친구만들기', '번개'].map((p) => (
                  <button
                    type="button"
                    key={p}
                    className={purpose === p ? 'selected' : ''}
                    onClick={() => setPurpose(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="salon-surface">
                {purposeMatches.length ? (
                  purposeMatches.slice(0, 3).map(salonRow)
                ) : (
                  <Empty icon="Users" text="새로운 친구를 기다리고 있어요." compact />
                )}
              </div>
            </section>

            <section>
              <div className="section-head">
                <div>
                  <span className="section-eyebrow">
                    <em>08</em> TASTE GALLERY
                  </span>
                  <h2>오늘의 취향 체크</h2>
                </div>
                <button
                  type="button"
                  className="more-link"
                  onClick={() => setTasteIdx((n) => (n + 1) % peopleList.length)}
                >
                  <Icon name="RefreshCw" size={12} /> 다음 친구
                </button>
              </div>
              <div className="taste-note">
                <span>
                  받은 답장 <strong>0명</strong> · AI 궁합 <strong>{tastePerson.matchScore}%</strong>
                </span>
                <small>{tastePerson.matchReason}</small>
              </div>
              <div className="taste-card">
                <img src={photo(tastePerson)} alt="오늘의 취향 추천 가상 프로필" />
                <span className="photo-count">
                  {(tasteIdx % peopleList.length) + 1}/{peopleList.length}
                </span>
                <div className="card-shade">
                  <strong>
                    {tastePerson.name}, <small>{tastePerson.age}세</small>
                  </strong>
                  <span className="card-loc">{tastePerson.region}</span>
                  <p>{tastePerson.bio}</p>
                </div>
              </div>
              <div className="rating-bar">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-label={`하트 ${n}개`}
                    className={currentRating >= n ? 'filled' : ''}
                    onClick={async () => {
                      setRatingMap((prev) => ({ ...prev, [tastePerson.id]: n }));
                      if (n === 5 && !likes.includes(tastePerson.id)) {
                        await toggleLike(tastePerson.id);
                      }
                    }}
                  >
                    <Icon name="Heart" size={22} fill={currentRating >= n ? 'currentColor' : 'none'} />
                  </button>
                ))}
              </div>
              <p className="rating-caption">✦ 5개를 주면 상대에게 알리고 관심회원에 저장돼요</p>
            </section>

            <button
              type="button"
              className="security-banner"
              onClick={() =>
                showUnavailable(
                  'AI Trust Shield · 서버 실시간 보안 가드',
                  'tt.so 서버 엔진이 대화 중 계좌·송금·인증번호·외부 메신저 유도 패턴을 실시간 감지해 본인에게만 비공개 경고를 띄우고, LLM 호출 전 PII를 자동 마스킹합니다.'
                )
              }
            >
              <span>
                <small>AI TRUST SHIELD · SERVER ENFORCED</small>
                <strong>실시간 보이스 피싱 안심 가드</strong>
                <span>서버 엔진이 위험 패턴을 감지하고 PII를 자동 보호해요</span>
              </span>
              <span className="shield-orb">
                <Icon name="ShieldCheck" size={24} />
              </span>
            </button>
          </div>
        ) : (
          <div className="today-feed">
            <div className="feed-intro">
              <span className="eyebrow-gold">DAILY JOURNAL</span>
              <h2>오늘은 어떤 순간이었나요?</h2>
              <p>짧은 문장과 사진으로 오늘의 온도를 나눠보세요</p>
            </div>

            <form className="today-composer" onSubmit={submitTodayPost}>
              <input
                aria-label="오늘톡 글 작성"
                placeholder="지금 떠오르는 생각이나 일상을 남겨보세요..."
                value={todayDraft}
                onChange={(e) => setTodayDraft(e.target.value)}
                maxLength={140}
              />
              <button type="submit" disabled={!todayDraft.trim()}>
                기록
              </button>
            </form>

            {todayPosts.map((post) => (
              <article className="journal-card mine-post" key={post.id}>
                <div className="journal-head">
                  <span className="me-mini-avatar">
                    <Icon name="UserRound" size={15} />
                  </span>
                  <span>
                    <strong>{post.authorName}</strong>
                    <small>{post.region} · DB 저장됨</small>
                  </span>
                  <span className="mine-badge">JOURNAL</span>
                </div>
                <p className="journal-text">{post.text}</p>
              </article>
            ))}

            {peopleList.slice(0, 6).map((p) => (
              <article className="journal-card" key={p.id}>
                <button
                  type="button"
                  className="journal-head interactive"
                  onClick={() => go(`profile/${p.id}`)}
                >
                  {avatar(p, p.online)}
                  <span>
                    <strong>{p.name}</strong>
                    <small>
                      {p.region} · {p.activeText}
                    </small>
                  </span>
                  <Icon name="ArrowUpRight" size={15} className="muted-chev" />
                </button>
                <button
                  type="button"
                  className="journal-photo-btn"
                  onClick={() => go(`profile/${p.id}`)}
                >
                  <img src={photo(p)} alt={`${p.name}의 오늘`} />
                </button>
                <p className="journal-text">{p.todayCaption || p.bio}</p>
                <div className="journal-actions">
                  <button
                    type="button"
                    className={likes.includes(p.id) ? 'liked-btn' : ''}
                    aria-label="좋아요"
                    onClick={() => toggleLike(p.id)}
                  >
                    <Icon
                      name="Heart"
                      size={16}
                      fill={likes.includes(p.id) ? 'currentColor' : 'none'}
                    />
                    <span>{likes.includes(p.id) ? '저장됨' : '공감'}</span>
                  </button>
                  <button type="button" className="journal-chat-btn" onClick={() => startChat(p)}>
                    <Icon name="MessageCircle" size={14} /> 대화하기
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </>
    );
  }

  function ProfileView() {
    const idx = Math.max(
      0,
      peopleList.findIndex((p) => p.id === currentPerson.id)
    );
    const galleryPhotos = peopleList.length
      ? [
          currentPerson,
          peopleList[(idx + 1) % peopleList.length],
          peopleList[(idx + 2) % peopleList.length]
        ]
      : [currentPerson, currentPerson, currentPerson];
    const liked = likes.includes(currentPerson.id);
    const voicePlaying = playingVoiceId === currentPerson.id;
    const compat = currentPerson.compat || { tempo: 92, taste: 94, vibe: 91 };

    return (
      <div className="lookbook-page">
        <div className="lookbook-hero">
          <div className="story-bars">
            {[0, 1, 2].map((i) => (
              <button
                type="button"
                key={i}
                className={gallery === i ? 'active' : ''}
                aria-label={`사진 ${i + 1}`}
                onClick={() => setGallery(i)}
              />
            ))}
          </div>

          <div className="lookbook-top-nav">
            {iconButton('ChevronLeft', '뒤로', back, 'glass-circle')}
            <div className="header-actions">
              {iconButton(
                'Ban',
                '회원 차단',
                () => setModal({ type: 'block', title: '이 회원을 차단할까요?', targetId: currentPerson.id }),
                'glass-circle',
                17
              )}
              {iconButton(
                'Flag',
                '회원 신고',
                () => setModal({ type: 'report', title: '회원 신고', targetId: currentPerson.id }),
                'glass-circle',
                17
              )}
            </div>
          </div>

          <img
            src={photo(galleryPhotos[gallery])}
            alt={`${currentPerson.name} 가상 프로필 사진 ${gallery + 1}`}
          />

          <button
            type="button"
            className="gallery-nav prev"
            aria-label="이전 사진"
            onClick={() => setGallery((n) => (n + 2) % 3)}
          >
            <Icon name="ChevronLeft" size={18} />
          </button>
          <button
            type="button"
            className="gallery-nav next"
            aria-label="다음 사진"
            onClick={() => setGallery((n) => (n + 1) % 3)}
          >
            <Icon name="ChevronRight" size={18} />
          </button>

          <div className="lookbook-fade">
            <div className="lookbook-badges">
              <span className="purpose-pill">{currentPerson.purpose}</span>
              <span className="ai-match-badge">
                <Icon name="Sparkles" size={11} /> AI 궁합 {currentPerson.matchScore}%
              </span>
              <span className="photo-count">{gallery + 1}/3</span>
            </div>
            <h1>
              {currentPerson.name} <em>{currentPerson.age}</em>
            </h1>
            <p className="lookbook-loc">
              <Icon name="MapPin" size={12} /> {currentPerson.region} · {currentPerson.distance}
            </p>
          </div>
        </div>

        <div className="lookbook-body">
          <div className="ai-compat-card">
            <div className="ai-compat-head">
              <span className="eyebrow-gold">✦ AI COMPATIBILITY BRIEF</span>
              <strong>{currentPerson.matchScore}%</strong>
            </div>
            <p className="ai-compat-reason">{currentPerson.matchReason}</p>
            <div className="compat-meters">
              {[
                ['대화 템포', compat.tempo],
                ['취향 일치', compat.taste],
                ['분위기 온도', compat.vibe]
              ].map(([label, val]) => (
                <div key={label} className="compat-row">
                  <span>{label}</span>
                  <div className="compat-track">
                    <i style={{ width: `${val}%` }} />
                  </div>
                  <b>{val}%</b>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            className={`lookbook-voice-bar ${voicePlaying ? 'playing' : ''}`}
            onClick={(e) => triggerVoicePreview(currentPerson, e)}
          >
            <span className="voice-play">
              <Icon name="Play" size={12} fill="currentColor" />
            </span>
            <div>
              <strong>보이스 자기소개 · {currentPerson.voiceMood}</strong>
              <small>AI 잡음 제거 및 무드 분석 적용</small>
            </div>
            <Icon name="AudioLines" size={18} className="gold-text" />
            <time>{currentPerson.voiceDuration || '0:15'}</time>
          </button>

          <div className="editorial-block">
            <span className="eyebrow-gold">ABOUT</span>
            <p className="bio">{currentPerson.bio}</p>
            <div className="tags">
              {(currentPerson.tags || []).map((t) => (
                <span key={t}>#{t}</span>
              ))}
              <button
                type="button"
                className="pass-trigger"
                onClick={() => setModal({ type: 'pass', title: '프로필 더 보기' })}
              >
                더보기 <b>100P</b>
              </button>
            </div>
          </div>

          <div className="editorial-block">
            <span className="eyebrow-gold">PREFERENCES</span>
            <h3>이런 인연을 기다려요</h3>
            <p>{currentPerson.purpose} · 서로의 취향과 속도를 존중하며 대화할 수 있는 사람</p>
            <h3>관심사</h3>
            <div className="chips static-chips">
              {(currentPerson.interests || ['산책', '음악', '여행']).map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="profile-actions">
          {iconButton(
            'Heart',
            '관심회원 추가',
            () => toggleLike(currentPerson.id),
            liked ? 'liked' : ''
          )}
          {iconButton('Star', '별 보내기', () =>
            showUnavailable('별 보내기', '별 선물은 실제 결제 서버 연동 후 사용할 수 있어요.')
          )}
          <button type="button" className="primary" onClick={() => startChat(currentPerson)}>
            <Icon name="MessageCircle" size={17} /> 대화 시작하기
          </button>
        </div>
      </div>
    );
  }

  function BlindView() {
    return (
      <div className="blind-page">
        <div className="radar-rings" aria-hidden="true">
          <span />
          <span />
        </div>
        <span className="hot-pill">
          <Icon name="Sparkles" size={13} /> SERVER-ENFORCED BLUR-TO-CLEAR
        </span>
        <h1>
          오늘 밤, 날 설레게 할
          <br />
          <em>단 한 사람</em>
        </h1>
        <p>
          서버에서 상대 신원을 안전하게 보호하며 AI 호스트가 대화를 이끌어요.
          <br />
          대화를 4회 나누면 서버가 프로필 잠금을 해제합니다.
        </p>

        <div className="blind-preview">
          <div className="blind-preview-head">
            <strong>새벽 2시 · 익명의 상대</strong>
            <span className="connected">
              <i /> AI 호스트 동행
            </span>
          </div>
          <div className="blind-host-mini">
            <Icon name="Sparkles" size={12} /> Q. 금요일 밤 10시, 조용한 LP바 vs 야경 루프탑?
          </div>
          <div className="blind-bubbles">
            <span className="example-bubble">저는 조용한 LP바 쪽이요 🌙</span>
            <span className="typing" aria-label="입력 중">
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="preview-input">서버 강제 프라이버시 · 선명도 0% → 100% 공개</div>
        </div>

        <div className="match-panel">
          <div className="nickname-row">
            <div>
              <small>ANONYMOUS ALIAS</small>
              <strong>{settings.blindNickname || '가을같은편지'}</strong>
            </div>
            <button
              type="button"
              onClick={() => setModal({ type: 'nickname', title: '랜덤채팅 닉네임 설정' })}
            >
              닉네임 변경
            </button>
          </div>
          <div className="match-buttons">
            <button
              type="button"
              className="primary"
              disabled={matching}
              onClick={async () => {
                setMatching(true);
                try {
                  const res = await ttEngine.openBlindRoom();
                  const roomList = await ttEngine.listRooms();
                  setRooms(roomList.rooms || []);
                  go(`chat/${res.roomId}`);
                } catch (err) {
                  showToast(err.message);
                } finally {
                  setMatching(false);
                }
              }}
            >
              <Icon
                name={matching ? 'LoaderCircle' : 'Shuffle'}
                size={16}
                className={matching ? 'spin' : ''}
              />
              {matching ? 'AI 매칭 중...' : '매칭하기'}
            </button>
            <button type="button" className="dark-outline" onClick={() => go('random-list')}>
              랜덤채팅 리스트
            </button>
          </div>
        </div>
        <small className="demo-caption">
          tt.so 백엔드 엔진 연동 · 4회 대화 전까지 상대 식별자가 API에서 마스킹됩니다
        </small>
      </div>
    );
  }

  function MineView() {
    const list =
      mineTab === 1
        ? peopleList.filter((p) => likes.includes(p.id))
        : mineTab === 0
        ? peopleList.slice(2, 6)
        : peopleList.slice(0, 4);
    const activePartnerIds = new Set(rooms.map((r) => r.partner?.id).filter(Boolean));
    const beforeChat = list.filter((p) => !activePartnerIds.has(p.id)).length;
    const activeChat = list.filter((p) => activePartnerIds.has(p.id)).length;

    return (
      <>
        <header className="simple-header">
          <h1>내 목록</h1>
        </header>
        <div className="editorial-tabs three">
          {[
            ['LIKED ME', '날 좋아하는'],
            ['SAVED', `관심회원 ${likes.length}`],
            ['VISITED', '내 프로필 조회']
          ].map(([en, ko], i) => (
            <button
              type="button"
              key={ko}
              className={mineTab === i ? 'active' : ''}
              onClick={() => setMineTab(i)}
            >
              <small>{en}</small>
              <span>{ko}</span>
            </button>
          ))}
        </div>
        <div className="mine-content">
          <div className="summary-pills">
            <span>
              아직 대화 전 <b>{beforeChat}</b>
            </span>
            <span>
              대화 중 <b>{activeChat}</b>
            </span>
          </div>
          <div className="card-grid">{list.map((p) => galleryCard(p, { firstMessage: true }))}</div>
          {!list.length && (
            <Empty icon="Heart" text="마음에 드는 친구에게 하트를 눌러보세요." />
          )}
        </div>
      </>
    );
  }

  function InboxView({ random = false }) {
    const list = rooms
      .filter((r) => (random ? r.type === 'blind' : r.type !== 'blind'))
      .filter((r) => !unreadOnly || r.unread)
      .filter((r) => {
        if (!inboxQuery.trim()) return true;
        const text = `${r.partner?.name || t.anonymousPartner} ${r.partner?.region || ''} ${
          r.lastMessage?.text || ''
        }`;
        return text.toLowerCase().includes(inboxQuery.toLowerCase());
      });

    const quickMembers = [...peopleList]
      .sort((a, b) => Number(Boolean(b.isGlobal)) - Number(Boolean(a.isGlobal)) || Number(Boolean(b.online)) - Number(Boolean(a.online)))
      .slice(0, 7);

    return (
      <>
        {random ? (
          pageHeader(t.randomListTitle)
        ) : (
          <header className="inbox-header chat-main-header">
            <div className="inbox-brand-title">
              <Wordmark small />
              <span className="inbox-sub-tag">{t.chatMainTitle}</span>
            </div>
            <div className="header-actions">
              <button
                type="button"
                className={`persona-mini-pill ${me.gender === 'female' ? 'female' : 'male'}`}
                disabled={switchingPersona}
                aria-label={t.perspectiveLabel}
                onClick={() => switchPerspective(me.gender === 'female' ? 'male' : 'female')}
              >
                <span>{me.gender === 'female' ? `♀ ${t.femaleShort}` : `♂ ${t.maleShort}`}</span>
              </button>
              <button
                type="button"
                className={`unread-filter ${unreadOnly ? 'active' : ''}`}
                onClick={() => setUnreadOnly(!unreadOnly)}
              >
                <Icon name={unreadOnly ? 'SquareCheck' : 'Square'} size={13} /> {t.unreadOnly}
              </button>
              {renderLanguageSwitcher('inline')}
            </div>
          </header>
        )}

        {!random && me.gender === 'female' && (
          <div className="female-safety-strip">
            <Icon name="ShieldCheck" size={14} />
            <span>{t.femaleSafetyBanner}</span>
          </div>
        )}

        {!random && (
          <>
            <div className="inbox-search-wrap">
              <div className="search-box compact">
                <Icon name="Search" size={16} />
                <input
                  aria-label={t.searchChatPlaceholder}
                  placeholder={t.searchChatPlaceholder}
                  value={inboxQuery}
                  onChange={(e) => setInboxQuery(e.target.value)}
                />
                {inboxQuery && iconButton('X', t.closeLabel, () => setInboxQuery(''), '', 15)}
              </div>
              <div className="inbox-status-bar">
                <span className="inbox-ai-pill">
                  <Icon name="Languages" size={12} />
                  {t.aiTranslateActivePill(langMeta.short)}
                </span>
                <button type="button" className="inbox-blind-chip" onClick={() => go('blind')}>
                  <Icon name="Shuffle" size={12} /> {t.quickBlindBtn}
                </button>
              </div>
            </div>

            {quickMembers.length > 0 && (
              <section className="quick-global-section" aria-label={t.quickGlobalTitle}>
                <div className="quick-global-head">
                  <span>{t.quickGlobalTitle}</span>
                  <button type="button" onClick={() => go('home')}>
                    {t.allLink} <Icon name="ArrowUpRight" size={12} />
                  </button>
                </div>
                <div className="quick-global-strip">
                  {quickMembers.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      className="quick-member-chip"
                      onClick={() => startChat(p)}
                    >
                      <span className="quick-avatar-wrap">
                        <img src={photo(p)} alt={p.name} />
                        {p.online && <i className="online-dot" />}
                        {p.isGlobal && <b className="quick-lang-tag">{(p.nativeLang || 'en').toUpperCase()}</b>}
                      </span>
                      <span className="quick-member-name">{p.name}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        <div className="conversation-list">
          {list.map((r) => {
            const p = r.partner;
            const trKey = r.lastMessage?.text ? `${r.id}:${langMeta.code}:${r.lastMessage.text}` : '';
            const translatedPreview = trKey ? inboxTranslations[trKey] : '';
            return (
              <button
                type="button"
                className={`conversation ${r.pinned ? 'pinned' : ''}`}
                key={r.id}
                onClick={() => go(`chat/${r.id}`)}
              >
                {p?.image ? (
                  avatar(p, p.online)
                ) : (
                  <span className="anonymous-avatar">
                    <Icon name="Shuffle" size={18} />
                  </span>
                )}
                <div className="conv-body">
                  <strong>
                    {p?.name || t.anonymousPartner}
                    {r.id === 'r-mutual-demo' && (
                      <span className="mutual-tag">{t.mutualVerifyTag}</span>
                    )}
                    {r.pinned && <Icon name="Pin" size={12} className="gold-text" />}
                  </strong>
                  <div className="conversation-meta">
                    <span>{p?.age ? `${p.age}${t.ageSuffix}` : t.blindLabel}</span>
                    <span>{p?.region || t.blindLabel}</span>
                    <small>{p?.activeText || t.connectedLabel}</small>
                  </div>
                  <p>{r.lastMessage?.text || t.firstGreetingFallback}</p>
                  {translatedPreview && (
                    <span className="conv-translated-preview">
                      <em>AI {langMeta.short}</em> {translatedPreview}
                    </span>
                  )}
                </div>
                <aside>
                  <time>{r.lastMessage?.time || t.nowLabel}</time>
                  {r.unread && <b>{r.unreadCount || 1}</b>}
                </aside>
              </button>
            );
          })}
          {!list.length && (
            <Empty
              icon="MessageCircle"
              text={unreadOnly ? t.emptyUnread : t.emptyInbox}
            />
          )}
        </div>
      </>
    );
  }

  function ChatView() {
    const isBlind = activeRoom?.type === 'blind';
    const partner = activeRoom?.partner;
    const blind = activeRoom?.blind;
    const partnerFull = peopleList.find((p) => p.id === partner?.id) || partner;

    const answerBlindHost = async (choice) => {
      const res = await sendChatText(`[AI 질문 답변] ${choice}`, true);
      if (res?.blind) {
        showToast(
          res.blind.unlocked
            ? '✦ 서버 잠금 해제! 상대 프로필 사진이 100% 선명하게 열렸어요!'
            : `답변 전송 완료 · 사진 선명도 ${res.blind.clarity}%`
        );
      }
    };

    return (
      <>
        {pageHeader(
          partner?.name || '대화방',
          <>
            <button
              type="button"
              className={`ai-translate-pill ${settings.translate ? 'active' : ''}`}
              aria-label="AI 감성 번역 토글"
              onClick={() => {
                const next = !settings.translate;
                updateSetting('translate', next);
                showToast(next ? '✦ AI 감성 뉘앙스 번역을 켰어요.' : 'AI 번역을 껐어요.');
              }}
            >
              <Icon name="Languages" size={13} />
              <span>번역</span>
            </button>
            <button type="button" className="pin-balance" onClick={() => go('store')}>
              Ⓟ 200
            </button>
            {iconButton('Menu', '대화방 설정', () => setDrawer(true))}
          </>
        )}

        <div className={`chat-content font-${settings.font} ${wingmanOpen ? 'with-wingman' : ''}`}>
          {activeRoom?.translationContext && (activeRoom.translationContext.isCrossBorder || settings.translate) && (
            <div className="global-translate-banner">
              <div className="gt-left">
                <Icon name="Languages" size={14} />
                <span>
                  <strong>{t.aiAutoTranslateBanner}</strong> · {activeRoom.translationContext.viewerLabel} ↔{' '}
                  {activeRoom.translationContext.partnerLabel}
                </span>
              </div>
              <select
                aria-label={t.langMenuTitle}
                value={settings.language}
                onChange={(e) => selectLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.label}>
                    {lang.native}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isBlind && blind && (
            <div className="blur-reveal-card">
              <div className="blur-thumb-wrap">
                <img
                  src={blind.previewImage}
                  alt="익명의 상대 실루엣"
                  style={{ filter: `blur(${blind.blurPx}px)` }}
                />
                <span className="clarity-tag">{blind.clarity}%</span>
              </div>
              <div className="blur-reveal-body">
                <span className="eyebrow-gold">
                  <Icon name="Eye" size={11} /> SERVER BLUR-TO-CLEAR
                </span>
                <strong>
                  {blind.unlocked && blind.revealedPartner
                    ? `${blind.revealedPartner.name}님의 프로필이 열렸어요!`
                    : `대화할수록 사진이 선명해져요 (${blind.progress}/${blind.threshold})`}
                </strong>
                <div className="compat-track">
                  <i style={{ width: `${blind.clarity}%` }} />
                </div>
                {blind.unlocked && blind.revealedPartner ? (
                  <button
                    type="button"
                    className="reveal-profile-btn"
                    onClick={() => go(`profile/${blind.revealedPartner.id}`)}
                  >
                    프로필 자세히 보기 →
                  </button>
                ) : (
                  <small>서버 강제 프라이버시 · 4회 대화 전까지 실명이 비공개됩니다</small>
                )}
              </div>
            </div>
          )}

          {trustAlert && (
            <div className="trust-shield-alert" role="alert">
              <div className="trust-alert-head">
                <span>
                  <Icon name="ShieldAlert" size={15} /> AI 안심 가드 · 서버 위험 패턴 감지
                </span>
                <button
                  type="button"
                  aria-label="안심 가드 알림 닫기"
                  onClick={() => setTrustAlert(null)}
                >
                  <Icon name="X" size={14} />
                </button>
              </div>
              <p>
                서버 엔진이 <strong>&lsquo;{trustAlert.keyword}&rsquo;</strong> 관련 위험 패턴(
                {trustAlert.category})을 감지했어요. 금전·인증번호·외부 링크 요청에 응하지 마세요.
              </p>
              <div className="trust-alert-actions">
                <button
                  type="button"
                  onClick={() =>
                    setModal({
                      type: 'report',
                      title: '회원 신고',
                      targetId: partner?.id || 'p-1'
                    })
                  }
                >
                  신고·차단하기
                </button>
                <button type="button" onClick={() => setTrustAlert(null)}>
                  확인했어요
                </button>
              </div>
            </div>
          )}

          <details
            className="chat-guide"
            open={guide}
            onToggle={(e) => setGuide(e.currentTarget.open)}
          >
            <summary>
              <span>✦ AI Trust Shield · 서버 실시간 보안 가이드</span>
              <Icon name="ChevronDown" size={15} />
            </summary>
            <p>
              금전 요구, 계좌·인증번호, 외부 메신저 이동 유도 문구가 전송되면 tt.so 서버가 실시간
              경고를 반환하고 감사 로그에 기록합니다.
            </p>
            <button
              type="button"
              className="trust-sim-btn"
              onClick={() => {
                setTrustAlert({
                  category: 'financial_request',
                  severity: 'high',
                  keyword: '계좌/송금 유도'
                });
                showToast('AI 안심 가드 경고를 시뮬레이션했어요.');
              }}
            >
              <Icon name="ShieldAlert" size={12} /> AI 안심 가드 경고 체험하기
            </button>
          </details>

          {!isBlind && partnerFull && (
            <>
              <p className="introduction">
                ✦ AI 궁합 {partnerFull.matchScore || 94}% · {partnerFull.name}님의 프로필 카드
              </p>
              <button
                type="button"
                className="intro-card"
                onClick={() => go(`profile/${partnerFull.id}`)}
              >
                <div className="intro-photos">
                  {[
                    partnerFull,
                    peopleList[1] || partnerFull,
                    peopleList[2] || partnerFull
                  ].map((x, i) => (
                    <img key={i} src={photo(x)} alt="프로필 미리보기" />
                  ))}
                </div>
                <div className="intro-copy">
                  <strong>
                    {partnerFull.age}세 · {partnerFull.region}
                  </strong>
                  <p>{partnerFull.matchReason || partnerFull.bio}</p>
                </div>
                <span className="intro-cta">프로필 자세히 보기 →</span>
              </button>
            </>
          )}

          <div className="chat-date">
            <span>
              {new Date().toLocaleDateString('ko-KR', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                weekday: 'long',
                timeZone: 'Asia/Seoul'
              })}
            </span>
          </div>

          {activeMessages.map((m) => (
            <div key={m.id} className={`message ${m.mine ? 'mine' : ''}`}>
              {!m.mine &&
                (isBlind || !partner?.image ? (
                  <span className="anonymous-avatar">
                    <Icon name="UserRound" size={16} />
                  </span>
                ) : (
                  avatar(partner)
                ))}
              <div className="msg-col">
                {!m.mine && <small>{partner?.name || '익명의 상대'}</small>}
                <div className="message-line">
                  <div className="bubble">{m.text}</div>
                  <time>{m.time}</time>
                </div>
                {(m.translation?.translated ||
                  (settings.translate && translations[`${m.id}:${langMeta.code}`])) && (
                  <div className="ai-translation-box">
                    <span className="lang-pair-tag">
                      {m.translation?.pair || `AI → ${langMeta.short}`}
                    </span>
                    <span>
                      {m.translation?.translated || translations[`${m.id}:${langMeta.code}`]}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isBlind && blind && (
            <div className="ai-host-card">
              <div className="ai-host-head">
                <span className="eyebrow-gold">
                  <Icon name="Sparkles" size={11} /> AI SALON HOST
                </span>
              </div>
              {blind.hostQuestion ? (
                <>
                  <strong>{blind.hostQuestion.question}</strong>
                  <div className="ai-host-choices">
                    {blind.hostQuestion.options.map((opt) => (
                      <button type="button" key={opt} onClick={() => answerBlindHost(opt)}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="ai-host-done">
                  ✦ 아이스브레이킹이 마무리되어 AI 호스트가 조용히 퇴장했어요. 이제 두 분만의
                  이야기를 이어가 보세요.
                </p>
              )}
            </div>
          )}

          <p className="local-chat-note">
            {t.engineFooter(engineInfo?.dbEngine || 'sqlite')}
          </p>
        </div>

        {wingmanOpen && (
          <div className="wingman-bar">
            <div className="wingman-top">
              <span className="wingman-title">
                <Icon name="Sparkles" size={12} /> {t.wingmanTitle}
              </span>
              <div className="wingman-tones">
                {[
                  ['soft', t.wingmanSoft],
                  ['witty', t.wingmanWitty],
                  ['date', t.wingmanDate]
                ].map(([key, label]) => (
                  <button
                    type="button"
                    key={key}
                    className={wingmanTone === key ? 'active' : ''}
                    onClick={() => setWingmanTone(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="wingman-close"
                aria-label={t.closeLabel}
                onClick={() => setWingmanOpen(false)}
              >
                <Icon name="X" size={13} />
              </button>
            </div>
            <div className="wingman-suggestion">
              <p>{wingmanLoading ? t.wingmanLoading : wingmanText}</p>
              <div className="wingman-btns">
                <button
                  type="button"
                  disabled={!wingmanText}
                  onClick={() => {
                    setDraft(wingmanText);
                    showToast('입력창에 채워 넣었어요.');
                  }}
                >
                  {t.wingmanUse}
                </button>
                <button
                  type="button"
                  className="send-now"
                  disabled={!wingmanText}
                  onClick={async () => {
                    await sendChatText(wingmanText);
                    showToast('AI 추천 답장을 보냈어요 ✦');
                  }}
                >
                  {t.wingmanSend}
                </button>
              </div>
            </div>
          </div>
        )}

        <form className="composer" onSubmit={handleSendSubmit}>
          {iconButton('Plus', '첨부하기', () =>
            showUnavailable('사진 메시지', '사진 전송은 스토리지 Signed URL 연동 후 사용할 수 있어요.')
          )}
          <button
            type="button"
            className={`wingman-toggle-btn ${wingmanOpen ? 'active' : ''}`}
            aria-label={t.wingmanTitle}
            onClick={() => setWingmanOpen((v) => !v)}
          >
            <Icon name="Sparkles" size={16} />
          </button>
          <input
            aria-label={t.chatPlaceholder}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t.chatPlaceholder}
            maxLength={2000}
          />
          <button
            type="submit"
            className="send"
            aria-label="메시지 보내기"
            disabled={!draft.trim()}
          >
            <Icon name="ArrowUp" size={18} />
          </button>
        </form>

        {drawer && (
          <div className="drawer-scrim" onClick={() => setDrawer(false)}>
            <aside className="chat-drawer" onClick={(e) => e.stopPropagation()}>
              <div className="drawer-heading">
                <strong>대화방 설정</strong>
                {iconButton('X', '설정 닫기', () => setDrawer(false))}
              </div>
              <Toggle
                label="대화목록 상단으로 위치지정"
                value={Boolean(activeRoom?.pinned)}
                onChange={async (v) => {
                  if (!activeRoom?.id) return;
                  await ttEngine.pinRoom(activeRoom.id, v);
                  setActiveRoom((prev) => (prev ? { ...prev, pinned: v } : prev));
                  const rl = await ttEngine.listRooms();
                  setRooms(rl.rooms || []);
                }}
              />
              <button
                type="button"
                className="setting-row"
                onClick={() =>
                  showUnavailable('대화목록 색상 선택', '색상 변경은 서칭 패스 기능입니다.')
                }
              >
                <span>둘만의 대화목록 색상 선택</span>
                <Icon name="LockKeyhole" size={15} className="gold-text" />
              </button>
              <button
                type="button"
                className="setting-row"
                onClick={() =>
                  showUnavailable('대화방 색상 선택', '색상 변경은 서칭 패스 기능입니다.')
                }
              >
                <span>둘만의 대화방 색상 선택</span>
                <Icon name="LockKeyhole" size={15} className="gold-text" />
              </button>
              <Toggle
                label="AI 감성 자동번역"
                value={settings.translate}
                onChange={(v) => {
                  updateSetting('translate', v);
                  showToast(v ? '✦ AI 감성 번역을 켰어요.' : 'AI 번역을 껐어요.');
                }}
              />
              <p className="drawer-label">번역버튼 표시</p>
              <div className="segmented">
                {['끄기', '자동', '항상'].map((t) => (
                  <button
                    type="button"
                    key={t}
                    className={settings.translation === t ? 'chosen' : ''}
                    onClick={() => updateSetting('translation', t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <p className="drawer-label">글자크기</p>
              <div className="font-options">
                {['작게', '보통', '크게'].map((t, i) => (
                  <button
                    type="button"
                    key={t}
                    className={settings.font === t ? 'chosen' : ''}
                    onClick={() => updateSetting('font', t)}
                  >
                    <span style={{ fontSize: 14 + i * 4 }}>Aa</span>
                    <small>{t}</small>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="setting-row"
                onClick={() => showUnavailable('사진 메시지 설정')}
              >
                <span>사진 메시지 설정</span>
                <Icon name="ChevronRight" size={16} />
              </button>
              <button
                type="button"
                className="setting-row danger"
                onClick={() =>
                  setModal({
                    type: 'delete-chat',
                    title: '대화 내용을 모두 삭제할까요?',
                    roomId: activeRoom?.id
                  })
                }
              >
                <span>대화 내용 모두 삭제</span>
              </button>
            </aside>
          </div>
        )}
      </>
    );
  }

  function MeView() {
    const conciergeItems = [
      ['ShieldCheck', t.accountCenterTitle, 'account', me.emailVerified ? t.emailVerifiedBadge : t.emailUnverifiedBadge],
      ...(me.role === 'admin' ? [['Menu', '운영자 모더레이션 · KPI', 'admin', 'ADMIN']] : []),
      ['Globe', t.globalSignupTab, 'signup', '16+ Countries'],
      ['CircleParking', '스토어 · LOUNGE+ 패스', 'store', `${(me.pinBalance ?? 200).toLocaleString()}P`],
      ['Gift', '친구초대 리퍼럴', 'invite', '+500P'],
      ['CircleHelp', '고객센터', 'support', ''],
      ['Settings', t.settingsTitle, 'settings', '']
    ];

    return (
      <>
        <header className="page-header">
          <span className="header-spacer" />
          <h1>내 정보</h1>
          <div className="header-actions">
            {iconButton('Bell', '알림메시지함', () => go('notifications'))}
          </div>
        </header>

        <div className="me-lounge">
          <div className="member-pass">
            <div className="member-pass-bg" />
            <div className="member-pass-top">
              <span className="tier-pill">
                ✦ {(me.membershipTier || 'free').toUpperCase()} · {me.countryCode || 'KR'}
              </span>
              {iconButton('Pencil', '프로필 편집', () => go('edit-profile'), 'glass-circle sm', 14)}
            </div>
            <div className="member-pass-id">
              <div className="pass-avatar">
                {me.avatarUrl ? (
                  <img src={me.avatarUrl} alt={me.name} />
                ) : (
                  <Icon name="UserRound" size={28} />
                )}
              </div>
              <div>
                <h2 className="me-name-row">
                  {me.name}
                  {me.emailVerified && <Icon name="BadgeCheck" size={16} className="verified-icon" />}
                </h2>
                <p>
                  {me.gender === 'female' ? '♀' : '♂'} {me.age}세 · {me.region}
                </p>
                <small>
                  @{me.handle} · {me.email || me.mood || '차분한 심야 톤'}
                </small>
              </div>
            </div>
            <div className="member-pass-stats">
              <div>
                <small>TIER</small>
                <strong>{(me.membershipTier || 'free').toUpperCase()}</strong>
              </div>
              <button type="button" onClick={() => go('store')}>
                <small>PIN</small>
                <strong>{(me.pinBalance ?? 200).toLocaleString()}</strong>
              </button>
              <button type="button" onClick={() => go('invite')}>
                <small>REFERRAL</small>
                <strong>{me.referralCode || 'TT-SO'}</strong>
              </button>
            </div>
          </div>

          <div className="me-quick-grid">
            <button type="button" onClick={() => go('my-profile')}>
              <Icon name="UserRound" size={19} />
              <span>프로필</span>
            </button>
            <button type="button" onClick={() => go('store')}>
              <Icon name="CircleParking" size={19} />
              <span>핀 구매</span>
            </button>
            <button type="button" onClick={() => go('stars')}>
              <Icon name="Star" size={19} />
              <span>별 구매</span>
            </button>
          </div>

          <div className="concierge-card">
            <span className="concierge-title">MEMBER CONCIERGE</span>
            {conciergeItems.map(([icon, label, target, meta]) => (
              <button
                type="button"
                key={target}
                className="concierge-row"
                onClick={() => go(target)}
              >
                <span className="concierge-icon">
                  <Icon name={icon} size={17} />
                </span>
                <strong>{label}</strong>
                {meta && <small>{meta}</small>}
                <Icon name="ChevronRight" size={15} className="muted-chev" />
              </button>
            ))}
          </div>

          <div className="prototype-note">
            <Wordmark className="mini-mark" /> (tt.so) · Engine Connected
            <br />
            DB: {engineInfo?.dbEngine || 'sqlite'} · AI: {engineInfo?.aiMode || 'local-contextual'}
            <div className="legal-quick-links">
              <button type="button" className="text-button" onClick={() => go('legal/terms')}>
                이용약관
              </button>
              <button type="button" className="text-button" onClick={() => go('legal/privacy')}>
                개인정보처리방침
              </button>
              <button type="button" className="text-button" onClick={() => go('legal/youth')}>
                청소년보호
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  function SettingsView() {
    return (
      <>
        {pageHeader('설정')}
        <div className="settings-list">
          <Toggle
            icon="Bell"
            label="알림설정"
            value={settings.notifications}
            onChange={(v) => updateSetting('notifications', v)}
          />
          <Toggle
            icon="Phone"
            label="보이스톡 설정"
            value={settings.voice}
            onChange={(v) => updateSetting('voice', v)}
          />
          <button type="button" className="setting-row" onClick={() => go('blocked')}>
            <Icon name="Ban" size={18} />
            <span>차단회원 관리 ({blockedIds.length})</span>
            <Icon name="ChevronRight" size={16} />
          </button>
          <button
            type="button"
            className="setting-row"
            onClick={() =>
              showUnavailable(
                '지인 차단 관리',
                '연락처 연동은 기기 권한과 서버 연락처 해시 매칭 연동 후 사용할 수 있어요.'
              )
            }
          >
            <Icon name="UserRoundX" size={18} />
            <span>지인 차단 관리</span>
            <Icon name="ChevronRight" size={16} />
          </button>
          <Toggle
            icon="ContactRound"
            label="프로필 공개 설정"
            value={settings.public}
            onChange={(v) => updateSetting('public', v)}
          />
          <div className="settings-divider" />
          <label className="setting-row">
            <Icon name="Languages" size={18} />
            <span>언어 설정</span>
            <select
              value={settings.language}
              onChange={(e) => selectLanguage(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.label}>
                  {lang.native}
                </option>
              ))}
            </select>
          </label>
          {[
            ['ShieldCheck', t.accountCenterTitle, 'account'],
            ['Mail', `${t.emailLabel} · ${me.emailVerified ? t.emailVerifiedBadge : t.emailUnverifiedBadge}`, 'account'],
            ['KeyRound', t.changePasswordTitle, 'account']
          ].map(([icon, label, target]) => (
            <button
              type="button"
              key={label}
              className="setting-row"
              onClick={() => go(target)}
            >
              <Icon name={icon} size={18} />
              <span>{label}</span>
              <Icon name="ChevronRight" size={16} />
            </button>
          ))}
          <div className="settings-divider" />
          <button
            type="button"
            className="setting-row danger"
            onClick={async () => {
              await ttEngine.logout().catch(() => {});
              showToast('세션을 안전하게 폐기하고 로그아웃했어요.');
              go('login');
            }}
          >
            <Icon name="LogOut" size={18} />
            <span>로그아웃</span>
            <Icon name="ChevronRight" size={16} />
          </button>
          <button
            type="button"
            className="setting-row"
            onClick={() => go('account')}
          >
            <Icon name="Moon" size={18} />
            <span>{t.dormantBtn}</span>
            <Icon name="ChevronRight" size={16} />
          </button>
          <button
            type="button"
            className="setting-row"
            onClick={() => go('account')}
          >
            <Icon name="CircleMinus" size={18} />
            <span>{t.deleteAccountBtn}</span>
            <Icon name="ChevronRight" size={16} />
          </button>
        </div>
      </>
    );
  }

  function StoreView() {
    const isStars = view === 'stars';
    const plans = [
      { code: 'lounge_plus_monthly', title: 'LOUNGE+ 월간 패스', sub: 'AI 윙맨 무제한 · 1,000 PIN 즉시 지급', price: '14,900', badge: 'POPULAR', tier: true },
      { code: 'vip_monthly', title: 'VIP 에디토리얼 패스', sub: '우선 매칭 · 3,000 PIN + VIP 배지', price: '29,900', badge: 'VIP', tier: true },
      { code: 'pin_1650', title: '1,650 PIN', sub: '프로필 더보기·상세검색 즉시 사용', price: '5,500', badge: '' },
      { code: 'pin_3300', title: '3,300 PIN', sub: '+40% 보너스 포함', price: '11,000', badge: 'HOT' },
      { code: 'pin_6600', title: '6,600 PIN', sub: '+60% 보너스 포함', price: '22,000', badge: 'BEST' }
    ];

    const runCheckout = async (plan) => {
      try {
        const res = await ttEngine.checkoutPlan(plan.code);
        if (res.checkoutUrl) {
          window.open(res.checkoutUrl, '_blank', 'noopener');
          return;
        }
        if (res.user) setMe(res.user);
        ttEngine.logTelemetry('upgrade_started', { planCode: plan.code, mode: res.mode });
        showToast(`✦ ${plan.title} 결제(샌드박스)가 완료되어 DB에 즉시 반영되었어요!`);
      } catch (err) {
        showToast(err.message);
      }
    };

    return (
      <>
        {pageHeader(
          isStars ? '별 구매' : '글로벌 멤버십 · 스토어',
          <small className="balance-pill">Ⓟ {(me.pinBalance ?? 200).toLocaleString()}</small>
        )}
        <div className="store-content">
          <button
            type="button"
            className="pass-banner"
            onClick={() => runCheckout(plans[0])}
          >
            <Icon name="BadgeCheck" size={20} className="gold-text" />
            <span>
              <strong>현재 등급: {(me.membershipTier || 'free').toUpperCase()} · LOUNGE+ 업그레이드</strong>
              <small>Stripe / Toss 결제 연동 준비 완료 · 샌드박스 즉시 테스트 가능</small>
            </span>
            <Icon name="ChevronRight" size={16} />
          </button>

          {plans.map((plan) => (
            <button
              type="button"
              key={plan.code}
              className={`price-row ${plan.tier || plan.badge === 'BEST' ? 'featured' : ''}`}
              onClick={() => runCheckout(plan)}
            >
              <span className={`coin ${plan.tier ? 'star-coin' : ''}`}>{plan.tier ? '✦' : 'P'}</span>
              <span className="price-info">
                <strong>
                  {plan.title}
                  {plan.badge && <b className={plan.badge === 'BEST' ? 'best-label' : 'hot-label'}>{plan.badge}</b>}
                </strong>
                <small>{plan.sub}</small>
              </span>
              <span className="price">₩{plan.price}</span>
            </button>
          ))}
          <p className="demo-caption">
            Stripe/Toss 키 미등록 상태에서는 런칭 샌드박스 결제로 DB 잔액·등급이 즉시 테스트 반영됩니다.
          </p>
        </div>
      </>
    );
  }

  function SearchView() {
    const results = peopleList.filter(
      (p) =>
        (p.name + p.region + (p.tags || []).join('') + (p.interests || []).join(''))
          .toLowerCase()
          .includes(search.toLowerCase()) &&
        (age === '전체' || Math.floor(p.age / 10) === Number(age))
    );

    return (
      <>
        {pageHeader('회원 검색')}
        <div className="search-content">
          <div className="search-box">
            <Icon name="Search" size={17} />
            <input
              autoFocus
              aria-label="회원 검색어"
              placeholder="닉네임, 지역, 관심사 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && iconButton('X', '검색어 지우기', () => setSearch(''), '', 16)}
          </div>
          <div className="filter-row">
            <strong>연령</strong>
            <div className="chips">
              {['전체', '2', '3', '4'].map((a) => (
                <button
                  type="button"
                  key={a}
                  onClick={() => setAge(a)}
                  className={age === a ? 'selected' : ''}
                >
                  {a === '전체' ? a : `${a}0대`}
                </button>
              ))}
            </div>
          </div>
          <p className="muted">검색 결과 {results.length}명</p>
          <div className="card-grid">{results.map((p) => galleryCard(p))}</div>
          {!results.length && <Empty icon="Search" text="검색 조건에 맞는 회원이 없어요." />}
        </div>
      </>
    );
  }

  function WelcomeView() {
    return (
      <div className="welcome" style={{ backgroundImage: 'url(/media/welcome.jpg)' }}>
        <div className="welcome-top">
          <span className="welcome-eyebrow">TT.SO · AI CONCIERGE SOCIAL LOUNGE</span>
          <Wordmark className="welcome-wordmark" />
          <p className="welcome-tagline">
            선명한 여백 위,
            <br />
            가까워지는 대화.
          </p>
        </div>
        <div className="welcome-actions">
          <button type="button" className="welcome-primary" onClick={() => go('signup')}>
            ✦ AI 컨시어지와 30초 시작하기
          </button>
          <button type="button" className="welcome-ghost" onClick={() => go('login')}>
            기존 계정으로 로그인
          </button>
          <button
            type="button"
            className="welcome-try"
            onClick={async () => {
              const s = await ttEngine.demoLogin();
              await hydrateSession(s);
              go('home');
            }}
          >
            체험 계정(talktalk_so)으로 둘러보기 →
          </button>
        </div>
        <footer>
          <span>가상 AI 에디토리얼 배경</span>
          <button type="button" onClick={() => go('support')}>
            도움이 필요하신가요?
          </button>
        </footer>
      </div>
    );
  }

  function SupportView() {
    const rows = ['공지사항', '자주 묻는 질문', '알림메시지함', '문의하기', '오류 신고', '앱 버전'];
    return (
      <>
        {pageHeader('고객센터')}
        <div className="settings-list">
          {rows.map((label, i) => (
            <button
              type="button"
              key={label}
              className="setting-row"
              onClick={() =>
                i < 3
                  ? go(['notices', 'faq', 'notifications'][i])
                  : showUnavailable(
                      label,
                      i === 5
                        ? `talktalk.so (tt.so) Engine v5.0 · DB: ${engineInfo?.dbEngine || 'sqlite'}`
                        : '고객센터 티켓 서버 연동 후 접수할 수 있습니다.'
                    )
              }
            >
              <span>{label}</span>
              {i === 5 ? <small>5.0.0</small> : <Icon name="ChevronRight" size={16} />}
            </button>
          ))}
          <div className="support-footer">
            talktalk.so (tt.so) AI + Chat Engine
            <br />
            보안 중심 풀스택 에디토리얼 소셜 라운지
          </div>
        </div>
      </>
    );
  }

  function ExtrasView() {
    const titles = {
      coupons: '내 쿠폰',
      albums: '구매한 앨범',
      storage: '콘텐츠보관함',
      blocked: '차단회원 관리',
      missions: '무료Pin충전',
      invite: '친구초대',
      notices: '공지사항',
      faq: '자주 묻는 질문',
      notifications: '알림메시지함',
      'my-profile': '내 프로필',
      'random-list': '랜덤채팅 리스트'
    };

    const title = titles[view] || '알림메시지함';

    return (
      <>
        {pageHeader(title)}
        {view === 'blocked' ? (
          <div className="subpage-pad">
            {blockedUsers.map((p) => (
              <div className="blocked-row" key={p.id}>
                {avatar(p)}
                <strong>{p.name}</strong>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await ttEngine.unblockUser(p.id);
                    setBlockedIds(res.blocked || []);
                    setBlockedUsers((prev) => prev.filter((x) => x.id !== p.id));
                    const disc = await ttEngine.getDiscovery();
                    setPeopleList(disc.people || []);
                    showToast('차단을 해제했어요.');
                  }}
                >
                  차단 해제
                </button>
              </div>
            ))}
            {!blockedUsers.length && <Empty icon="ShieldCheck" text="차단한 회원이 없어요." />}
          </div>
        ) : view === 'my-profile' ? (
          <div className="own-profile">
            <div className="own-portrait">
              <Icon name="UserRound" size={76} />
              <span>GOLD MEMBER · {me.mood || '차분한 심야 톤'}</span>
            </div>
            <h2>{me.name}</h2>
            <p>{me.bio}</p>
            <div className="own-meta-grid">
              <div>
                <small>나이</small>
                <strong>{me.age}세</strong>
              </div>
              <div>
                <small>지역</small>
                <strong>{me.region}</strong>
              </div>
            </div>
            <button type="button" className="primary" onClick={() => go('edit-profile')}>
              <Icon name="Pencil" size={16} /> 소개글 편집
            </button>
          </div>
        ) : view === 'invite' ? (
          <div className="invite-content">
            <span className="eyebrow-gold">PRIVATE INVITATION</span>
            <h2>
              친구 초대할 때마다
              <br />
              나도 친구도 무료핀 지급
            </h2>
            <p>무제한으로 적립받는 멤버십 초대 혜택</p>
            <div className="tickets">
              <div className="ticket-dark">
                <small>초대한 나에게</small>
                <strong>2000P</strong>
              </div>
              <div className="ticket-gold">
                <small>초대받은 친구에게</small>
                <strong>500P</strong>
              </div>
            </div>
            <div className="invite-code">
              <span>내 초대코드</span>
              <strong>TALKTALK-SO</strong>
            </div>
            <button
              type="button"
              className="primary"
              onClick={async () => {
                const inviteUrl = 'https://talktalk.so/#welcome';
                try {
                  await navigator.clipboard.writeText(inviteUrl);
                  showToast('초대 링크(talktalk.so)를 복사했어요.');
                } catch {
                  showToast(`복사할 링크: ${inviteUrl}`);
                }
              }}
            >
              <Icon name="Copy" size={16} /> 초대링크 복사하기
            </button>
            <p className="demo-caption">초대 리워드 지급은 실서비스 결제 연동 후 활성화됩니다.</p>
          </div>
        ) : view === 'missions' ? (
          <div className="missions">
            <span className="eyebrow-gold">LOUNGE REWARDS</span>
            <h2>
              참여 가능한 미션을
              <br />
              확인해 보세요
            </h2>
            <div className="money-bag">✦</div>
            <p>등록된 체험 미션이 없어요.</p>
            <small>리워드 서비스 연동 후 이용할 수 있습니다.</small>
          </div>
        ) : view === 'faq' ? (
          <div className="faq">
            {[
              [
                'talktalk.so (tt.so) 보안은 어떻게 설계되었나요?',
                'scrypt 솔트 해싱, HttpOnly 세션 쿠키, 룸 멤버십 IDOR 차단, 양방향 차단 서버 강제, 블라인드챗 서버 마스킹, AI PII 자동 마스킹 및 실시간 Trust Shield를 적용했습니다.'
              ],
              [
                '프로필 사진은 실제 인물인가요?',
                '아니요. 앱에 사용된 모든 인물과 배경 사진은 100% 가상으로 생성된 AI 에디토리얼 이미지입니다.'
              ],
              [
                '대화 내용은 어디에 저장되나요?',
                'tt.so 백엔드 엔진(Supabase PostgreSQL 또는 로컬 SQLite)에 안전하게 저장됩니다.'
              ]
            ].map(([q, a]) => (
              <details key={q}>
                <summary>
                  <span>{q}</span>
                  <Icon name="ChevronDown" size={16} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        ) : view === 'notices' ? (
          <div className="faq">
            <details open>
              <summary>
                <span>tt.so AI + 채팅 엔진 v5.0 연동 안내</span>
                <Icon name="ChevronDown" size={16} />
              </summary>
              <p>
                보안 중심 AI + 채팅 백엔드 엔진과 Supabase PostgreSQL / Vercel Serverless 아키텍처
                위로 talktalk.so 에디토리얼 UI/UX를 통합했습니다.
              </p>
            </details>
          </div>
        ) : (
          <Empty
            icon={
              view === 'coupons'
                ? 'Ticket'
                : view === 'albums'
                ? 'Images'
                : view === 'storage'
                ? 'Archive'
                : 'Bell'
            }
            text={
              view === 'coupons'
                ? '사용 가능한 쿠폰이 없어요.'
                : view === 'albums'
                ? '아직 구매한 앨범이 없어요.'
                : view === 'storage'
                ? '보관한 콘텐츠가 없어요.'
                : '도착한 알림 메시지가 없어요.'
            }
          />
        )}
      </>
    );
  }

  const quickShortcuts = [
    ['inbox', t.shortcutInbox],
    ['chat/r-mutual-demo', t.mutualVerifyTag],
    ['signup', t.globalSignupTab],
    ['account', t.accountCenterTitle],
    ['home', t.shortcutHome],
    ['blind', t.shortcutBlind]
  ];

  const navLabelMap = {
    inbox: t.navInbox,
    home: t.navHome,
    blind: t.navBlind,
    mine: t.navMine,
    me: t.navMe
  };

  return (
    <div
      className="desktop-shell"
      onClick={() => {
        if (langMenuOpen) setLangMenuOpen(false);
      }}
    >
      <div className="desktop-top-lang">{renderLanguageSwitcher('floating')}</div>

      <aside className="desktop-brand">
        <span className="desktop-issue">{t.desktopIssue}</span>
        <div className="desktop-logo">
          <Wordmark />
        </div>
        <h2>
          {t.desktopTitle1}
          <br />
          {t.desktopTitle2}
        </h2>
        <p>
          {t.desktopDesc1}
          <br />
          {t.desktopDesc2}
        </p>

        <div className="desktop-rule" />
        <span className="desktop-label">{t.perspectiveLabel}</span>
        <div className="perspective-switch" role="group" aria-label={t.perspectiveLabel}>
          <button
            type="button"
            className={me.gender !== 'female' ? 'active' : ''}
            disabled={switchingPersona}
            onClick={() => switchPerspective('male')}
          >
            ♂ {t.maleView}
          </button>
          <button
            type="button"
            className={me.gender === 'female' ? 'active' : ''}
            disabled={switchingPersona}
            onClick={() => switchPerspective('female')}
          >
            ♀ {t.femaleView}
          </button>
        </div>
        <button
          type="button"
          className="mutual-tab-btn"
          onClick={openOppositeViewTab}
        >
          <span>{t.openCounterpartTab}</span>
          <Icon name="ArrowUpRight" size={13} />
        </button>

        <span className="desktop-label">{t.liveEngineStatus}</span>
        <small>
          DB: <strong>{engineInfo?.dbEngine || 'connecting...'}</strong> · AI:{' '}
          <strong>{engineInfo?.aiMode || 'contextual'}</strong> · View:{' '}
          <strong>{me.gender === 'female' ? `♀ ${me.name}` : `♂ ${me.name}`}</strong> ·{' '}
          <strong>{langMeta.short}</strong>
        </small>

        <div className="desktop-shortcuts" aria-label="빠른 화면 이동">
          {quickShortcuts.map(([target, label]) => {
            const active = route === target || (target === 'inbox' && view === 'inbox');
            return (
              <button
                type="button"
                key={target}
                className={active ? 'active' : ''}
                onClick={() => go(target)}
              >
                {label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="desktop-cta"
          onClick={() => go(view === 'welcome' ? 'inbox' : 'welcome')}
        >
          <span>{view === 'welcome' ? t.enterLounge : t.viewWelcome}</span>
          <Icon name="ArrowUpRight" size={15} />
        </button>
      </aside>

      <div className={`app-frame ${view === 'chat' ? 'chat-frame' : ''}`}>
        <div className={`status-bar ${view === 'welcome' || view === 'profile' ? 'light' : ''}`}>
          <span>9:41</span>
          <span>
            <Icon name="Signal" size={13} />
            <Icon name="Wifi" size={13} />
            <Icon name="BatteryFull" size={17} />
          </span>
        </div>

        <main
          ref={scrollRef}
          className={`app-scroll ${hasBottomNav ? 'with-nav' : ''} ${
            view === 'chat' ? 'chat-scroll' : ''
          } ${view === 'profile' ? 'with-actions fullbleed-scroll' : ''}`}
        >
          {view === 'home'
            ? HomeView()
            : view === 'profile'
            ? ProfileView()
            : view === 'blind'
            ? BlindView()
            : view === 'mine'
            ? MineView()
            : view === 'inbox'
            ? InboxView({})
            : view === 'chat'
            ? ChatView()
            : view === 'me'
            ? MeView()
            : view === 'settings'
            ? SettingsView()
            : ['store', 'stars'].includes(view)
            ? StoreView()
            : view === 'search'
            ? SearchView()
            : view === 'edit-profile'
            ? <EditProfile {...{ me, setMe, showToast, go, pageHeader }} />
            : view === 'account'
            ? (
                <AccountCenter
                  {...{
                    me,
                    setMe,
                    t,
                    pageHeader,
                    showToast,
                    go
                  }}
                />
              )
            : view === 'admin'
            ? <AdminBackoffice {...{ me, pageHeader, showToast, go }} />
            : view === 'legal'
            ? <LegalView {...{ docType: param || 'terms', pageHeader, go }} />
            : view === 'welcome'
            ? WelcomeView()
            : ['login', 'signup', 'recover'].includes(view)
            ? (
                <GlobalAuth
                  {...{
                    view,
                    t,
                    settings,
                    selectLanguage,
                    pageHeader,
                    showUnavailable,
                    showToast,
                    go,
                    me,
                    setMe,
                    hydrateSession,
                    Wordmark
                  }}
                />
              )
            : view === 'support'
            ? SupportView()
            : view === 'random-list'
            ? InboxView({ random: true })
            : view === 'collection'
            ? (
                <>
                  {pageHeader(decodeURIComponent(param || '추천회원'))}
                  <div className="collection card-grid">
                    {peopleList.map((p) => galleryCard(p))}
                  </div>
                </>
              )
            : ExtrasView()}
        </main>

        {hasBottomNav && (
          <nav className="floating-dock" aria-label="메인 메뉴">
            {navItems.map(([id, label, icon]) => (
              <button
                type="button"
                key={id}
                className={view === id ? 'active' : ''}
                onClick={() => go(id)}
              >
                <span className="dock-icon">
                  <Icon name={icon} size={19} />
                  {id === 'inbox' && unreadCount > 0 && <b>{unreadCount}</b>}
                </span>
                <span>{navLabelMap[id] || label}</span>
              </button>
            ))}
          </nav>
        )}

        <div className="home-indicator">
          <span />
        </div>

        {modal && (
          <Modal
            {...{
              modal,
              setModal,
              iconButton,
              settings,
              updateSetting,
              city,
              setCity,
              setLocationOn,
              showToast,
              showUnavailable,
              setBlockedIds,
              setBlockedUsers,
              setPeopleList,
              setRooms,
              setActiveMessages,
              go,
              setDrawer
            }}
          />
        )}

        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </div>

      <div className="desktop-footer">
        <span>TT.SO · SECURITY-FIRST AI CHAT ENGINE</span>
        <span>TALKTALK.SO · 2026</span>
      </div>
    </div>
  );
}

function EditProfile({ me, setMe, showToast, go, pageHeader }) {
  const [form, setForm] = useState(me);
  const [saving, setSaving] = useState(false);

  return (
    <>
      {pageHeader('프로필 편집')}
      <div className="edit-avatar-wrap">
        <AvatarUploader me={me} setMe={setMe} showToast={showToast} />
      </div>
      <form
        className="edit-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            const res = await ttEngine.updateProfile({
              name: form.name,
              age: Number(form.age),
              region: form.region,
              bio: form.bio
            });
            setMe(res.user);
            showToast('프로필을 서버에 저장했어요.');
            go('me');
          } catch (err) {
            showToast(err.message);
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="edit-avatar">
          <Icon name="UserRound" size={38} />
        </div>
        <label>
          닉네임
          <input
            required
            maxLength={16}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label>
          나이
          <input
            required
            type="number"
            min={19}
            max={100}
            value={form.age}
            onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
          />
        </label>
        <label>
          지역
          <input
            required
            value={form.region}
            onChange={(e) => setForm({ ...form, region: e.target.value })}
          />
        </label>
        <label>
          소개글
          <textarea
            value={form.bio}
            maxLength={300}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
          <small>{(form.bio || '').length}/300</small>
        </label>
        <button type="submit" className="primary" disabled={saving}>
          {saving ? '저장 중...' : '저장하기'}
        </button>
      </form>
    </>
  );
}

function Auth({ view, pageHeader, showUnavailable, showToast, go, me, setMe, hydrateSession }) {
  const [step, setStep] = useState(0);
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState('female');
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [signupMode, setSignupMode] = useState('ai');
  const [pick1, setPick1] = useState(null);
  const [pick2, setPick2] = useState(null);
  const [aiName, setAiName] = useState(me.name || '오늘의 나');
  const [aiRegion, setAiRegion] = useState(me.region || '서울특별시 성동구');
  const [aiResult, setAiResult] = useState(null);

  const signup = view === 'signup';
  const recover = view === 'recover';

  return (
    <>
      {pageHeader(recover ? '아이디 / 비밀번호 찾기' : signup ? '시작하기' : '로그인')}

      {signup && (
        <div className="signup-mode-bar">
          <button
            type="button"
            className={signupMode === 'ai' ? 'active' : ''}
            onClick={() => setSignupMode('ai')}
          >
            <Icon name="Sparkles" size={13} /> AI 취향 인터뷰
          </button>
          <button
            type="button"
            className={signupMode === 'manual' ? 'active' : ''}
            onClick={() => setSignupMode('manual')}
          >
            신규 계정 가입
          </button>
        </div>
      )}

      {signup && signupMode === 'ai' ? (
        <div className="ai-onboarding">
          <div className="ai-bubble-row">
            <span className="ai-avatar-dot">✦</span>
            <div className="ai-bubble">
              <strong>AI 컨시어지</strong>
              <p>{aiInterviewSteps[0].prompt}</p>
            </div>
          </div>

          <div className="ai-choice-grid">
            {aiInterviewSteps[0].options.map((opt) => (
              <button
                type="button"
                key={opt.label}
                className={pick1?.label === opt.label ? 'selected' : ''}
                onClick={() => setPick1(opt)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {pick1 && (
            <>
              <div className="ai-user-echo">{pick1.label}</div>
              <div className="ai-bubble-row">
                <span className="ai-avatar-dot">✦</span>
                <div className="ai-bubble">
                  <strong>AI 컨시어지</strong>
                  <p>{aiInterviewSteps[1].prompt}</p>
                </div>
              </div>
              <div className="ai-choice-grid">
                {aiInterviewSteps[1].options.map((opt) => (
                  <button
                    type="button"
                    key={opt.label}
                    className={pick2?.label === opt.label ? 'selected' : ''}
                    onClick={() => setPick2(opt)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {pick1 && pick2 && !aiResult && (
            <>
              <div className="ai-user-echo">{pick2.label}</div>
              <div className="ai-bubble-row">
                <span className="ai-avatar-dot">✦</span>
                <div className="ai-bubble">
                  <strong>AI 컨시어지</strong>
                  <p>마지막으로 활동 지역과 닉네임을 알려주시면 서버 AI 엔진이 프로필을 완성해 드릴게요.</p>
                </div>
              </div>
              <div className="ai-step3-card">
                <div className="chips">
                  {[
                    '서울특별시 성동구',
                    '서울특별시 강남구',
                    '서울특별시 용산구',
                    '부산광역시 해운대구'
                  ].map((reg) => (
                    <button
                      type="button"
                      key={reg}
                      className={aiRegion === reg ? 'selected' : ''}
                      onClick={() => setAiRegion(reg)}
                    >
                      {reg.split(' ').at(-1)}
                    </button>
                  ))}
                </div>
                <input
                  aria-label="온보딩 닉네임"
                  value={aiName}
                  maxLength={14}
                  placeholder="닉네임 입력"
                  onChange={(e) => setAiName(e.target.value)}
                />
                <button
                  type="button"
                  className="primary"
                  disabled={!aiName.trim() || submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      const res = await ttEngine.synthesizeOnboarding({
                        purposeLabel: pick1.label,
                        tempoLabel: pick2.label,
                        region: aiRegion,
                        name: aiName.trim(),
                        applyToProfile: false
                      });
                      setAiResult(res);
                    } catch (err) {
                      showToast(err.message);
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                >
                  <Icon name="Sparkles" size={16} />{' '}
                  {submitting ? 'AI 프로필 생성 중...' : 'AI 프로필 완성하기'}
                </button>
              </div>
            </>
          )}

          {aiResult && (
            <div className="ai-result-card">
              <span className="eyebrow-gold">✦ AI PROFILE SYNTHESIS</span>
              <h3>{aiResult.synthesized.name}님의 에디토리얼 프로필</h3>
              <p className="ai-result-bio">&ldquo;{aiResult.synthesized.bio}&rdquo;</p>
              <div className="ai-result-tags">
                {(aiResult.synthesized.tags || []).map((t) => (
                  <span key={t}>#{t}</span>
                ))}
                <span>{aiResult.synthesized.region}</span>
              </div>
              <div className="ai-result-matches">
                <small>AI 엔진이 선별한 상위 궁합 추천 멤버</small>
                <div>
                  {(aiResult.topMatches || []).map((p) => (
                    <span key={p.id}>
                      <img src={photo(p)} alt={p.name} />
                      <b>{p.matchScore}%</b>
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  try {
                    const saved = await ttEngine.synthesizeOnboarding({
                      purposeLabel: pick1.label,
                      tempoLabel: pick2.label,
                      region: aiRegion,
                      name: aiName.trim(),
                      applyToProfile: true
                    });
                    if (saved.user) setMe(saved.user);
                    showToast('✦ AI 프로필을 서버에 저장하고 입장했어요!');
                    go('home');
                  } catch (err) {
                    showToast(err.message);
                  }
                }}
              >
                이 프로필로 라운지 입장하기 →
              </button>
            </div>
          )}
        </div>
      ) : (
        <form
          className="auth-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (recover) {
              showUnavailable(
                '본인인증 공급자 미연결',
                '문자·이메일 인증 코드 발송은 외부 SMS/이메일 공급자 연결 후 활성화됩니다.'
              );
              return;
            }
            setSubmitting(true);
            try {
              const session = signup
                ? await ttEngine.signup({ handle: account.trim(), password, gender })
                : await ttEngine.login({ handle: account.trim(), password });
              await hydrateSession(session);
              showToast(signup ? '새 계정이 생성되어 로그인했어요!' : '안전하게 로그인했어요.');
              go('inbox');
            } catch (err) {
              showToast(err.message);
            } finally {
              setSubmitting(false);
            }
          }}
        >
          {recover ? (
            <div className="segmented">
              {['아이디 찾기', '비밀번호 찾기'].map((t, i) => (
                <button
                  key={t}
                  type="button"
                  className={step === i ? 'chosen' : ''}
                  onClick={() => setStep(i)}
                >
                  {t}
                </button>
              ))}
            </div>
          ) : (
            <div className="auth-brand">
              <Wordmark />
            </div>
          )}

          {signup && (
            <div className="segmented" role="group" aria-label="성별 선택">
              {[
                ['female', '♀ 여성으로 가입'],
                ['male', '♂ 남성으로 가입']
              ].map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  className={gender === val ? 'chosen' : ''}
                  onClick={() => setGender(val)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          {(!recover || step === 1) && (
            <label>
              아이디
              <input
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder="영문/숫자 아이디 (남: talktalk_so / 여: talktalk_her)"
                required
                minLength={3}
              />
            </label>
          )}

          <label>
            {recover ? '이메일 / 전화번호' : '비밀번호'}
            <input
              type={recover ? 'text' : 'password'}
              autoComplete={signup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                recover
                  ? '이메일 또는 전화번호를 입력해주세요.'
                  : '비밀번호 6자 이상 (체험: demo1234!)'
              }
              required
              minLength={recover ? 5 : 6}
            />
          </label>

          {recover && (
            <p className="auth-notice">
              ⓘ 전화번호를 통한 찾기는 대한민국 번호에 한하여 가능합니다.
              <br />
              <br />
              실제 인증 문자 발송은 SMS 공급자 연동 후 지원됩니다.
            </p>
          )}

          {signup && (
            <label className="check-label">
              <input
                type="checkbox"
                required
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              만 19세 이상이며 서비스 이용약관에 동의합니다.
            </label>
          )}

          <button type="submit" className="primary" disabled={submitting}>
            {submitting
              ? '처리 중...'
              : recover
              ? '인증코드 전송'
              : signup
              ? 'scrypt 암호화 가입하기'
              : '로그인'}
          </button>

          {!recover && (
            <button type="button" className="text-button" onClick={() => go('recover')}>
              아이디 / 비밀번호 찾기
            </button>
          )}
          <p className="demo-caption">
            비밀번호는 scrypt + 16B 솔트로 해싱되며 HttpOnly 세션 쿠키로 보호됩니다.
          </p>
        </form>
      )}
    </>
  );
}

function Modal({
  modal,
  setModal,
  iconButton,
  settings,
  updateSetting,
  city,
  setCity,
  setLocationOn,
  showToast,
  showUnavailable,
  setBlockedIds,
  setBlockedUsers,
  setPeopleList,
  setRooms,
  setActiveMessages,
  go,
  setDrawer
}) {
  const [text, setText] = useState(
    modal.type === 'nickname' ? settings.blindNickname || '가을같은편지' : city
  );
  const [reason, setReason] = useState('불쾌한 대화');
  const [checked, setChecked] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    box.current?.querySelector('button,input')?.focus();
    return () => previous?.focus();
  }, []);

  return (
    <div className="modal-scrim" onClick={() => setModal(null)}>
      <div
        className={`modal ${modal.type === 'pass' ? 'pass-modal' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={modal.title}
        ref={box}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key !== 'Tab') return;
          const els = [...box.current.querySelectorAll('button,input,select,textarea')].filter(
            (x) => !x.disabled
          );
          if (e.shiftKey && document.activeElement === els[0]) {
            e.preventDefault();
            els.at(-1).focus();
          } else if (!e.shiftKey && document.activeElement === els.at(-1)) {
            e.preventDefault();
            els[0].focus();
          }
        }}
      >
        {iconButton('X', '닫기', () => setModal(null), 'modal-close', 18)}

        {modal.type === 'pass' ? (
          <>
            <div className="pass-emblem">✦</div>
            <h2>
              <em>핀 차감</em> 없이 프로필 더 보기를
              <br />
              이용해 보세요
            </h2>
            <div className="pass-benefits">
              <p>
                <span>프로필 더 보기</span>
                <b>100 PIN</b>
              </p>
              <p>
                <span>회원 상세 검색</span>
                <b>최대 150 PIN</b>
              </p>
              <p>
                <span>AI 윙맨 &amp; 감성 번역</span>
                <b>UNLIMITED</b>
              </p>
            </div>
            <button
              type="button"
              className="primary"
              onClick={() =>
                showUnavailable(
                  '서칭 패스 미연결',
                  '실제 구독 결제는 PG 영수증 검증 연동 후 지원됩니다.'
                )
              }
            >
              서칭 패스 구독하기
            </button>
          </>
        ) : (
          <>
            <h2>{modal.title}</h2>
            {modal.body && <p>{modal.body}</p>}

            {modal.type === 'location' && (
              <>
                <p>체험할 지역을 선택해주세요.</p>
                <select value={text} onChange={(e) => setText(e.target.value)}>
                  {['서울특별시', '부산광역시', '인천광역시', '대전광역시'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    setCity(text);
                    setLocationOn(true);
                    setModal(null);
                    showToast(`${text} 기준으로 동네친구를 보여드려요.`);
                  }}
                >
                  설정하기
                </button>
              </>
            )}

            {modal.type === 'nickname' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!text.trim()) return;
                  await updateSetting('blindNickname', text.trim());
                  setModal(null);
                  showToast('랜덤채팅 닉네임을 서버에 저장했어요.');
                }}
              >
                <input
                  autoFocus
                  aria-label="닉네임"
                  maxLength={12}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  required
                />
                <button type="submit" className="primary">
                  저장하기
                </button>
              </form>
            )}

            {modal.type === 'report' && (
              <>
                <p>신고 사유를 선택해주세요.</p>
                <select value={reason} onChange={(e) => setReason(e.target.value)}>
                  {['불쾌한 대화', '금전 요구', '부적절한 프로필', '기타'].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setChecked(e.target.checked)}
                  />
                  이 회원도 차단하기
                </label>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    try {
                      const res = await ttEngine.reportUser({
                        targetId: modal.targetId,
                        reason,
                        alsoBlock: checked
                      });
                      setBlockedIds(res.blocked || []);
                      if (checked) {
                        const [disc, roomRes, blk] = await Promise.all([
                          ttEngine.getDiscovery(),
                          ttEngine.listRooms(),
                          ttEngine.getBlocks()
                        ]);
                        setPeopleList(disc.people || []);
                        setRooms(roomRes.rooms || []);
                        setBlockedUsers(blk.users || []);
                        go('home');
                      }
                      setModal(null);
                      showToast('신고가 서버 감사 로그에 안전하게 기록되었어요.');
                    } catch (err) {
                      showToast(err.message);
                    }
                  }}
                >
                  신고하기
                </button>
              </>
            )}

            {modal.type === 'block' && (
              <>
                <p>차단한 회원은 서버에서 추천·프로필·대화방 접근이 양방향 차단됩니다.</p>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    try {
                      const res = await ttEngine.blockUser(modal.targetId);
                      setBlockedIds(res.blocked || []);
                      const [disc, roomRes, blk] = await Promise.all([
                        ttEngine.getDiscovery(),
                        ttEngine.listRooms(),
                        ttEngine.getBlocks()
                      ]);
                      setPeopleList(disc.people || []);
                      setRooms(roomRes.rooms || []);
                      setBlockedUsers(blk.users || []);
                      setModal(null);
                      go('home');
                      showToast('회원을 차단했어요. 설정에서 해제할 수 있어요.');
                    } catch (err) {
                      showToast(err.message);
                    }
                  }}
                >
                  차단하기
                </button>
              </>
            )}

            {modal.type === 'delete-chat' && (
              <>
                <p>서버 DB에 저장된 현재 대화방의 메시지가 삭제됩니다.</p>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    try {
                      if (modal.roomId) {
                        await ttEngine.clearRoomMessages(modal.roomId);
                        setActiveMessages([]);
                        const rl = await ttEngine.listRooms();
                        setRooms(rl.rooms || []);
                      }
                      setModal(null);
                      setDrawer(false);
                      showToast('대화 내용을 삭제했어요.');
                    } catch (err) {
                      showToast(err.message);
                    }
                  }}
                >
                  삭제하기
                </button>
              </>
            )}

            {modal.type === 'notice' && (
              <button type="button" className="primary" onClick={() => setModal(null)}>
                확인
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Empty({ icon, text, compact = false }) {
  return (
    <div className={`empty ${compact ? 'compact' : ''}`}>
      <span>
        <Icon name={icon} size={compact ? 19 : 24} />
      </span>
      <p>{text}</p>
    </div>
  );
}

function Toggle({ label, value, onChange, icon }) {
  return (
    <div className="setting-row">
      {icon && <Icon name={icon} size={18} />}
      <span>{label}</span>
      <button
        type="button"
        className={`toggle ${value ? 'on' : ''}`}
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
      >
        <span />
      </button>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
