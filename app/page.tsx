'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronRight,
  Coins,
  FilePlus2,
  Flame,
  Loader2,
  RotateCw,
  ScanFace,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Wallet,
  X,
  ZoomIn,
} from 'lucide-react';
import clsx from 'clsx';
import type { HomeOverviewResponse, VerifySession } from '@/types';
import { useApp } from '@/components/AppProvider';
import { LoginPanel } from '@/components/LoginPanel';
import { useScanModal } from '@/components/ScanModal';
import { TierChip } from '@/components/TierBadge';
import { api } from '@/lib/apiClient';
import { getNextTier, getTrustTier } from '@/lib/constants';
import { formatMmSs, formatPi } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { HOME_HUB_TEXT, HOME_TEXT, VERIFY_TEXT } from '@/lib/i18n';
import { getActiveSession, startHumanSession } from '@/lib/piVerifyClient';

export default function HomePage() {
  const { ready, profile, verifyMode, lang, locale } = useApp();
  const router = useRouter();
  const now = useNow(1000);
  const { modal, run } = useScanModal(verifyMode === 'mock');
  const [session, setSession] = useState<VerifySession | null>(null);
  const [starting, setStarting] = useState(false);
  const [overview, setOverview] = useState<HomeOverviewResponse | null>(null);

  const t = HOME_TEXT[lang];
  const vt = VERIFY_TEXT[lang];
  const hub = HOME_HUB_TEXT[locale];
  const en = lang === 'en';

  useEffect(() => {
    setSession(profile ? getActiveSession(profile.uid) : null);
  }, [profile]);

  useEffect(() => {
    if (!profile) {
      setOverview(null);
      return;
    }
    let alive = true;
    api<HomeOverviewResponse>(`/api/home/overview?lang=${lang}`)
      .then((d) => alive && setOverview(d))
      .catch(() => alive && setOverview(null));
    return () => {
      alive = false;
    };
  }, [profile, lang]);

  const remaining = session ? Math.max(0, session.expiresAt - now) : 0;
  const sessionActive = remaining > 0;

  const scrollToLogin = () => {
    document.getElementById('login-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const startSession = async (nextHref = '/verify') => {
    if (!profile) {
      scrollToLogin();
      return;
    }
    setStarting(true);
    try {
      const s = await run(() => startHumanSession(), {
        title: vt.scanTitle,
        subtitle: vt.scanSubtitle,
      });
      setSession(s);
      router.push(nextHref);
    } catch {
      /* 모달에서 오류 표시 */
    } finally {
      setStarting(false);
    }
  };

  const primaryActions = (
    <section className="grid grid-cols-2 gap-2.5">
      <button
        type="button"
        onClick={() =>
          profile
            ? sessionActive
              ? router.push('/verify')
              : void startSession('/verify')
            : scrollToLogin()
        }
        disabled={starting}
        className="group relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-[#58228B] p-3 text-left text-white shadow-[0_8px_22px_rgba(112,60,144,0.28)] transition active:scale-[0.98]"
      >
        <div className="pointer-events-none absolute -right-5 -top-5 h-20 w-20 rounded-full bg-white/10 blur-xl" />
        <div className="flex items-center justify-between">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
            {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanFace className="h-4 w-4" />}
          </span>
          {sessionActive ? (
            <span className="rounded-full bg-white/20 px-2 py-0.5 font-mono text-[11px] font-bold">
              {formatMmSs(remaining)}
            </span>
          ) : (
            <ChevronRight className="h-4 w-4 text-white/75 transition group-hover:translate-x-0.5" />
          )}
        </div>
        <div className="mt-2">
          <p className="truncate text-[15px] font-black leading-tight tracking-tight">{hub.verifyTitle}</p>
          <p className="mt-0.5 truncate text-xs font-semibold text-white/90">
            {sessionActive ? hub.verifyResumeSub : hub.verifySub}
          </p>
        </div>
      </button>

      <Link
        href="/submit"
        className="group flex flex-col justify-between rounded-3xl border border-amber-200/90 bg-gradient-to-br from-amber-50/55 via-white to-white p-3 text-left shadow-[0_6px_18px_rgba(224,168,66,0.12)] transition hover:border-amber-300 active:scale-[0.98]"
      >
        <div className="flex items-center justify-between">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-pi-light">
            <FilePlus2 className="h-4 w-4" />
          </span>
          {profile && profile.freeSubmitTickets > 0 ? (
            <span className="chip bg-brand text-[11px] font-bold text-white">
              {en ? `${profile.freeSubmitTickets} Free` : `무료권 ${profile.freeSubmitTickets}`}
            </span>
          ) : overview?.live.freeQuizAvailable && overview?.live.freeQuizEligible ? (
            <span className="chip bg-emerald-50 text-[11px] font-bold text-human-dark">
              {en ? 'Free 1/d' : '오늘 무료'}
            </span>
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5" />
          )}
        </div>
        <div className="mt-2">
          <p className="truncate text-[15px] font-black leading-tight tracking-tight text-slate-900">
            {hub.submitTitle}
          </p>
          <p className="mt-0.5 truncate text-xs font-semibold text-slate-600">
            {hub.submitSub}
          </p>
        </div>
      </Link>
    </section>
  );

  const quickChips = (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
      {[
        { href: '/submit?tpl=smishing', label: hub.chipSmishing },
        { href: '/submit?tpl=listing', label: hub.chipListing },
        { href: '/submit?tpl=review', label: hub.chipReview },
        { href: '/submit?tpl=realestate', label: en ? '🏠 Rental Room' : '🏠 원룸매물' },
        { href: '/submit?tpl=job', label: en ? '💼 Job/Invest' : '💼 알바/투자' },
        { href: '/submit?tpl=social', label: en ? '🎭 SNS Check' : '🎭 SNS/프로필' },
        { href: '/alerts', label: hub.chipAlerts },
      ].map((chip) => (
        <Link
          key={chip.href}
          href={chip.href}
          className="shrink-0 whitespace-nowrap rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-brand/40 hover:text-brand"
        >
          {chip.label}
        </Link>
      ))}
    </div>
  );

  const teaserCard = (
    <TeaserQuizCard
      lang={lang}
      hub={hub}
      onStartFull={() =>
        profile
          ? sessionActive
            ? router.push('/verify')
            : void startSession('/verify')
          : scrollToLogin()
      }
    />
  );

  return (
    <div className="space-y-2.5 pb-4">
      {modal}

      {/* 상단 히어로 배너 */}
      <header className="relative overflow-hidden rounded-3xl border border-brand/15 bg-gradient-to-br from-white via-brand-soft/45 to-amber-50/60 p-3 shadow-[0_6px_22px_rgba(112,60,144,0.08)]">
        <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-brand/10 blur-2xl" />

        <div className="relative flex items-center justify-between gap-2">
          <p className="line-clamp-2 text-[14px] font-black leading-snug tracking-tight text-slate-900">
            {hub.heroCta}
          </p>
          <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-extrabold text-brand">
            Pi Web3
          </span>
        </div>

        {ready && !profile && (
          <p className="relative mt-0.5 truncate text-[11px] font-semibold text-slate-600">
            {en
              ? 'Try 1 real-vs-AI round below with no login · Earn Pi!'
              : '로그인 없이 아래 실사 문제 바로 도전 · 맞히면 Pi 적립!'}
          </p>
        )}

        {ready && profile && (
          <Link
            href="/my"
            className="relative mt-2 block space-y-1 rounded-2xl border border-white/80 bg-white/95 px-2.5 py-1.5 shadow-sm transition hover:border-brand/30"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <TierChip score={profile.trustScore} className="px-2 py-0.5 text-[11px]" />
                <span className="truncate text-xs font-extrabold text-slate-900">@{profile.username}</span>
              </div>
              <span className="flex shrink-0 items-center gap-1 text-xs font-extrabold text-brand">
                {hub.myPage} · {profile.trustScore}pt
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
            {(() => {
              const next = getNextTier(profile.trustScore);
              const daysLeft = overview?.quest.nextMilestone
                ? Math.max(1, overview.quest.nextMilestone - overview.quest.streak)
                : null;
              if (!next && !daysLeft) return null;
              return (
                <p className="flex items-center justify-between border-t border-slate-100 pt-1 text-[11px] font-semibold text-slate-500">
                  <span>
                    {next
                      ? en
                        ? `${next.remaining}pt to ${next.label}`
                        : `${next.label}까지 ${next.remaining}점`
                      : en
                        ? 'Top Tier Master'
                        : '최고 등급 Master'}
                  </span>
                  {daysLeft && (
                    <span className="font-bold text-orange-600">
                      {en ? `${daysLeft}d to Free Ticket 🔥` : `무료권까지 ${daysLeft}일 🔥`}
                    </span>
                  )}
                </p>
              );
            })()}
          </Link>
        )}
      </header>

      {ready && overview?.closedVotedMission && (
        <Link
          href={`/verdict/${encodeURIComponent(overview.closedVotedMission.id)}`}
          className="flex items-center justify-between gap-2 rounded-2xl border border-brand/25 bg-brand-soft/65 px-3.5 py-2.5 text-xs font-bold text-brand shadow-sm transition hover:bg-brand-soft"
        >
          <span className="truncate">
            {en
              ? `🔔 Consensus closed on an item you verified!`
              : `🔔 내가 판별한 의뢰가 마감됐어요! 결과 확인`}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </Link>
      )}

      {!ready ? (
        <div className="card flex items-center justify-center py-10 text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-brand" />
        </div>
      ) : !profile ? (
        <>
          {/* 비로그인: 선체험(실사 맛보기) 최우선 배치 -> 핵심 2대 액션 -> 로그인 */}
          {teaserCard}
          {primaryActions}
          {quickChips}
          <div id="login-panel">
            <LoginPanel title={t.loginTitle} />
          </div>
        </>
      ) : (
        <>
          {/* 로그인: 핵심 2대 액션 -> 슬림 지갑/마이 바 -> 의뢰 칩 -> 맛보기/오답/데일리 */}
          {primaryActions}

          <section className="grid grid-cols-2 gap-2.5">
            <Link
              href="/wallet"
              className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-sm transition hover:border-brand/40"
            >
              <span className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <Wallet className="h-4 w-4 text-pi-light" />
                {hub.walletTitle}
              </span>
              <span className="flex items-center gap-0.5 text-xs font-extrabold text-pi-light">
                <Coins className="h-3.5 w-3.5" />
                {formatPi(profile.balance)}
              </span>
            </Link>

            <Link
              href="/my"
              className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-sm transition hover:border-brand/40"
            >
              <span className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <UserCircle2 className="h-4 w-4 text-brand" />
                {hub.myTitle}
              </span>
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-extrabold text-brand">
                {getTrustTier(profile.trustScore).rewardMult}x
              </span>
            </Link>
          </section>

          {quickChips}
          {teaserCard}

          {overview?.yesterdayRecap && (
            <YesterdayRecapCard recap={overview.yesterdayRecap} hub={hub} />
          )}

          <button
            type="button"
            onClick={() =>
              sessionActive
                ? router.push('/verify?mode=daily')
                : void startSession('/verify?mode=daily')
            }
            disabled={starting}
            className="flex w-full items-center justify-between rounded-3xl border border-amber-200 bg-gradient-to-r from-amber-50/85 via-white to-orange-50/50 p-4 text-left shadow-[0_6px_20px_rgba(224,168,66,0.12)] transition hover:border-amber-300 active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm">
                <Flame className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[15px] font-black text-slate-900">
                  {hub.dailyTitle}
                </p>
                <p className="text-xs font-semibold text-slate-500">
                  {hub.dailySub}
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-amber-600" />
          </button>
        </>
      )}
    </div>
  );
}

const PHOTO_TEASERS = [
  {
    aImg: '/missions/v09-a.jpg',
    bImg: '/missions/v09-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '카페 후기',
      question: '둘 중 실제 카페 사진은 어느 쪽일까요?',
      explain: 'A는 메뉴판 글자("CΦFFΞE", "LATTƎ")가 깨져 있고 스푼 손잡이가 나무 결 속으로 녹아 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Cafe Review',
      question: 'Which cafe photo is REAL (not AI)?',
      explain: 'Image A has garbled menu text ("CΦFFΞE", "LATTƎ") and a warped spoon handle melting into wood. B is real!',
    },
  },
  {
    aImg: '/missions/v11-a.jpg',
    bImg: '/missions/v11-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '식당 리뷰',
      question: '둘 중 실제 카페 브런치 사진은 어느 쪽일까요?',
      explain: 'B는 포크 날이 5개로 뭉쳐 있고 오른쪽 아래 영수증 글자가 깨져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Dining Review',
      question: 'Which cafe brunch photo is REAL?',
      explain: 'In B, the fork has 5 merged prongs and the receipt text is garbled. A is the real photo!',
    },
  },
  {
    aImg: '/missions/v14-a.jpg',
    bImg: '/missions/v14-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '일상 인증샷',
      question: '둘 중 실제 사람 손 인증샷은 어느 쪽일까요?',
      explain: 'B는 손가락 마디가 부자연스럽게 벌어지고 엄지가 비정상적으로 길어 컵을 감싸는 형태가 어색합니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Daily Snapshot',
      question: 'Which iced coffee hand photo is REAL?',
      explain: 'In B, the finger joints splay unnaturally and the thumb is overly elongated around the cup. A is real!',
    },
  },
  {
    aImg: '/missions/v13-a.jpg',
    bImg: '/missions/v13-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '중고거래 직거래',
      question: '둘 중 실제 중고거래 노트북 사진은 어느 쪽일까요?',
      explain: 'B는 키보드 배열이 물결처럼 휘고 글자가 뭉개져 있으며 측면 USB 포트가 녹아 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Used Listing',
      question: 'Which secondhand laptop photo is REAL?',
      explain: 'In B, keyboard rows wave with garbled key labels and side ports look melted. A is real!',
    },
  },
  {
    aImg: '/missions/v18-a.jpg',
    bImg: '/missions/v18-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '매장 간판',
      question: '둘 중 실제 베이커리 매장 간판 사진은 어느 쪽일까요?',
      explain: 'B는 유리창 간판 글자("BRE4D & COFFΞE")가 깨져 있고 오른쪽 창틀 세로 프레임이 휘어져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Storefront',
      question: 'Which evening bakery storefront photo is REAL?',
      explain: 'In B, the window sign reads garbled "BRE4D & COFFΞE" and the right window frame bends unnaturally. A is real!',
    },
  },
  {
    aImg: '/missions/v19-a.jpg',
    bImg: '/missions/v19-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '시계 직거래',
      question: '둘 중 실제 손목시계 사진은 어느 쪽일까요?',
      explain: 'B는 11시 숫자와 4~6시 눈금이 뭉개져 있고 보조 다이얼 바늘이 메인 바늘과 붙어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Watch Listing',
      question: 'Which analog wristwatch photo is REAL?',
      explain: 'In B, numeral 11 and 4–6 markings are distorted, and the sub-dial hand fuses with the main hand. A is real!',
    },
  },
  {
    aImg: '/missions/v20-a.jpg',
    bImg: '/missions/v20-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '프로필 사진',
      question: '둘 중 실제 인물 사진은 어느 쪽일까요?',
      explain: 'B는 오른쪽 안경 다리가 귀에 닿기 전에 녹아 사라지고 귀걸이와 셔츠 깃이 비대칭입니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Profile Photo',
      question: 'Which outdoor portrait photo is REAL?',
      explain: 'In B, the right glasses temple melts away before the ear and the earring and collar are asymmetrical. A is real!',
    },
  },
  {
    aImg: '/missions/v22-a.jpg',
    bImg: '/missions/v22-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '택배 인증샷',
      question: '둘 중 실제 현관 앞 택배 사진은 어느 쪽일까요?',
      explain: 'A는 송장 바코드와 글자가 뭉개져 있고 상자 오른쪽 아래 바닥 타일 줄눈이 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Parcel Delivery',
      question: 'Which doorstep parcel delivery photo is REAL?',
      explain: 'In A, the shipping barcode/text is garbled and floor tile grout warps near the box corner. B is real!',
    },
  },
  {
    aImg: '/missions/v24-a.jpg',
    bImg: '/missions/v24-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '중고차 계기판',
      question: '둘 중 실제 자동차 계기판 사진은 어느 쪽일까요?',
      explain: 'A는 속도계 80~120 구간 눈금 간격과 숫자가 뒤틀려 있고 경고등 아이콘이 뭉쳐 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Used Car Check',
      question: 'Which car dashboard photo is REAL?',
      explain: 'In A, speedometer ticks around 80–120 are distorted and warning icons fuse together. B is real!',
    },
  },
  {
    aImg: '/missions/v26-a.jpg',
    bImg: '/missions/v26-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '카페 영수증',
      question: '둘 중 실제 카페 영수증 사진은 어느 쪽일까요?',
      explain: 'A는 종이 영수증 숫자와 품목 글자가 외계어처럼 깨져 있고 머그컵 손잡이가 녹아 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Cafe Receipt',
      question: 'Which cafe mug & receipt photo is REAL?',
      explain: 'In A, receipt numbers turn into unreadable glyphs and the mug handle warps at the seam. B is real!',
    },
  },
  {
    aImg: '/missions/v31-a.jpg',
    bImg: '/missions/v31-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '원룸 매물',
      question: '둘 중 실제 원룸 매물 사진은 어느 쪽일까요?',
      explain: 'A는 오른쪽 창틀과 블라인드 살이 미세하게 휘고 벽 콘센트·의자 그림자가 어긋나 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Studio Rental',
      question: 'Which studio apartment listing photo is REAL?',
      explain: 'In A, the right window frame & blinds bend subtly and the outlet/chair shadow warp. B is real!',
    },
  },
  {
    aImg: '/missions/v21-a.jpg',
    bImg: '/missions/v21-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '명품 지갑 직거래',
      question: '둘 중 실제 가죽 지갑 사진은 어느 쪽일까요?',
      explain: 'B는 모서리 바느질(스티치) 간격이 물결처럼 고르지 않고 은색 스냅 단추 테두리가 뭉개져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Wallet Listing',
      question: 'Which secondhand leather wallet photo is REAL?',
      explain: 'In B, bottom-right stitching waves unevenly and the silver snap rim looks melted. A is real!',
    },
  },
  {
    aImg: '/missions/v23-a.jpg',
    bImg: '/missions/v23-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '식당 후기',
      question: '둘 중 실제 김치찌개 식당 사진은 어느 쪽일까요?',
      explain: 'B는 오른쪽 금속 젓가락 짝의 길이와 끝모양이 어긋나 있고 구석 메뉴판 글자가 깨져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Korean Dining',
      question: 'Which kimchi stew dining photo is REAL?',
      explain: 'In B, the metal chopsticks have mismatched lengths/tips and corner menu text is garbled. A is real!',
    },
  },
  {
    aImg: '/missions/v25-a.jpg',
    bImg: '/missions/v25-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '영양제 라벨',
      question: '둘 중 실제 비타민 영양제 사진은 어느 쪽일까요?',
      explain: 'B는 라벨의 "VITAM1N C"·"Supplernent" 철자가 깨져 있고 병뚜껑 홈이 비대칭으로 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Supplement Label',
      question: 'Which vitamin supplement bottle photo is REAL?',
      explain: 'In B, label text reads "VITAM1N C" / "Supplernent" with garbled fine print and warped cap ridges. A is real!',
    },
  },
  {
    aImg: '/missions/v15-a.jpg',
    bImg: '/missions/v15-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '거실 매물 사진',
      question: '둘 중 실제 원룸 거실 사진은 어느 쪽일까요?',
      explain: 'B는 테이블 다리가 굽어 있고 벽등 빛 방향과 그림자 방향이 서로 모순됩니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Living Room',
      question: 'Which living room rental photo is REAL?',
      explain: 'In B, the coffee table leg bends and wall-lamp shadows point in conflicting directions. A is real!',
    },
  },
  {
    aImg: '/missions/v16-a.jpg',
    bImg: '/missions/v16-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '반려견 산책',
      question: '둘 중 실제 공원 산책 사진은 어느 쪽일까요?',
      explain: 'B는 빨간 리드줄이 털에 섞여 허공에서 끊기며 뒤쪽 벤치 다리가 휘어져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Dog Walk',
      question: 'Which dog in the park photo is REAL?',
      explain: 'In B, the red leash disconnects in mid-air and the background bench leg is warped. A is real!',
    },
  },
  {
    aImg: '/missions/v32-a.jpg',
    bImg: '/missions/v32-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '화장품 라벨',
      question: '둘 중 실제 선크림 튜브 사진은 어느 쪽일까요?',
      explain: 'B는 라벨이 "SPF 5O+"·"P4++++"로 깨져 있고 상단 압착 마감이 물결처럼 녹아 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Skincare Label',
      question: 'Which sunscreen tube photo is REAL?',
      explain: 'In B, fine print reads "SPF 5O+" / "P4++++" and the top crimp edge looks melted. A is real!',
    },
  },
  {
    aImg: '/missions/v33-a.jpg',
    bImg: '/missions/v33-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '카페 디저트',
      question: '둘 중 실제 크루아상·커피 사진은 어느 쪽일까요?',
      explain: 'A는 포크 가운데 날이 휘어 붙고 유리컵 그림자가 두 갈래로 갈라져 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Cafe Dessert',
      question: 'Which croissant & iced coffee photo is REAL?',
      explain: 'In A, the middle fork prongs fuse together and the glass casts a conflicting double shadow. B is real!',
    },
  },
  {
    aImg: '/missions/v34-a.jpg',
    bImg: '/missions/v34-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '자전거 직거래',
      question: '둘 중 실제 중고 자전거 핸들 사진은 어느 쪽일까요?',
      explain: 'B는 브레이크 케이블이 금속 스템 속으로 녹아 들어가고 기어 표시창 숫자가 깨져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Used Bike',
      question: 'Which secondhand bicycle handlebar photo is REAL?',
      explain: 'In B, the brake cable fuses into the metal stem and gear indicator digits are garbled. A is real!',
    },
  },
  {
    aImg: '/missions/v35-a.jpg',
    bImg: '/missions/v35-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '지하철 안내판',
      question: '둘 중 실제 지하철 출구 안내판 사진은 어느 쪽일까요?',
      explain: 'A는 작은 부제 글자가 깨져 있고 천장 격자선이 거치대 근처에서 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Subway Sign',
      question: 'Which subway exit direction sign photo is REAL?',
      explain: 'In A, small subtitle text breaks into pseudo-letters and ceiling seams warp near the bracket. B is real!',
    },
  },
  {
    aImg: '/missions/v36-a.jpg',
    bImg: '/missions/v36-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '스마트폰 직거래',
      question: '둘 중 실제 중고 스마트폰·박스 사진은 어느 쪽일까요?',
      explain: 'B는 박스 스티커 바코드·숫자가 번져 있고 우측 상단 카메라 링이 미세하게 비대칭입니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Used Smartphone',
      question: 'Which secondhand smartphone & box photo is REAL?',
      explain: 'In B, the box sticker barcode/digits smudge and the upper-right camera ring is asymmetrical. A is real!',
    },
  },
  {
    aImg: '/missions/v37-a.jpg',
    bImg: '/missions/v37-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '운동화 직거래',
      question: '둘 중 실제 중고 운동화 사이즈 태그 사진은 어느 쪽일까요?',
      explain: 'A는 안쪽 사이즈 태그 숫자가 녹아 있고 중창 바느질 선이 물결처럼 고르지 않습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Sneakers Listing',
      question: 'Which secondhand sneakers & size tag photo is REAL?',
      explain: 'In A, the inner size tag digits melt together and midsole stitching waves unevenly. B is real!',
    },
  },
  {
    aImg: '/missions/v38-a.jpg',
    bImg: '/missions/v38-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '식당 메뉴판',
      question: '둘 중 실제 식당 벽면 메뉴판 사진은 어느 쪽일까요?',
      explain: 'B는 하단 메뉴 글자("8RÆD", "CΘFF∃E")가 깨져 있고 벽 타일 줄눈이 프레임 옆에서 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Bistro Menu',
      question: 'Which bistro wall menu photo is REAL?',
      explain: 'In B, lower menu lines twist into pseudo-letters ("8RÆD", "CΘFF∃E") and wall tile grout bends. A is real!',
    },
  },
  {
    aImg: '/missions/v39-a.jpg',
    bImg: '/missions/v39-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '가방 직거래',
      question: '둘 중 실제 중고 가죽 크로스백 사진은 어느 쪽일까요?',
      explain: 'A는 덮개 바느질 간격이 물결처럼 고르지 않고 금색 잠금장치 테두리가 미세하게 비대칭입니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Handbag Listing',
      question: 'Which secondhand leather crossbody bag photo is REAL?',
      explain: 'In A, flap stitching waves unevenly and the gold clasp rim looks asymmetrical. B is real!',
    },
  },
  {
    aImg: '/missions/v40-a.jpg',
    bImg: '/missions/v40-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '매장 가격표',
      question: '둘 중 실제 편의점 음료 진열대 사진은 어느 쪽일까요?',
      explain: 'B는 가운데 철제 레일이 휘어 있고 가격표 끝자리 숫자·바코드가 번져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Store Shelf',
      question: 'Which convenience store beverage shelf photo is REAL?',
      explain: 'In B, the center wire shelf rail warps and price tag digits/barcode smudge. A is real!',
    },
  },
  {
    aImg: '/missions/v41-a.jpg',
    bImg: '/missions/v41-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '이어폰 직거래',
      question: '둘 중 실제 중고 무선 이어폰 케이스 사진은 어느 쪽일까요?',
      explain: 'A는 좌우 이어버드 모양이 비대칭이고 뚜껑 안쪽 각인이 번져 있으며 LED 위치가 어긋나 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Earbuds Listing',
      question: 'Which secondhand wireless earbuds case photo is REAL?',
      explain: 'In A, earbuds are asymmetrical, inner-lid text smudges, and the LED is off-center. B is real!',
    },
  },
  {
    aImg: '/missions/v42-a.jpg',
    bImg: '/missions/v42-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '캠핑장비 직거래',
      question: '둘 중 실제 중고 캠핑 랜턴 사진은 어느 쪽일까요?',
      explain: 'B는 왼쪽 금속 보호 와이어가 휘어 있고 다이얼 눈금과 바닥 데크 틈새가 미세하게 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Camping Gear',
      question: 'Which secondhand camping lantern photo is REAL?',
      explain: 'In B, the left wire guard bends unevenly and dimmer ticks/deck seams warp near the base. A is real!',
    },
  },
  {
    aImg: '/missions/v43-a.jpg',
    bImg: '/missions/v43-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '처방약 라벨',
      question: '둘 중 실제 약국 처방약 병 사진은 어느 쪽일까요?',
      explain: 'A는 라벨이 "T4BLET DA1LY"로 깨지고 바코드와 흰색 뚜껑 홈이 뭉개져 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Pharmacy Label',
      question: 'Which prescription bottle photo is REAL?',
      explain: 'In A, label print reads garbled "T4BLET DA1LY" and barcode/cap ridges look melted. B is real!',
    },
  },
  {
    aImg: '/missions/v44-a.jpg',
    bImg: '/missions/v44-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '결제 영수증',
      question: '둘 중 실제 카페 카드 결제 영수증 사진은 어느 쪽일까요?',
      explain: 'B는 "V1SA" 등 작은 글자가 깨지고 TAX 줄 정렬과 펜 클립이 미세하게 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Payment Receipt',
      question: 'Which cafe card receipt photo is REAL?',
      explain: 'In B, small print ("V1SA") is malformed and the TAX line and pen clip warp subtly. A is real!',
    },
  },
  {
    aImg: '/missions/v45-a.jpg',
    bImg: '/missions/v45-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '키보드 직거래',
      question: '둘 중 실제 중고 기계식 키보드 사진은 어느 쪽일까요?',
      explain: 'A는 오른쪽 아래 방향키·특수기호 각인이 뭉개져 있고 USB-C 케이블 선이 부자연스럽게 꺾여 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Keyboard Listing',
      question: 'Which secondhand mechanical keyboard photo is REAL?',
      explain: 'In A, arrow sub-legends and punctuation keys are garbled and the USB-C cable wanders oddly. B is real!',
    },
  },
  {
    aImg: '/missions/v46-a.jpg',
    bImg: '/missions/v46-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '공구 직거래',
      question: '둘 중 실제 중고 전동드릴 사진은 어느 쪽일까요?',
      explain: 'B는 "18V" 배터리 스티커 글자가 번져 있고 뒷부분 통풍구·척 링 홈이 비대칭으로 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Power Tool',
      question: 'Which secondhand cordless drill photo is REAL?',
      explain: 'In B, the "18V" battery sticker smudges and cooling vents/chuck grooves warp unevenly. A is real!',
    },
  },
  {
    aImg: '/missions/v47-a.jpg',
    bImg: '/missions/v47-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '주차장 안내판',
      question: '둘 중 실제 주차장 요금 정산기 사진은 어느 쪽일까요?',
      explain: 'A는 "MAX $24.OO"·"CREOIT OR DEBTT" 철자가 깨져 있고 정산기 금속 테두리가 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Parking Kiosk',
      question: 'Which parking garage payment kiosk photo is REAL?',
      explain: 'In A, text reads "MAX $24.OO" / "CREOIT OR DEBTT" and metal kiosk seams bend. B is real!',
    },
  },
  {
    aImg: '/missions/v48-a.jpg',
    bImg: '/missions/v48-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '가전 직거래',
      question: '둘 중 실제 중고 에스프레소 머신 사진은 어느 쪽일까요?',
      explain: 'B는 원형 압력계 눈금이 번져 있고 물받이 슬롯 격자선이 모서리에서 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Espresso Machine',
      question: 'Which secondhand espresso machine photo is REAL?',
      explain: 'In B, pressure gauge ticks smudge and drip tray grate slots warp near the corner. A is real!',
    },
  },
  {
    aImg: '/missions/v49-a.jpg',
    bImg: '/missions/v49-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '건물 안내판',
      question: '둘 중 실제 건물 로비 층별 안내판 사진은 어느 쪽일까요?',
      explain: 'A는 "3F DESIGN STUOIO"·"2P DENTAL" 글자가 깨져 있고 가로 알루미늄 막대가 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Building Sign',
      question: 'Which lobby directory board photo is REAL?',
      explain: 'In A, directory text reads "3F DESIGN STUOIO" / "2P DENTAL" and a divider bar bends. B is real!',
    },
  },
  {
    aImg: '/missions/v50-a.jpg',
    bImg: '/missions/v50-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '의류 케어라벨',
      question: '둘 중 실제 의류 세탁 케어라벨 사진은 어느 쪽일까요?',
      explain: 'B는 "100% COTTOH"·"WASH COLO"처럼 글자가 깨져 있고 세탁 기호·봉제선이 고르지 않습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Care Label',
      question: 'Which clothing care tag photo is REAL?',
      explain: 'In B, label print reads "100% COTTOH" / "WASH COLO" and laundry icons/stitching warp. A is real!',
    },
  },
  {
    aImg: '/missions/v51-a.jpg',
    bImg: '/missions/v51-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '카메라 직거래',
      question: '둘 중 실제 중고 미러리스 카메라 사진은 어느 쪽일까요?',
      explain: 'A는 렌즈 각인이 "50mm 1:1.g"처럼 뭉개져 있고 모드 다이얼·초점 링 요철이 녹아 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Camera Listing',
      question: 'Which secondhand mirrorless camera photo is REAL?',
      explain: 'In A, lens text reads "50mm 1:1.g" and focus knurling/mode dial notches look melted. B is real!',
    },
  },
  {
    aImg: '/missions/v52-a.jpg',
    bImg: '/missions/v52-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '탑승권 티켓',
      question: '둘 중 실제 종이 탑승권 티켓 사진은 어느 쪽일까요?',
      explain: 'B는 "G4TE"·"ECONONY" 오탈자가 있고 QR코드·바코드·절취선이 미세하게 휘어 번져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Boarding Pass',
      question: 'Which paper boarding pass photo is REAL?',
      explain: 'In B, print reads "G4TE" / "ECONONY" and QR/barcode/tear line warp and smudge. A is real!',
    },
  },
  {
    aImg: '/missions/v53-a.jpg',
    bImg: '/missions/v53-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '선글라스 직거래',
      question: '둘 중 실제 중고 선글라스와 케이스 사진은 어느 쪽일까요?',
      explain: 'A는 안경다리 안쪽 치수 숫자가 번져 있고 좌우 안경다리 두께와 경첩 리벳이 비대칭입니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Sunglasses',
      question: 'Which secondhand sunglasses photo is REAL?',
      explain: 'In A, inner-arm numbers smudge and left/right temple arms and hinge rivets are asymmetrical. B is real!',
    },
  },
  {
    aImg: '/missions/v54-a.jpg',
    bImg: '/missions/v54-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '마트 가격표',
      question: '둘 중 실제 마트 딸기 팩 가격표 사진은 어느 쪽일까요?',
      explain: 'B는 "STRAWBERR1ES"·"PACKEO"처럼 글자가 깨져 있고 바코드 세로줄이 휘어 번져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Grocery Label',
      question: 'Which supermarket strawberry price label photo is REAL?',
      explain: 'In B, sticker text reads "STRAWBERR1ES" / "PACKEO" and barcode lines warp/smudge. A is real!',
    },
  },
  {
    aImg: '/missions/v55-a.jpg',
    bImg: '/missions/v55-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '스피커 직거래',
      question: '둘 중 실제 중고 블루투스 스피커 사진은 어느 쪽일까요?',
      explain: 'A는 오른쪽 끝 패브릭 메쉬 직조가 찌그러져 있고 버튼 양각이 미세하게 비대칭입니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Speaker Listing',
      question: 'Which secondhand Bluetooth speaker photo is REAL?',
      explain: 'In A, the woven fabric grille pinches near the right cap and control buttons are asymmetrical. B is real!',
    },
  },
  {
    aImg: '/missions/v56-a.jpg',
    bImg: '/missions/v56-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '무인택배함',
      question: '둘 중 실제 아파트 무인택배함 키오스크 사진은 어느 쪽일까요?',
      explain: 'B는 화면 문구가 "P1CK UP"·"COOE"로 깨져 있고 오른쪽 사물함 문 틈새가 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Parcel Locker',
      question: 'Which apartment parcel locker kiosk photo is REAL?',
      explain: 'In B, screen text reads "P1CK UP" / "COOE" and right-column locker seams bend. A is real!',
    },
  },
  {
    aImg: '/missions/v57-a.jpg',
    bImg: '/missions/v57-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '빛·그림자 판별',
      question: '둘 중 실제 노을 공원 벤치 사진은 어느 쪽일까요?',
      explain: 'A는 커피컵과 책의 그림자 방향이 서로 다르고 벤치 나무 틈새가 아래로 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Lighting Check',
      question: 'Which sunset park bench photo is REAL?',
      explain: 'In A, coffee cup and book shadows point in conflicting directions and the bench slat seam bends. B is real!',
    },
  },
  {
    aImg: '/missions/v58-a.jpg',
    bImg: '/missions/v58-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '빨래방 패널',
      question: '둘 중 실제 코인 빨래방 세탁기 패널 사진은 어느 쪽일까요?',
      explain: 'B는 "HE4VY DUTY"·"35 M1N"·"INSFRT" 오탈자가 있고 패널 가로 틈새가 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Laundromat',
      question: 'Which laundromat washer panel photo is REAL?',
      explain: 'In B, labels read "HE4VY DUTY" / "35 M1N" / "INSFRT" and horizontal seams bend. A is real!',
    },
  },
  {
    aImg: '/missions/v59-a.jpg',
    bImg: '/missions/v59-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '가전 직거래',
      question: '둘 중 실제 중고 스테인리스 전기포트 사진은 어느 쪽일까요?',
      explain: 'A는 수위 창 눈금·숫자가 번지고 뚜껑 틈새와 손잡이 연결부가 비대칭입니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Electric Kettle',
      question: 'Which secondhand electric kettle photo is REAL?',
      explain: 'In A, water-level gauge digits smudge and the lid seam/handle mount look asymmetrical. B is real!',
    },
  },
  {
    aImg: '/missions/v60-a.jpg',
    bImg: '/missions/v60-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '버스 시간표',
      question: '둘 중 실제 버스 정류장 노선 시간표 사진은 어느 쪽일까요?',
      explain: 'B는 "WEEKOAY"·"07:4S" 오탈자가 있고 오른쪽 세로 프레임 막대가 안쪽으로 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Bus Timetable',
      question: 'Which bus stop timetable photo is REAL?',
      explain: 'In B, text reads "WEEKOAY" / "07:4S" and the right vertical frame bar bends inward. A is real!',
    },
  },
  {
    aImg: '/missions/v61-a.jpg',
    bImg: '/missions/v61-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '손가락·인증샷',
      question: '둘 중 실제 스마트폰을 든 손 사진은 어느 쪽일까요?',
      explain: 'A는 엄지손가락 마디가 비정상적으로 길고 손가락 구부러짐과 우측 상단 모서리가 어색합니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Hand Snapshot',
      question: 'Which hand holding a smartphone photo is REAL?',
      explain: 'In A, the thumb joint looks overly elongated with awkward finger curling and a warped bezel corner. B is real!',
    },
  },
  {
    aImg: '/missions/v62-a.jpg',
    bImg: '/missions/v62-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '시리얼 스티커',
      question: '둘 중 실제 제품 박스 시리얼 스티커 사진은 어느 쪽일까요?',
      explain: 'B는 "M0DEL"·"SER1AL"·"VIETNAN"처럼 글자가 깨져 있고 바코드 세로줄이 휘어 번져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Serial Sticker',
      question: 'Which product box serial sticker photo is REAL?',
      explain: 'In B, text reads "M0DEL" / "SER1AL" / "VIETNAN" and barcode lines warp/smudge. A is real!',
    },
  },
  {
    aImg: '/missions/v63-a.jpg',
    bImg: '/missions/v63-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '모니터 직거래',
      question: '둘 중 실제 중고 27인치 컴퓨터 모니터 사진은 어느 쪽일까요?',
      explain: 'A는 하단 베젤 가운데 전원 LED 부근 테두리가 아래로 미세하게 휘어 처져 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Used Monitor',
      question: 'Which secondhand 27-inch monitor photo is REAL?',
      explain: 'In A, the bottom monitor bezel subtly warps downward near the center power LED. B is real!',
    },
  },
  {
    aImg: '/missions/v64-a.jpg',
    bImg: '/missions/v64-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '엘리베이터 안내',
      question: '둘 중 실제 엘리베이터 안전검사 합격증 사진은 어느 쪽일까요?',
      explain: 'B는 "CAPAC1TY"·"VALIO THRU" 오탈자가 있고 액자 하단 가로 금속 프레임이 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Elevator Sign',
      question: 'Which elevator inspection certificate photo is REAL?',
      explain: 'In B, print reads "CAPAC1TY" / "VALIO THRU" and the bottom metal frame bar bends. A is real!',
    },
  },
  {
    aImg: '/missions/v65-a.jpg',
    bImg: '/missions/v65-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '캠핑의자 직거래',
      question: '둘 중 실제 중고 접이식 캠핑 의자 사진은 어느 쪽일까요?',
      explain: 'A는 X자 알루미늄 교차 다리 관절이 휘어 합쳐지고 컵홀더 테두리가 찌그러져 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Camping Chair',
      question: 'Which secondhand folding camping chair photo is REAL?',
      explain: 'In A, the X-frame tube curves awkwardly at the pivot joint and the cup-holder rim pinches. B is real!',
    },
  },
  {
    aImg: '/missions/v66-a.jpg',
    bImg: '/missions/v66-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '주유기 표시창',
      question: '둘 중 실제 주유소 주유기 가격 표시창 사진은 어느 쪽일까요?',
      explain: 'B는 "GALL0NS"·"PRICE/G4L" 오탈자가 있고 하단 스테인리스 베젤 가로 틈새가 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Gas Pump',
      question: 'Which gas pump digital display photo is REAL?',
      explain: 'In B, labels read "GALL0NS" / "PRICE/G4L" and the bottom horizontal bezel seam bends. A is real!',
    },
  },
  {
    aImg: '/missions/v67-a.jpg',
    bImg: '/missions/v67-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '충전기 직거래',
      question: '둘 중 실제 중고 65W GaN 충전기 사진은 어느 쪽일까요?',
      explain: 'A는 "65W GaM" 오탈자가 있고 USB-C 포트 구멍과 앞쪽 AC 플러그 단자가 비대칭으로 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'USB-C Charger',
      question: 'Which secondhand 65W GaN charger photo is REAL?',
      explain: 'In A, text reads "65W GaM" and USB-C port slots/AC prong look warped and asymmetrical. B is real!',
    },
  },
  {
    aImg: '/missions/v68-a.jpg',
    bImg: '/missions/v68-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '우편함 명패',
      question: '둘 중 실제 아파트 로비 우편함 사진은 어느 쪽일까요?',
      explain: 'B는 왼쪽 문 사이 가로 경계선이 휘어 있고 아래쪽 호수 명패와 열쇠구멍이 뭉개져 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Mailbox Grid',
      question: 'Which apartment mailbox cluster photo is REAL?',
      explain: 'In B, the horizontal grid seam between the left doors bends and the bottom-left plate/keyhole distort. A is real!',
    },
  },
  {
    aImg: '/missions/v69-a.jpg',
    bImg: '/missions/v69-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '스탠드 직거래',
      question: '둘 중 실제 중고 관절 스탠드 조명 사진은 어느 쪽일까요?',
      explain: 'A는 스탠드 팔꿈치 관절이 녹은 듯 비대칭이고 뒤쪽 책상 다리와 노트 모서리가 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Desk Lamp',
      question: 'Which secondhand swing-arm desk lamp photo is REAL?',
      explain: 'In A, the arm elbow hinge looks asymmetrical/melted and the desk leg/notebook edge bend. B is real!',
    },
  },
  {
    aImg: '/missions/v70-a.jpg',
    bImg: '/missions/v70-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '셀프 계산대',
      question: '둘 중 실제 마트 셀프 계산대 키오스크 사진은 어느 쪽일까요?',
      explain: 'B는 화면 문구가 "SC4N ITEM"으로 깨져 있고 스캐너 금속 테두리가 미세하게 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Self-Checkout',
      question: 'Which grocery self-checkout kiosk photo is REAL?',
      explain: 'In B, header text reads "SC4N ITEM" and the steel scanner bezel seams bend subtly. A is real!',
    },
  },
  {
    aImg: '/missions/v71-a.jpg',
    bImg: '/missions/v71-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '에어프라이어',
      question: '둘 중 실제 중고 디지털 에어프라이어 사진은 어느 쪽일까요?',
      explain: 'A는 LED 숫자와 프리셋 아이콘이 뭉개지고 바스켓 서랍 틈새·손잡이가 미세하게 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Air Fryer',
      question: 'Which secondhand digital air fryer photo is REAL?',
      explain: 'In A, LED digits/preset icons smudge and the basket drawer seam & handle warp slightly. B is real!',
    },
  },
  {
    aImg: '/missions/v72-a.jpg',
    bImg: '/missions/v72-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '출입문 키패드',
      question: '둘 중 실제 출입문 디지털 키패드 사진은 어느 쪽일까요?',
      explain: 'B는 스티커가 "ENTER P1N"·"H0URS"로 깨지고 5·8·9 버튼 각인과 금속 테두리가 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Entry Keypad',
      question: 'Which building entry PIN keypad photo is REAL?',
      explain: 'In B, text reads "ENTER P1N" / "H0URS", keys 5/8/9 smudge, and the right steel edge bends. A is real!',
    },
  },
  {
    aImg: '/missions/v73-a.jpg',
    bImg: '/missions/v73-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '청소기 직거래',
      question: '둘 중 실제 중고 무선 스틱 청소기 사진은 어느 쪽일까요?',
      explain: 'A는 투명 먼지통 내부 사이클론·걸쇠가 휘어 녹았고 옆 마룻바닥 틈새 선이 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Cordless Vacuum',
      question: 'Which secondhand cordless stick vacuum photo is REAL?',
      explain: 'In A, the internal dustbin cyclone/latch warps and a wood floorboard seam curves. B is real!',
    },
  },
  {
    aImg: '/missions/v74-a.jpg',
    bImg: '/missions/v74-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '혈압계 LCD',
      question: '둘 중 실제 가정용 디지털 혈압계 사진은 어느 쪽일까요?',
      explain: 'B는 버튼 글자가 "ST4RT/STOP"으로 깨져 있고 LCD 베젤 테두리가 미세하게 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'BP Monitor',
      question: 'Which digital blood pressure monitor photo is REAL?',
      explain: 'In B, button print reads "ST4RT/STOP" and the LCD bezel frame bends slightly. A is real!',
    },
  },
  {
    aImg: '/missions/v75-a.jpg',
    bImg: '/missions/v75-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '태블릿 직거래',
      question: '둘 중 실제 중고 태블릿 PC·펜슬 사진은 어느 쪽일까요?',
      explain: 'A는 알루미늄 모서리와 펜슬 축이 미세하게 휘고 전면 카메라·홈 버튼 정렬이 어긋나 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Used Tablet',
      question: 'Which secondhand tablet & stylus photo is REAL?',
      explain: 'In A, the aluminum edge & stylus shaft bow slightly and camera/home alignment is off-center. B is real!',
    },
  },
  {
    aImg: '/missions/v76-a.jpg',
    bImg: '/missions/v76-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '주차권 티켓',
      question: '둘 중 실제 차량 대시보드 주차권 티켓 사진은 어느 쪽일까요?',
      explain: 'B는 "ENTPY"·"G4TE 2" 오탈자가 있고 바코드 줄무늬와 숫자가 번져 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Parking Ticket',
      question: 'Which paper parking ticket photo is REAL?',
      explain: 'In B, text reads "ENTPY" / "G4TE 2" and barcode stripes/digits warp and smudge. A is real!',
    },
  },
  {
    aImg: '/missions/v77-a.jpg',
    bImg: '/missions/v77-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '보온병 직거래',
      question: '둘 중 실제 중고 스테인리스 보온병 사진은 어느 쪽일까요?',
      explain: 'A는 병 입구 나사산이 비대칭으로 휘어 있고 하단 "500ml" 각인이 번져 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Thermos Flask',
      question: 'Which secondhand insulated thermos photo is REAL?',
      explain: 'In A, neck screw-cap threads warp unevenly and the "500ml" base engraving smudges. B is real!',
    },
  },
  {
    aImg: '/missions/v78-a.jpg',
    bImg: '/missions/v78-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '세차장 안내판',
      question: '둘 중 실제 셀프 세차장 요금 안내판 사진은 어느 쪽일까요?',
      explain: 'B는 "4 M1N"·"QUARTFRS OR TOKFNS" 오탈자가 있고 하단 금속 테두리가 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Car Wash Sign',
      question: 'Which self-service car wash sign photo is REAL?',
      explain: 'In B, print reads "4 M1N" / "QUARTFRS OR TOKFNS" and the bottom metal frame bows. A is real!',
    },
  },
  {
    aImg: '/missions/v79-a.jpg',
    bImg: '/missions/v79-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '워치 직거래',
      question: '둘 중 실제 중고 원형 스마트워치 사진은 어느 쪽일까요?',
      explain: 'A는 실리콘 스트랩 구멍 간격이 불규칙하고 시계 러그와 측면 용두가 비대칭입니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Smartwatch',
      question: 'Which secondhand smartwatch photo is REAL?',
      explain: 'In A, strap buckle holes are unevenly spaced/pinched and lugs/crown look asymmetrical. B is real!',
    },
  },
  {
    aImg: '/missions/v80-a.jpg',
    bImg: '/missions/v80-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '와이파이 안내',
      question: '둘 중 실제 카페 카운터 와이파이 안내판 사진은 어느 쪽일까요?',
      explain: 'B는 "NETW0RK: 0AK_CAFF"·"P4SS" 오탈자가 있고 나무 받침대와 아크릴 상단이 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Cafe Wi-Fi',
      question: 'Which cafe Wi-Fi password sign photo is REAL?',
      explain: 'In B, text reads "NETW0RK: 0AK_CAFF" / "P4SS" and the wood base/acrylic top edge warp. A is real!',
    },
  },
  {
    aImg: '/missions/v81-a.jpg',
    bImg: '/missions/v81-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '마우스 직거래',
      question: '둘 중 실제 중고 무선 게이밍 마우스 사진은 어느 쪽일까요?',
      explain: 'A는 스크롤 휠 홈과 왼쪽 엄지 버튼이 녹은 듯 일그러지고 매트 테두리가 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Gaming Mouse',
      question: 'Which secondhand wireless gaming mouse photo is REAL?',
      explain: 'In A, scroll wheel grooves & thumb buttons look melted and the stitched mat border waves. B is real!',
    },
  },
  {
    aImg: '/missions/v82-a.jpg',
    bImg: '/missions/v82-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '분리수거 표지판',
      question: '둘 중 실제 분리수거 안내 표지판 사진은 어느 쪽일까요?',
      explain: 'B는 "PLAST1C", "CARDBQARD", "F0OD WASTF"처럼 철자가 깨지고 오른쪽 금속 테두리가 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Recycling Sign',
      question: 'Which recycling sign photo is REAL?',
      explain: 'In B, text mutates into "PLAST1C", "CARDBQARD", "F0OD WASTF" and the right metal edge bends. A is real!',
    },
  },
  {
    aImg: '/missions/v83-a.jpg',
    bImg: '/missions/v83-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '기타 직거래',
      question: '둘 중 실제 중고 어쿠스틱 기타 사진은 어느 쪽일까요?',
      explain: 'A는 2·3번 현이 새들 위에서 붙어 뭉개지려 하고 브리지 핀과 사운드홀 곡선이 어긋나 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Acoustic Guitar',
      question: 'Which secondhand acoustic guitar photo is REAL?',
      explain: 'In A, the 2nd & 3rd strings drift together near the saddle and bridge pins/rosette warp. B is real!',
    },
  },
  {
    aImg: '/missions/v84-a.jpg',
    bImg: '/missions/v84-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '영양성분표',
      question: '둘 중 실제 시리얼 영양성분표 라벨 사진은 어느 쪽일까요?',
      explain: 'B는 "SERV1NG", "SOD1UM"처럼 글자가 숫자로 바뀌고 구분선이 살짝 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Nutrition Label',
      question: 'Which cereal box nutrition label photo is REAL?',
      explain: 'In B, text mutates into "SERV1NG" & "SOD1UM" and the black divider line bends. A is real!',
    },
  },
  {
    aImg: '/missions/v85-a.jpg',
    bImg: '/missions/v85-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '벨트 직거래',
      question: '둘 중 실제 중고 가죽 벨트 사진은 어느 쪽일까요?',
      explain: 'A는 벨트 구멍 간격이 고르지 않고 버클 모서리·핀·스티치가 미세하게 어긋나 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Leather Belt',
      question: 'Which secondhand leather belt photo is REAL?',
      explain: 'In A, belt holes are uneven/oval and the buckle corner, prong, and stitching warp slightly. B is real!',
    },
  },
  {
    aImg: '/missions/v86-a.jpg',
    bImg: '/missions/v86-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '무인택배함',
      question: '둘 중 실제 아파트 무인택배함 안내문 사진은 어느 쪽일까요?',
      explain: 'B는 "PARCE1 LOCKER", "ENTFR P1N"처럼 글자가 깨지고 스티커 하단 직선이 위로 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Parcel Locker',
      question: 'Which apartment parcel locker sign photo is REAL?',
      explain: 'In B, text mutates into "PARCE1 LOCKER" & "ENTFR P1N" and the bottom sticker edge waves. A is real!',
    },
  },
  {
    aImg: '/missions/v87-a.jpg',
    bImg: '/missions/v87-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '키보드 직거래',
      question: '둘 중 실제 중고 기계식 키보드 사진은 어느 쪽일까요?',
      explain: 'A는 BACKSPACE 등 키캡 각인이 뭉개지고 우측 키 간격과 펠트 매트 테두리가 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Mech Keyboard',
      question: 'Which secondhand mechanical keyboard photo is REAL?',
      explain: 'In A, keycap legends melt and right-side key spacing & the felt desk mat edge warp. B is real!',
    },
  },
  {
    aImg: '/missions/v88-a.jpg',
    bImg: '/missions/v88-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '카페 메뉴판',
      question: '둘 중 실제 카페 알레르기·가격 메뉴판 사진은 어느 쪽일까요?',
      explain: 'B는 "ESPR3SSO", "M1LK / S0Y"처럼 글자가 숫자로 바뀌고 하단 흰 구분선이 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Cafe Menu',
      question: 'Which cafe allergen menu board photo is REAL?',
      explain: 'In B, text mutates into "ESPR3SSO" & "M1LK / S0Y" and the lower white divider waves. A is real!',
    },
  },
  {
    aImg: '/missions/v89-a.jpg',
    bImg: '/missions/v89-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '자전거 휠·브레이크',
      question: '둘 중 실제 중고 자전거 디스크 브레이크 사진은 어느 쪽일까요?',
      explain: 'A는 스포크가 허브 근처에서 휘어 겹치고 로터 구멍과 림 곡선이 비대칭입니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Bike Disc Brake',
      question: 'Which secondhand bicycle disc brake photo is REAL?',
      explain: 'In A, steel spokes curve/merge near the hub and the rotor holes & rim curve warp. B is real!',
    },
  },
  {
    aImg: '/missions/v90-a.jpg',
    bImg: '/missions/v90-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '약국 안내판',
      question: '둘 중 실제 약국 처방전 수령 안내판 사진은 어느 쪽일까요?',
      explain: 'B는 "PRESCR1PTION", "WAIT F0R NAME"처럼 글자가 숫자로 바뀌고 청록색 구분선·하단이 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Pharmacy Sign',
      question: 'Which pharmacy prescription pickup sign photo is REAL?',
      explain: 'In B, text mutates into "PRESCR1PTION" & "WAIT F0R NAME" and the teal divider & base wave. A is real!',
    },
  },
  {
    aImg: '/missions/v91-a.jpg',
    bImg: '/missions/v91-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '포터필터 직거래',
      question: '둘 중 실제 중고 에스프레소 포터필터·탬퍼 사진은 어느 쪽일까요?',
      explain: 'A는 바스켓 테두리·잠금 귀가 비대칭이고 탬퍼 하단·리넨 수건 앞선이 휘어 있습니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Espresso Gear',
      question: 'Which secondhand espresso portafilter & tamper photo is REAL?',
      explain: 'In A, the basket rim & locking ears are asymmetrical and the tamper edge & towel wave. B is real!',
    },
  },
  {
    aImg: '/missions/v92-a.jpg',
    bImg: '/missions/v92-b.jpg',
    human: 'A' as const,
    ko: {
      tag: '호텔 키카드함',
      question: '둘 중 실제 호텔 체크아웃 키카드 반납함 사진은 어느 쪽일까요?',
      explain: 'B는 "EXPR3SS", "KEYC4RD" 오탈자와 함께 투입구·명판 하단 직선이 휘어 있습니다. 실제 사진은 A입니다!',
    },
    en: {
      tag: 'Hotel Keycard Box',
      question: 'Which hotel express check-out keycard box photo is REAL?',
      explain: 'In B, text mutates into "EXPR3SS" & "KEYC4RD" and the slot & nameplate bottom wave. A is real!',
    },
  },
  {
    aImg: '/missions/v93-a.jpg',
    bImg: '/missions/v93-b.jpg',
    human: 'B' as const,
    ko: {
      tag: '카메라 렌즈 직거래',
      question: '둘 중 실제 중고 50mm 단렌즈 직거래 사진은 어느 쪽일까요?',
      explain: 'A는 경통 표기가 "S0mm 1:1.8"처럼 뭉개지고 초점링 홈·렌즈 캡 테두리가 비대칭입니다. 실제 사진은 B입니다!',
    },
    en: {
      tag: 'Camera Lens',
      question: 'Which secondhand 50mm camera lens photo is REAL?',
      explain: 'In A, barrel text melts into "S0mm 1:1.8" and focus ring grooves & the lens cap rim warp. B is real!',
    },
  },
] as const;

function TeaserQuizCard({
  lang,
  hub,
  onStartFull,
}: {
  lang: 'ko' | 'en';
  hub: (typeof HOME_HUB_TEXT)['ko'];
  onStartFull: () => void;
}) {
  const en = lang === 'en';
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<'A' | 'B' | null>(null);
  const [zoomImg, setZoomImg] = useState<{ src: string; side: 'A' | 'B' } | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('verilens_teaser_idx');
      const next = raw === null ? 0 : (Number(raw) + 1) % PHOTO_TEASERS.length;
      const safe = Number.isFinite(next) ? next : 0;
      setIdx(safe);
      window.localStorage.setItem('verilens_teaser_idx', String(safe));
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const item = PHOTO_TEASERS[idx % PHOTO_TEASERS.length];
  const copy = item[lang];
  const correct = picked === item.human;

  const nextTeaser = () => {
    setPicked(null);
    setIdx((prev) => {
      const next = (prev + 1) % PHOTO_TEASERS.length;
      try {
        window.localStorage.setItem('verilens_teaser_idx', String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  return (
    <section className="card space-y-2 rounded-3xl border border-slate-200/80 bg-white p-3 shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="chip shrink-0 bg-brand text-white">
            <Sparkles className="h-3.5 w-3.5" />
            {hub.photoBadge}
          </span>
          <span className="truncate rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
            #{copy.tag}
          </span>
        </div>
        <button
          type="button"
          onClick={nextTeaser}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100"
        >
          <RotateCw className="h-3 w-3" />
          {hub.nextPhoto}
        </button>
      </div>

      <p className="text-[14px] font-extrabold leading-snug text-slate-900">{copy.question}</p>

      <div className="relative grid grid-cols-2 gap-2.5">
        {(['A', 'B'] as const).map((side) => {
          const src = side === 'A' ? item.aImg : item.bImg;
          const isPick = picked === side;
          const isHuman = side === item.human;
          return (
            <button
              key={`${idx}-${side}`}
              type="button"
              disabled={picked !== null}
              onClick={() => setPicked(side)}
              className={clsx(
                'relative overflow-hidden rounded-2xl border-2 bg-slate-100 text-left transition',
                picked === null
                  ? 'border-slate-200 hover:border-brand/60 active:scale-[0.98]'
                  : isHuman
                    ? 'border-emerald-500 ring-2 ring-emerald-200'
                    : isPick
                      ? 'border-rose-400 ring-2 ring-rose-200'
                      : 'border-slate-100 opacity-60',
              )}
            >
              <span
                className={clsx(
                  'absolute left-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-black shadow',
                  picked !== null && isHuman
                    ? 'bg-emerald-600 text-white'
                    : isPick
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-900/80 text-white',
                )}
              >
                {side}
              </span>
              <span
                role="button"
                tabIndex={0}
                aria-label={en ? `Zoom ${side}` : `${side} 확대 보기`}
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomImg({ src, side });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    setZoomImg({ src, side });
                  }
                }}
                className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white shadow backdrop-blur-sm transition hover:bg-slate-900"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Sample ${side}`} draggable={false} className="aspect-[16/10] w-full select-none object-cover" />
            </button>
          );
        })}

        <span className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-slate-900 text-[10px] font-black text-white shadow">
          VS
        </span>
      </div>

      {zoomImg && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomImg(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setZoomImg(null)}
            aria-label={en ? 'Close zoom' : '확대 닫기'}
            className="mb-3 self-end rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomImg.src}
            alt={`Zoomed ${zoomImg.side}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[78vh] w-full max-w-md rounded-2xl object-contain shadow-2xl"
          />
          <p className="mt-3 text-xs font-medium text-slate-300">
            {en ? `Photo ${zoomImg.side} · Tap outside to close` : `사진 ${zoomImg.side} · 바깥 영역을 누르면 닫힙니다`}
          </p>
        </div>
      )}

      {picked !== null && (
        <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
          <p className={clsx('text-xs font-extrabold', correct ? 'text-human-dark' : 'text-rose-600')}>
            {correct
              ? en
                ? 'Spot on! Sharp human eye!'
                : '정답입니다! 날카로운 눈썰미예요!'
              : en
                ? `Tricky AI! The real photo was ${item.human}.`
                : `아쉽네요! 실제 사진은 ${item.human}였어요.`}
          </p>
          <p className="text-xs leading-relaxed text-slate-600">{copy.explain}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={nextTeaser} className="btn-outline py-2.5 text-xs font-bold">
              <RotateCw className="h-3.5 w-3.5" />
              {hub.tryAnother}
            </button>
            <button type="button" onClick={onStartFull} className="btn-primary py-2.5 text-xs font-bold">
              <ScanFace className="h-3.5 w-3.5" />
              {hub.fullGame}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function YesterdayRecapCard({
  recap,
  hub,
}: {
  recap: NonNullable<HomeOverviewResponse['yesterdayRecap']>;
  hub: (typeof HOME_HUB_TEXT)['ko'];
}) {
  const [picked, setPicked] = useState<'A' | 'B' | null>(null);
  const answer = recap.humanSide ?? 'A';
  const correct = picked === answer;
  const hasChoices = Boolean(recap.aText && recap.bText);

  return (
    <section className="card space-y-2.5 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
      <div className="flex items-center justify-between gap-2">
        <span className="chip shrink-0 whitespace-nowrap border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700">
          {hub.yesterdayTrap(recap.fooledPercent)}
        </span>
        {recap.sourceLabel && (
          <span className="truncate whitespace-nowrap text-xs font-semibold text-slate-500">{recap.sourceLabel}</span>
        )}
      </div>

      <p className="text-[15px] font-extrabold text-slate-900">{recap.prompt}</p>

      {hasChoices && (
        <div className="grid gap-2">
          {(['A', 'B'] as const).map((side) => {
            const body = side === 'A' ? recap.aText : recap.bText;
            const isPick = picked === side;
            const isHuman = side === answer;
            return (
              <button
                key={side}
                type="button"
                disabled={picked !== null}
                onClick={() => setPicked(side)}
                className={clsx(
                  'flex items-start gap-2.5 rounded-2xl border-2 p-3 text-left text-[13px] leading-relaxed transition',
                  picked === null
                    ? 'border-slate-200 bg-white hover:border-brand/50 active:scale-[0.99]'
                    : isHuman
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                      : isPick
                        ? 'border-rose-300 bg-rose-50 text-rose-900'
                        : 'border-slate-100 bg-slate-50 text-slate-400',
                )}
              >
                <span
                  className={clsx(
                    'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black',
                    picked !== null && isHuman
                      ? 'bg-emerald-600 text-white'
                      : isPick
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-900 text-white',
                  )}
                >
                  {side}
                </span>
                <span>{body}</span>
              </button>
            );
          })}
        </div>
      )}

      {picked !== null && (
        <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <p className={clsx('text-xs font-extrabold', correct ? 'text-human-dark' : 'text-rose-600')}>
            {correct ? hub.yesterdayWin : hub.yesterdayLose(answer)}
          </p>
          {recap.aiTell && (
            <p className="text-[13px] leading-relaxed text-slate-700">
              <b className="text-brand">{hub.aiTellLabel}</b>
              {recap.aiTell}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
