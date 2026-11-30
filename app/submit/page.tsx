'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  History,
  ImagePlus,
  Image as ImageIcon,
  Loader2,
  Lock,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import clsx from 'clsx';
import type { DraftResponse, MissionKind, MissionMode, MyMissionItem, PaymentCompleteResponse } from '@/types';
import { translatePromptToEn, translatePromptToKo } from '@/data/missions.en';
import { useApp } from '@/components/AppProvider';
import { LoginPanel } from '@/components/LoginPanel';
import { api } from '@/lib/apiClient';
import { GAME, WALLET } from '@/lib/constants';
import { errorMessage, formatDateTime } from '@/lib/format';
import { ACCEPTED_IMAGE_TYPES, compressImage } from '@/lib/image';
import { paySubmissionFee } from '@/lib/piSdk';

const SUBMIT_TEMPLATES = [
  {
    id: 'smishing',
    featured: true,
    icon: '🚨',
    ko: '스미싱 · 사기 문자',
    en: 'Smishing / Scam',
    subKo: '의심 문자 · 링크 판별',
    subEn: 'Check 1 suspicious text',
    mode: 'single' as const,
    kind: 'text' as const,
    srcKo: 'SNS 게시글',
    srcEn: 'Social Post',
    promptKo: '이 문자/메시지, 실제 안내일까요 스미싱 사기일까요?',
    promptEn: 'Is this message a real notice or an AI/phishing scam?',
  },
  {
    id: 'listing',
    featured: true,
    icon: '📸',
    ko: '중고매물 · 사진',
    en: 'Listing Photo',
    subKo: '합성·도용 사진 판별',
    subEn: 'Check 1 photo',
    mode: 'single' as const,
    kind: 'image' as const,
    srcKo: '',
    srcEn: '',
    promptKo: '이 매물 사진, 실제 촬영본일까요 AI 합성일까요?',
    promptEn: 'Is this listing photo real or AI-manipulated?',
  },
  {
    id: 'review',
    featured: true,
    icon: '⭐',
    ko: '가짜 리뷰 판별',
    en: 'Fake Review',
    subKo: '실제 후기 vs AI 조작',
    subEn: 'Real buyer vs AI',
    mode: 'single' as const,
    kind: 'text' as const,
    srcKo: '쇼핑몰 상품평',
    srcEn: 'Product Review',
    promptKo: '실제 구매자 후기일까요, AI 생성 리뷰일까요?',
    promptEn: 'Is this a real buyer review or AI-generated?',
  },
  {
    id: 'tone',
    featured: true,
    icon: '✍️',
    ko: 'A/B 비교 테스트',
    en: 'A/B Compare',
    subKo: '둘 중 더 자연스러운 것',
    subEn: 'Compare 2 versions',
    mode: 'compare' as const,
    kind: 'text' as const,
    srcKo: '커뮤니티 답변',
    srcEn: 'Forum Reply',
    promptKo: '어느 쪽이 실제 사람이 직접 쓴 글일까요?',
    promptEn: 'Which one reads like a real human wrote it?',
  },
  {
    id: 'realestate',
    featured: false,
    icon: '🏠',
    ko: '원룸 · 허위매물',
    en: 'Rental / Room',
    subKo: '집 사진 실사 검증',
    subEn: 'Verify room photo',
    mode: 'single' as const,
    kind: 'image' as const,
    srcKo: '',
    srcEn: '',
    promptKo: '이 원룸/부동산 사진, 실제 집일까요 보정·AI 이미지일까요?',
    promptEn: 'Is this rental room photo real or AI-edited?',
  },
  {
    id: 'job',
    featured: false,
    icon: '💼',
    ko: '알바 · 부업 · 투자',
    en: 'Job / Investment',
    subKo: '고수익 유도글 판별',
    subEn: 'Check offer message',
    mode: 'single' as const,
    kind: 'text' as const,
    srcKo: '커뮤니티 답변',
    srcEn: 'Forum Reply',
    promptKo: '이 알바/부업/투자 안내글, 정상 공고일까요 사기·AI 문구일까요?',
    promptEn: 'Is this job/investment offer genuine or an AI scam?',
  },
  {
    id: 'social',
    featured: false,
    icon: '🎭',
    ko: 'SNS · 프로필 글',
    en: 'SNS / Bio Check',
    subKo: '사칭 계정·감성글 판별',
    subEn: 'Check bio or post',
    mode: 'single' as const,
    kind: 'text' as const,
    srcKo: 'SNS 게시글',
    srcEn: 'Social Post',
    promptKo: '이 SNS 글/프로필 소개, 실제 사람이 쓴 것일까요 AI일까요?',
    promptEn: 'Was this social post/bio written by a real human or AI?',
  },
  {
    id: 'shop',
    featured: false,
    icon: '🛍️',
    ko: '쇼핑몰 상품컷',
    en: 'Product Photo',
    subKo: '실물 촬영 vs AI 컷',
    subEn: 'Real item vs AI cut',
    mode: 'single' as const,
    kind: 'image' as const,
    srcKo: '',
    srcEn: '',
    promptKo: '이 상품 사진, 실제 촬영본일까요 AI 생성 이미지일까요?',
    promptEn: 'Is this product photo an actual shot or AI-generated?',
  },
] as const;

type Stage = 'creating' | 'approving' | 'signing' | 'completing';

const STAGE_LABEL: Record<'ko' | 'en', Record<Stage | 'draft', string>> = {
  ko: {
    draft: '문항 저장 중…',
    creating: '결제 생성 중…',
    approving: '서버 결제 승인 중…',
    signing: '지갑 서명 대기 중…',
    completing: '블록체인 완료 확인 중…',
  },
  en: {
    draft: 'Saving item…',
    creating: 'Creating payment…',
    approving: 'Approving payment…',
    signing: 'Waiting for wallet signature…',
    completing: 'Confirming on blockchain…',
  },
};

const TEXT_MIN = 10;
const TEXT_MAX = 600;

const PROMPT_PRESETS: Record<'ko' | 'en', Record<MissionMode, Record<MissionKind, readonly string[]>>> = {
  ko: {
    single: {
      text: [
        '이 글은 실제 사람이 썼을까요, AI가 썼을까요?',
        '실제 구매자 후기일까요, AI 생성 리뷰일까요?',
        '이 글에서 AI 특유의 부자연스러움이 느껴지나요?',
      ],
      image: [
        '이 이미지는 실제 원본일까요, AI 생성물일까요?',
        '실제 카메라 촬영 사진일까요, 합성 이미지일까요?',
      ],
    },
    compare: {
      text: [
        '어느 쪽이 실제 사람이 직접 쓴 글일까요?',
        '실제 경험에 기반한 후기는 어느 쪽인가요?',
        'AI가 지어내지 않은 자연스러운 글은?',
      ],
      image: [
        '어느 쪽이 AI가 만들지 않은 원본 장면일까요?',
        '실제 카메라로 찍은 사진은 어느 쪽인가요?',
        '합성 흔적이 없는 자연스러운 이미지는?',
      ],
    },
  },
  en: {
    single: {
      text: [
        'Was this written by a real human or AI?',
        'Is this a genuine buyer review or AI-generated?',
        'Do you notice unnatural AI phrasing here?',
      ],
      image: [
        'Is this an authentic photo or AI-generated?',
        'Real camera shot or synthetic image?',
      ],
    },
    compare: {
      text: [
        'Which one was written by a real human?',
        'Which review reflects real-world experience?',
        'Which text sounds naturally human-written?',
      ],
      image: [
        'Which scene is an authentic unedited photo?',
        'Which image was captured by a real camera?',
        'Which image looks free of AI artifacts?',
      ],
    },
  },
};

const SOURCE_PRESETS: Record<'ko' | 'en', readonly string[]> = {
  ko: ['뉴스 기사', '배달앱 리뷰', '쇼핑몰 상품평', 'SNS 게시글', '커뮤니티 답변', '카페/식당 후기'],
  en: ['News Article', 'Delivery Review', 'Product Review', 'Social Post', 'Forum Reply', 'Cafe Review'],
};

interface TextSampleItem {
  single: { prompt: string; a: string };
  compare: { prompt: string; a: string; b: string };
}

const TEXT_SAMPLES_BY_SOURCE: Record<'ko' | 'en', Record<string, TextSampleItem>> = {
  ko: {
    '뉴스 기사': {
      single: {
        prompt: '실제 기자가 쓴 기사일까요, AI 생성 기사일까요?',
        a: '21일 오전 7시 40분께 경기도의 한 아파트 지하 2층 주차장에서 불이 나 차량 3대가 타고 주민 20여 명이 대피했다. 소방당국은 장비 18대와 인력 52명을 투입해 약 40분 만에 불을 껐다.',
      },
      compare: {
        prompt: '어느 쪽이 실제 사람이 직접 쓴 기사일까요?',
        a: '서울의 한 전통시장 상인회는 이달부터 지역화폐로 결제하면 5%를 추가 할인해 주는 행사를 연다고 20일 밝혔다. 행사는 12월 31일까지이며 1인당 월 10만 원 한도다.',
        b: '최근 지역 경제 활성화를 위한 다양한 노력이 이어지면서 소상공인들에게 큰 힘이 되고 있습니다. 전문가들은 이번 정책이 소비 진작에 긍정적인 영향을 미칠 것으로 기대하고 있습니다.',
      },
    },
    '배달앱 리뷰': {
      single: {
        prompt: '실제 주문자가 남긴 배달 리뷰일까요, AI 생성 리뷰일까요?',
        a: '비 와서 15분 늦긴 했는데 기사님이 죄송하다고 먼저 연락 주셔서 괜찮았어요. 탕수육 소스는 부먹으로 왔는데 다행히 눅눅하진 않네요. 단무지 하나 더 넣어주셔서 감사!',
      },
      compare: {
        prompt: '어느 쪽이 실제 사람이 직접 쓴 글일까요?',
        a: '김치찌개 국물이 진해서 밥 두 공기 뚝딱했어요. 다만 계란말이가 조금 식어서 온 건 아쉽네요. 다음엔 매장 가서 먹어보려고요.',
        b: '신선한 재료와 정성스러운 조리가 어우러져 최고의 맛을 선사합니다. 깔끔한 포장과 신속한 배달 서비스까지 완벽한 만족감을 경험하실 수 있습니다.',
      },
    },
    '쇼핑몰 상품평': {
      single: {
        prompt: '실제 구매자 후기일까요, AI 생성 리뷰일까요?',
        a: '비 오는 날 출근길에 처음 신어봤는데 발목 뒤꿈치가 살짝 쓸리긴 해도 방수는 확실히 되네요. 다만 바닥이 생각보다 미끄러워서 지하철 계단 내려갈 땐 조심해야 할 듯합니다.',
      },
      compare: {
        prompt: '어느 쪽이 실제 사람이 직접 쓴 글일까요?',
        a: '왼쪽만 가끔 끊겨요. 출근길 지하철 환승할 때 특히 심함. 배터리는 5시간 좀 넘게 가고 케이스 뚜껑이 헐렁해서 주머니에서 두 번 열렸어요.',
        b: '뛰어난 음질과 편안한 착용감을 제공하는 제품입니다. 노이즈 캔슬링 성능 또한 기대 이상이었으며, 전반적으로 가격 대비 훌륭한 선택이라고 생각합니다.',
      },
    },
    'SNS 게시글': {
      single: {
        prompt: '실제 사람이 올린 SNS 글일까요, AI 생성 글일까요?',
        a: '엄마 생신이라 아침에 미역국 끓였는데 국간장을 콸콸 부어버려서 물 두 컵 더 부음... 냄비 넘치기 직전ㅋㅋ 그래도 엄마는 맛있다고 두 그릇 드심 ㅠ',
      },
      compare: {
        prompt: '어느 쪽이 실제 사람이 직접 쓴 글일까요?',
        a: '렌트카 반납 시간 착각해서 공항까지 20분 만에 밟음... 귤 한 박스 들고 비행기 탔다가 팔 빠질 뻔했어요 ㅋㅋ',
        b: '제주도 여행은 정말 환상적이었습니다! 아름다운 자연경관과 맛있는 음식까지 모든 것이 완벽한 힐링의 시간이었어요. ✨🌊 #제주 #여행스타그램',
      },
    },
    '커뮤니티 답변': {
      single: {
        prompt: '실제 경험자가 남긴 댓글일까요, AI 생성 답변일까요?',
        a: '저도 똑같은 증상이었는데 공유기 껐다 켜도 안 되다가 랜선 바꾸니까 바로 해결됐어요. 오래된 선 보니까 CAT.5 적혀있더라고요. 기가 인터넷이면 선부터 확인해 보세요.',
      },
      compare: {
        prompt: '어느 쪽이 실제 사람이 직접 쓴 글일까요?',
        a: '저희 집 고양이도 사료 안 먹어서 병원 갔더니 치아 염증이었어요. 이틀 넘게 안 먹으면 무조건 병원 가세요. 저는 하루 더 기다렸다가 후회함.',
        b: '고양이가 사료를 먹지 않는 데에는 스트레스, 건강 문제 등 다양한 원인이 있을 수 있습니다. 증상이 지속된다면 수의사와 상담하는 것을 권장합니다.',
      },
    },
    '카페/식당 후기': {
      single: {
        prompt: '실제 방문객 후기일까요, AI 생성 리뷰일까요?',
        a: '주차장 입구가 골목 안쪽이라 내비가 두 번이나 빙 돌렸어요. 커피는 산미 좋아하시면 괜찮고 아니면 비추. 2층 창가 자리엔 콘센트가 없으니 참고하세요.',
      },
      compare: {
        prompt: '어느 쪽이 실제 사람이 직접 쓴 글일까요?',
        a: '웨이팅 40분 했는데 국물은 솔직히 좀 짰음. 근데 수육이 미쳤어요 ㅋㅋ 비계 싫어하는 저도 다 먹음. 주차는 포기하세요.',
        b: '세련된 인테리어와 아늑한 분위기가 돋보이는 공간입니다. 정성 가득한 메뉴와 친절한 응대 덕분에 잊지 못할 시간을 보냈습니다. 강력 추천해요!',
      },
    },
  },
  en: {
    'News Article': {
      single: {
        prompt: 'Was this news report written by a real journalist or AI?',
        a: 'Around 7:40 a.m. on the 21st, a fire broke out in the B2 underground parking lot of an apartment complex, damaging 3 cars and forcing 20 residents to evacuate. Firefighters extinguished it in 40 minutes.',
      },
      compare: {
        prompt: 'Which one was written by a real human?',
        a: 'A local market association announced on the 20th a 5% extra discount for local-currency payments through December 31, capped at $75 per person each month.',
        b: 'Recent efforts to revitalize the local economy are gaining momentum. Experts anticipate this initiative will have a positive impact on consumer sentiment and small businesses.',
      },
    },
    'Delivery Review': {
      single: {
        prompt: 'Is this a real delivery review or AI-generated?',
        a: 'Arrived 15 minutes late in the rain, though the driver texted ahead to apologize so it was totally fine. Sauce came already poured on, luckily the pork stayed crispy. Thanks for the extra pickles!',
      },
      compare: {
        prompt: 'Which one was written by a real human?',
        a: 'Broth was rich enough that I finished two bowls of rice. The rolled omelet arrived a little lukewarm, which was a minor letdown, so I will dine in next time.',
        b: 'Fresh ingredients and meticulous preparation combine to deliver an extraordinary culinary experience. Clean packaging and prompt delivery ensure complete satisfaction.',
      },
    },
    'Product Review': {
      single: {
        prompt: 'Is this a real buyer review or AI-generated?',
        a: 'Wore these on my rainy commute today—waterproofing held up great, though the heel rubbed a bit on the first mile. Watch out on wet subway stairs since the sole feels slightly slick.',
      },
      compare: {
        prompt: 'Which one was written by a real human?',
        a: 'Left bud drops out occasionally when transferring at rush-hour subway stations. Battery lasts a bit over 5 hours and the case lid popped open in my pocket twice.',
        b: 'These earbuds offer excellent sound quality and a comfortable fit. The noise-canceling performance also exceeded expectations, making it a great value choice overall.',
      },
    },
    'Social Post': {
      single: {
        prompt: 'Is this a real social post or AI-generated?',
        a: "Made seaweed soup this morning for mom's birthday and dumped way too much soy sauce in while tasting... pot almost overflowed lol. Mom still had two bowls tho!",
      },
      compare: {
        prompt: 'Which one was written by a real human?',
        a: 'Misread the rental car return time and floored it to the airport in 20 mins... nearly threw my arm out carrying a whole box of tangerines onto the plane lol.',
        b: 'This trip was truly unforgettable! From breathtaking scenery to amazing food, every single moment felt like pure healing. ✨🌊 #Travel #Memories',
      },
    },
    'Forum Reply': {
      single: {
        prompt: 'Is this a real forum reply or AI-generated?',
        a: 'Had the exact same issue—rebooting did nothing, swapping the ethernet cable fixed it instantly. Checked my old cable and it said CAT.5 on it. Check your cable first on gigabit plans.',
      },
      compare: {
        prompt: 'Which one was written by a real human?',
        a: 'My cat stopped eating too and it turned out to be a tooth infection. If it goes past two days, go straight to the vet—I waited an extra day and regretted it.',
        b: 'There can be several reasons a cat refuses food, including stress or underlying health issues. If the symptom persists, consulting a veterinarian is strongly recommended.',
      },
    },
    'Cafe Review': {
      single: {
        prompt: 'Is this a real cafe review or AI-generated?',
        a: 'Parking entrance is tucked in a back alley—GPS looped me twice. Coffee is nice if you like bright acidity, skip if not. No power outlets by the 2nd floor window seats.',
      },
      compare: {
        prompt: 'Which one was written by a real human?',
        a: 'Waited 40 mins and honestly the broth was a bit salty. Pork slices were insane though lol, ate every piece. Just forget about parking here.',
        b: 'A cozy space boasting stylish interior design and wonderful ambiance. Thanks to the heartfelt menu and attentive staff, we had an unforgettable time. Highly recommended!',
      },
    },
  },
};

const DEFAULT_SOURCE_KEY: Record<'ko' | 'en', string> = {
  ko: '쇼핑몰 상품평',
  en: 'Product Review',
};

/** 두 텍스트의 유사도 (0~1, 2글자 바이그램 Jaccard) */
function textSimilarity(a: string, b: string): number {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');
  const s1 = norm(a);
  const s2 = norm(b);
  if (s1.length < 4 || s2.length < 4) return 0;
  const bigrams = (s: string) => {
    const set = new Set<string>();
    for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
    return set;
  };
  const b1 = bigrams(s1);
  const b2 = bigrams(s2);
  let inter = 0;
  b1.forEach((g) => {
    if (b2.has(g)) inter++;
  });
  return inter / (b1.size + b2.size - inter);
}

export default function SubmitPage() {
  const { ready, profile, paymentsMode, refresh, lang } = useApp();
  const en = lang === 'en';

  const [submitTier, setSubmitTier] = useState<'paid' | 'community'>('paid');
  const [mode, setMode] = useState<MissionMode>('single');
  const [kind, setKind] = useState<MissionKind>('text');
  const [prompt, setPrompt] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [contextNote, setContextNote] = useState('');
  const [minTier, setMinTier] = useState<'all' | 'gold'>('all');
  const [publicAlert, setPublicAlert] = useState(true);
  const [showOptions, setShowOptions] = useState(false);
  const [activeTpl, setActiveTpl] = useState<string>('smishing');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [textA, setTextA] = useState('');
  const [textB, setTextB] = useState('');
  const [imageA, setImageA] = useState<string | null>(null);
  const [imageB, setImageB] = useState<string | null>(null);
  const [rightsAgreed, setRightsAgreed] = useState(false);

  /** 결제 실패/취소 시 같은 draft 로 재시도 (내용이 바뀌면 초기화) */
  const [draftId, setDraftId] = useState<string | null>(null);
  const [busy, setBusy] = useState<Stage | 'draft' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<PaymentCompleteResponse | null>(null);
  const [mine, setMine] = useState<MyMissionItem[] | null>(null);

  const loadMine = useCallback(async () => {
    try {
      setMine(await api<MyMissionItem[]>('/api/missions/mine'));
    } catch {
      setMine([]);
    }
  }, []);

  useEffect(() => {
    if (profile) void loadMine();
  }, [profile, loadMine]);

  // 홈/결과 화면의 "하루 1회 무료 출제" 또는 원클릭 칩(?tpl=)으로 들어오면 자동 세팅
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tier') === 'free') setSubmitTier('community');
    const tplId = params.get('tpl');
    const matched = tplId ? SUBMIT_TEMPLATES.find((x) => x.id === tplId) : undefined;
    if (matched) {
      setActiveTpl(matched.id);
      setMode(matched.mode);
      setKind(matched.kind);
      setSourceLabel(en ? matched.srcEn : matched.srcKo);
      setPrompt(en ? matched.promptEn : matched.promptKo);
    }
    const prefillText = params.get('text')?.trim();
    if (prefillText) {
      setKind('text');
      setTextA(prefillText.slice(0, TEXT_MAX));
    }
  }, [en]);

  const touch = () => {
    setDraftId(null);
    setError(null);
  };

  const fillSample = () => {
    const locale = en ? 'en' : 'ko';
    const pool = TEXT_SAMPLES_BY_SOURCE[locale];
    const trimmed = sourceLabel.trim();
    const resolvedKey = trimmed && trimmed in pool ? trimmed : DEFAULT_SOURCE_KEY[locale];
    const sample = pool[resolvedKey][mode];
    setPrompt(sample.prompt);
    if (!trimmed) setSourceLabel(resolvedKey);
    setTextA(sample.a);
    if (mode === 'compare' && 'b' in sample) {
      setTextB(sample.b);
    }
    touch();
  };

  if (!ready) return <Spinner />;
  if (!profile) return <LoginPanel title={en ? 'Sign in to submit an item' : '문항을 의뢰하려면 로그인하세요'} />;

  const isMockPayment = paymentsMode === 'mock' || profile.isDemo;
  const tooSimilar =
    mode === 'compare' &&
    kind === 'text' &&
    textA.trim().length >= TEXT_MIN &&
    textB.trim().length >= TEXT_MIN &&
    textA.trim() !== textB.trim() &&
    textSimilarity(textA, textB) >= 0.68;

  const closeMission = async (missionId: string) => {
    try {
      await api('/api/missions/close', { body: { missionId } });
      await loadMine();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const pasteFromClipboard = async (side: 'A' | 'B') => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip?.trim()) {
        setError(en ? 'Clipboard is empty.' : '클립보드에 복사된 내용이 없습니다.');
        return;
      }
      (side === 'A' ? setTextA : setTextB)(clip.trim().slice(0, TEXT_MAX));
      setError(null);
      touch();
    } catch {
      setError(en ? 'Clipboard permission denied. Please paste manually.' : '클립보드 접근이 제한되었습니다. 입력칸에 직접 붙여넣어 주세요.');
    }
  };

  const preCheck = (() => {
    if (kind !== 'text') return null;
    const raw = textA.trim();
    if (raw.length < 12) return null;
    const signals: string[] = [];
    if (/https?:\/\/\S+|\.(shop|xyz|top|click|buzz|link)\b|bit\.ly|han\.gl/i.test(raw)) {
      signals.push(en ? 'External/shortened URL detected — verify domain before clicking' : '외부·단축 URL 감지 — 공식 도메인이 아니면 클릭 주의');
    }
    if (/(예약금|선입금|텔레그램|신분증|주소\s*재입력|배송\s*보류|계좌\s*이체|deposit|telegram|verify\s*id|urgent)/i.test(raw)) {
      signals.push(en ? 'Urgency or advance payment/ID request pattern detected' : '선입금·신분증·메신저 유도 등 사기 빈출 패턴 감지');
    }
    if (/(잊을 수 없는|최고의 선택|적극 추천|완벽한|unforgettable|highly recommend|flawless)/i.test(raw)) {
      signals.push(en ? 'Generic AI-like promotional phrasing without concrete details' : '구체적 디테일보다 AI 특유의 추상적 홍보/과장 문구 포함');
    }
    return {
      risk: signals.length > 0,
      signals,
    };
  })();

  const validation = (() => {
    if (kind === 'text') {
      if (textA.trim().length < TEXT_MIN) {
        return en ? `Text must be at least ${TEXT_MIN} characters.` : `텍스트를 ${TEXT_MIN}자 이상 입력하세요.`;
      }
      if (mode === 'compare') {
        if (textB.trim().length < TEXT_MIN) {
          return en ? `Both A and B must be at least ${TEXT_MIN} characters.` : `A와 B 모두 ${TEXT_MIN}자 이상 입력하세요.`;
        }
        if (textA.trim() === textB.trim()) return en ? 'A and B must be different.' : 'A와 B에 서로 다른 내용을 입력하세요.';
      }
    } else {
      if (!imageA) return en ? 'Please upload an image.' : '이미지를 올려 주세요.';
      if (mode === 'compare') {
        if (!imageB) return en ? 'Please upload both Image A and B.' : '이미지 A와 B를 모두 올려 주세요.';
        if (imageA === imageB) return en ? 'Please upload two different images.' : '서로 다른 이미지를 올려 주세요.';
      }
    }
    if (!rightsAgreed) return en ? 'Please agree to the copyright & rights warranty.' : '저작권 및 사용 권한 동의에 체크해 주세요.';
    return null;
  })();

  const submit = async (useTicket = false) => {
    if (validation || busy) return;
    setError(null);
    try {
      const body =
        kind === 'text'
          ? {
              kind,
              mode,
              prompt: prompt.trim() || undefined,
              sourceLabel: sourceLabel.trim() || undefined,
              contextNote: contextNote.trim() || undefined,
              ...(submitTier === 'paid' ? { minTier } : {}),
              publicAlert,
              a: textA.trim(),
              ...(mode === 'compare' ? { b: textB.trim() } : {}),
            }
          : {
              kind,
              mode,
              prompt: prompt.trim() || undefined,
              contextNote: contextNote.trim() || undefined,
              ...(submitTier === 'paid' ? { minTier } : {}),
              publicAlert,
              a: imageA,
              ...(mode === 'compare' ? { b: imageB } : {}),
            };

      if (useTicket) {
        setBusy('draft');
        const res = await api<{ missionId: string; remainingTickets: number }>('/api/missions/ticket', { body });
        setDone({ paymentId: `ticket:${res.missionId}`, status: 'completed', missionId: res.missionId, mock: true });
        setDraftId(null);
        void refresh();
        void loadMine();
        return;
      }

      if (submitTier === 'community') {
        setBusy('draft');
        const res = await api<{ missionId: string }>('/api/missions/community', { body });
        setDone({ paymentId: `community:${res.missionId}`, status: 'completed', missionId: res.missionId, mock: true });
        setDraftId(null);
        void loadMine();
        return;
      }

      let id = draftId;
      if (!id) {
        setBusy('draft');
        const draft = await api<DraftResponse>('/api/missions/draft', { body });
        id = draft.draftId;
        setDraftId(id);
      }

      const result = await paySubmissionFee({
        draftId: id,
        lang: en ? 'en' : 'ko',
        paymentsMode,
        isDemoUser: profile.isDemo,
        onStage: setBusy,
      });

      setDone(result);
      setDraftId(null);
      void refresh();
      void loadMine();
    } catch (err) {
      setError(errorMessage(err, en ? 'Submission failed.' : '등록에 실패했습니다.'));
    } finally {
      setBusy(null);
    }
  };

  const reset = () => {
    setDone(null);
    setPrompt('');
    setSourceLabel('');
    setContextNote('');
    setTextA('');
    setTextB('');
    setImageA(null);
    setImageB(null);
    setRightsAgreed(false);
    setDraftId(null);
  };

  return (
    <div className="space-y-4 pb-6">
      {/* 상단 헤더 + 내 의뢰 버튼 (하단 리스트 제거 → 모달로 분리) */}
      <header className="flex items-start justify-between gap-2 pt-1">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            {en ? 'Submit for Verification' : '진위 의뢰하기'}
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500">
            {en
              ? `${GAME.CONSENSUS_PANEL_SIZE} KYC Pioneers judge your text or photo.`
              : `인증된 검증단 ${GAME.CONSENSUS_PANEL_SIZE}명이 진위를 판별해 드려요.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-brand/40 hover:text-brand"
        >
          <History className="h-3.5 w-3.5 text-brand" />
          <span>{en ? 'My Checks' : '내 의뢰'}</span>
          {mine && mine.length > 0 && (
            <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-extrabold text-brand">
              {mine.length}
            </span>
          )}
        </button>
      </header>

      {done ? (
        <section className="card space-y-4 rounded-3xl p-6 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-human-dark" strokeWidth={1.5} />
          <div>
            <h2 className="text-xl font-black text-slate-900">{en ? 'Added to Verification Pool' : '판별 풀에 등록되었습니다'}</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {done.paymentId.startsWith('community:')
                ? en
                  ? 'Free community quiz'
                  : '무료 커뮤니티 퀴즈'
                : done.paymentId.startsWith('ticket:')
                  ? en
                    ? 'Free submission ticket'
                    : '무료 의뢰 체험권'
                  : `${WALLET.SUBMISSION_FEE_PI} Test-Pi ${en ? 'payment completed' : '결제 완료'}${done.mock ? ' (Mock)' : ''}`}{' '}
              · {en ? 'Live in the next verification set.' : '다음 판별 세트부터 바로 노출됩니다.'}
            </p>
            <p className="mt-2 break-all font-mono text-xs text-slate-400">{done.paymentId}</p>
          </div>
          {done.missionId && (
            <Link href={`/verdict/${encodeURIComponent(done.missionId)}`} className="btn-outline w-full">
              {en ? 'Open Official Verdict Report >' : '공식 판정서 링크 보기 · 공유하기 >'}
            </Link>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <Link href="/verify" className="btn-primary">
              <ScanFace className="h-4 w-4" />
              {en ? 'Go Verify' : '판별하러 가기'}
            </Link>
            <button type="button" className="btn-ghost" onClick={reset}>
              {en ? 'Submit Another' : '새 문항 등록'}
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-3.5">
          {/* Step 1: 무엇을 확인할까요? (핵심 4대 카드 + 실생활 4종 확장 칩) */}
          <section className="space-y-2">
            <p className="px-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">
              {en ? '1. What would you like to check?' : '1. 무엇을 확인하고 싶나요?'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {SUBMIT_TEMPLATES.filter((tpl) => tpl.featured).map((tpl) => {
                const selected = activeTpl === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setActiveTpl(tpl.id);
                      setMode(tpl.mode);
                      setKind(tpl.kind);
                      setPrompt(en ? tpl.promptEn : tpl.promptKo);
                      setSourceLabel(en ? tpl.srcEn : tpl.srcKo);
                      touch();
                    }}
                    className={clsx(
                      'flex flex-col rounded-2xl border-2 p-3 text-left transition active:scale-[0.98]',
                      selected
                        ? 'border-brand bg-brand-soft/65 shadow-sm'
                        : 'border-slate-200/80 bg-white hover:border-brand/40',
                    )}
                  >
                    <span className="text-lg leading-none">{tpl.icon}</span>
                    <span className={clsx('mt-2 text-sm font-black', selected ? 'text-brand' : 'text-slate-900')}>
                      {en ? tpl.en : tpl.ko}
                    </span>
                    <span className="mt-0.5 text-[11px] font-medium text-slate-500">
                      {en ? tpl.subEn : tpl.subKo}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {SUBMIT_TEMPLATES.filter((tpl) => !tpl.featured).map((tpl) => {
                const selected = activeTpl === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setActiveTpl(tpl.id);
                      setMode(tpl.mode);
                      setKind(tpl.kind);
                      setPrompt(en ? tpl.promptEn : tpl.promptKo);
                      setSourceLabel(en ? tpl.srcEn : tpl.srcKo);
                      touch();
                    }}
                    className={clsx(
                      'shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold transition',
                      selected
                        ? 'border-brand bg-brand text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-brand/40 hover:text-brand',
                    )}
                  >
                    {tpl.icon} {en ? tpl.en : tpl.ko}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: 내용 입력 카드 */}
          <section className="card space-y-3 rounded-3xl border border-slate-200/80 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                {en ? '2. Enter Content' : '2. 감별할 내용 입력'}
              </p>
              {kind === 'text' && (
                <button
                  type="button"
                  onClick={fillSample}
                  className="inline-flex items-center gap-1 rounded-full border border-brand/25 bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand transition hover:bg-brand/15"
                >
                  <Sparkles className="h-3 w-3" />
                  {en ? 'Fill Sample' : '예시 채우기'}
                </button>
              )}
            </div>

            {kind === 'text' ? (
              <div className="space-y-3">
                {(mode === 'single' ? (['A'] as const) : (['A', 'B'] as const)).map((side) => {
                  const value = side === 'A' ? textA : textB;
                  const label =
                    mode === 'single'
                      ? en
                        ? 'Paste text or message'
                        : '의심 문자 · 후기 붙여넣기'
                      : en
                        ? `Version ${side}`
                        : `비교 문장 ${side}`;
                  return (
                    <Field key={side} label={label} hint={`${value.trim().length}/${TEXT_MAX}`}>
                      <div className="mb-1.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => void pasteFromClipboard(side)}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 shadow-sm transition hover:border-brand/40 hover:text-brand"
                        >
                          <ClipboardPaste className="h-3 w-3" />
                          {en ? 'Paste Clipboard / URL' : '클립보드 · URL 붙여넣기'}
                        </button>
                      </div>
                      <textarea
                        value={value}
                        maxLength={TEXT_MAX}
                        rows={mode === 'single' ? 4 : 3}
                        onChange={(e) => {
                          (side === 'A' ? setTextA : setTextB)(e.target.value);
                          touch();
                        }}
                        placeholder={
                          en
                            ? `Paste text, message or URL (${TEXT_MIN}+ chars) for instant pre-check & 10-human verdict`
                            : `의심 문자·후기·URL 링크를 붙여넣으세요 (${TEXT_MIN}자 이상)`
                        }
                        className="input resize-none leading-relaxed"
                      />
                    </Field>
                  );
                })}
                {preCheck && (
                  <div
                    className={clsx(
                      'space-y-1.5 rounded-2xl border p-3 text-xs',
                      preCheck.risk
                        ? 'border-amber-200 bg-amber-50/90 text-amber-950'
                        : 'border-emerald-200 bg-emerald-50/80 text-emerald-950',
                    )}
                  >
                    <p className="flex items-center gap-1.5 font-extrabold">
                      {preCheck.risk ? (
                        <Zap className="h-3.5 w-3.5 text-amber-600" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5 text-human-dark" />
                      )}
                      {en ? 'Instant 1st Pre-Check' : '⚡ 1차 즉시 예비 스캔'}
                    </p>
                    {preCheck.risk ? (
                      <ul className="list-disc space-y-0.5 pl-4 text-[11px] font-medium">
                        {preCheck.signals.map((sig) => (
                          <li key={sig}>{sig}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[11px] font-medium">
                        {en
                          ? 'No obvious keyword/URL traps found. Submit below for 10-human context verification!'
                          : '기계적 키워드·단축 URL 이상은 없어요. 아래 10인 인간 패널에게 최종 문맥 판별을 맡겨보세요!'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className={clsx('grid gap-3', mode === 'single' ? 'grid-cols-1' : 'grid-cols-2')}>
                {(mode === 'single' ? (['A'] as const) : (['A', 'B'] as const)).map((side) => (
                  <ImageSlot
                    key={side}
                    side={mode === 'single' ? undefined : side}
                    en={en}
                    value={side === 'A' ? imageA : imageB}
                    onChange={(v) => {
                      (side === 'A' ? setImageA : setImageB)(v);
                      touch();
                    }}
                    onError={setError}
                  />
                ))}
              </div>
            )}

            {/* 상세 옵션 (기본 접힘: 방식·유형·질문·메모·출처·등급) */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setShowOptions((v) => !v)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold text-slate-600"
              >
                <span>
                  {en
                    ? 'Advanced Options (Format · Question · Note · Tier)'
                    : '상세 옵션 (방식 · 질문 · 상황 메모 · 등급)'}
                </span>
                <span>{showOptions ? '▲' : '▼'}</span>
              </button>

              {showOptions && (
                <div className="space-y-3 border-t border-slate-200 p-3.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1">
                      {(['single', 'compare'] as const).map((mOpt) => (
                        <button
                          key={mOpt}
                          type="button"
                          onClick={() => {
                            setMode(mOpt);
                            touch();
                          }}
                          className={clsx(
                            'rounded-lg py-1.5 text-[11px] font-bold transition',
                            mode === mOpt ? 'bg-white text-brand shadow-sm' : 'text-slate-600',
                          )}
                        >
                          {mOpt === 'single' ? (en ? '1 Item' : '단일') : en ? 'A/B' : '비교'}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1">
                      {(['text', 'image'] as const).map((kOpt) => (
                        <button
                          key={kOpt}
                          type="button"
                          onClick={() => {
                            setKind(kOpt);
                            touch();
                          }}
                          className={clsx(
                            'rounded-lg py-1.5 text-[11px] font-bold transition',
                            kind === kOpt ? 'bg-white text-brand shadow-sm' : 'text-slate-600',
                          )}
                        >
                          {kOpt === 'text' ? (en ? 'Text' : '텍스트') : en ? 'Photo' : '사진'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <Field label={en ? 'Question (optional)' : '질문 (선택)'}>
                    <input
                      value={prompt}
                      maxLength={80}
                      onChange={(e) => {
                        setPrompt(e.target.value);
                        touch();
                      }}
                      placeholder={PROMPT_PRESETS[en ? 'en' : 'ko'][mode][kind][0]}
                      className="input"
                    />
                  </Field>

                  <Field label={en ? 'Context Note (optional)' : '상황 메모 (선택)'} hint={`${contextNote.length}/100`}>
                    <input
                      value={contextNote}
                      maxLength={100}
                      onChange={(e) => {
                        setContextNote(e.target.value);
                        touch();
                      }}
                      placeholder={
                        en ? 'e.g. Photo sent by seller' : '예: 당근 직거래 상대가 보낸 사진'
                      }
                      className="input"
                    />
                  </Field>

                  {kind === 'text' && (
                    <Field label={en ? 'Source Label (optional)' : '출처 형식 (선택)'}>
                      <input
                        value={sourceLabel}
                        maxLength={30}
                        onChange={(e) => {
                          setSourceLabel(e.target.value);
                          touch();
                        }}
                        placeholder={en ? 'e.g. Product Review' : '예: 쇼핑몰 상품평'}
                        className="input"
                      />
                    </Field>
                  )}

                  {submitTier === 'paid' && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-slate-600">
                        {en ? 'Verifier Pool Tier' : '검증단 등급 선택'}
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/70 p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMinTier('all');
                            touch();
                          }}
                          className={clsx(
                            'rounded-lg py-2 text-xs font-bold transition',
                            minTier === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600',
                          )}
                        >
                          {en ? 'Standard (All 10)' : '일반 전체 (10인)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMinTier('gold');
                            touch();
                          }}
                          className={clsx(
                            'rounded-lg py-2 text-xs font-bold transition',
                            minTier === 'gold' ? 'bg-brand text-white shadow-sm' : 'text-brand',
                          )}
                        >
                          {en ? '🛡️ Gold+ Experts' : '🛡️ Gold(550+) 전문가'}
                        </button>
                      </div>
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">
                    <input
                      type="checkbox"
                      checked={publicAlert}
                      onChange={(e) => setPublicAlert(e.target.checked)}
                      className="h-4 w-4 shrink-0 rounded accent-brand"
                    />
                    <span>
                      {en
                        ? 'Allow anonymous sharing in Scam Alert Feed'
                        : 'AI·사기 의심 시 사기 경보 피드 익명 공유'}
                    </span>
                  </label>
                </div>
              )}
            </div>
          </section>

          {/* Step 3: 등록 방식 & 제출 */}
          <section className="card space-y-3 rounded-3xl border border-slate-200/80 bg-white p-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setSubmitTier('paid');
                  touch();
                }}
                className={clsx(
                  'rounded-lg py-2 text-xs font-bold transition',
                  submitTier === 'paid' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600',
                )}
              >
                {en ? `Standard (${WALLET.SUBMISSION_FEE_PI} Pi)` : `정식 의뢰 (${WALLET.SUBMISSION_FEE_PI} Test-Pi)`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubmitTier('community');
                  touch();
                }}
                className={clsx(
                  'rounded-lg py-2 text-xs font-bold transition',
                  submitTier === 'community' ? 'bg-human-dark text-white shadow-sm' : 'text-human-dark',
                )}
              >
                {en ? 'Free Quiz (1/day)' : '무료 퀴즈 (1일 1회)'}
              </button>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-slate-600">
              <input
                type="checkbox"
                checked={rightsAgreed}
                onChange={(e) => setRightsAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-brand"
              />
              <span>
                {en ? (
                  <>
                    I hold rights to this excerpt/photo under the{' '}
                    <Link href="/terms" className="font-semibold text-brand underline">
                      Terms
                    </Link>
                    .
                  </>
                ) : (
                  <>
                    등록 콘텐츠의 사용 권한을 보유하며 책임을 확인합니다. (
                    <Link href="/terms" className="font-semibold text-brand underline">
                      이용약관
                    </Link>
                    )
                  </>
                )}
              </span>
            </label>

            {tooSimilar && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-pi-light" />
                <p>
                  {en
                    ? 'A and B look very similar. Consider Single Check.'
                    : 'A와 B가 너무 비슷합니다. 단일 감별을 권장해요.'}
                </p>
              </div>
            )}

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{error}</p>}
            {!error && validation && (textA || textB || imageA || imageB) && (
              <p className="text-center text-xs text-slate-500">{validation}</p>
            )}

            {submitTier === 'paid' && profile.freeSubmitTickets > 0 ? (
              <div className="space-y-2">
                <button
                  type="button"
                  className="btn-primary w-full py-3.5 text-sm font-bold"
                  onClick={() => submit(true)}
                  disabled={!!validation || !!busy}
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {en
                    ? `Submit Free with Ticket (${profile.freeSubmitTickets} left)`
                    : `무료 의뢰 체험권으로 바로 등록 (${profile.freeSubmitTickets}장)`}
                </button>
                <button
                  type="button"
                  className="btn-outline w-full py-2.5 text-xs font-bold"
                  onClick={() => submit(false)}
                  disabled={!!validation || !!busy}
                >
                  {en
                    ? `Or Pay ${WALLET.SUBMISSION_FEE_PI} Test-Pi (${isMockPayment ? 'Mock' : 'Pi Testnet'})`
                    : `또는 ${WALLET.SUBMISSION_FEE_PI} Test-Pi로 결제`}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={clsx('w-full py-4 text-base font-bold', submitTier === 'community' ? 'btn-primary' : 'btn-amber')}
                onClick={() => submit(false)}
                disabled={!!validation || !!busy || (submitTier === 'community' && profile.setsCompleted < 1)}
              >
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : submitTier === 'community' ? <Sparkles className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {busy
                  ? STAGE_LABEL[en ? 'en' : 'ko'][busy]
                  : submitTier === 'community'
                    ? profile.setsCompleted < 1
                      ? en
                        ? 'Finish 1 set to unlock Free Quiz'
                        : '판별 1세트 완료 시 무료 출제 오픈'
                      : en
                        ? 'Publish Free Quiz'
                        : '무료 퀴즈 출제하기'
                    : en
                      ? `Pay ${WALLET.SUBMISSION_FEE_PI} Test-Pi & Submit`
                      : `${WALLET.SUBMISSION_FEE_PI} Test-Pi 결제 및 등록`}
              </button>
            )}
          </section>
        </div>
      )}

      {/* 내 의뢰 목록 모달 */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="max-h-[82vh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl bg-slate-50 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-slate-900">{en ? 'My Submissions' : '내 의뢰 현황'}</h2>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label={en ? 'Close' : '닫기'}
                className="rounded-full bg-white p-1.5 text-slate-500 shadow-sm hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {mine === null ? (
              <Spinner small />
            ) : mine.length === 0 ? (
              <p className="card py-8 text-center text-sm text-slate-500">
                {en ? 'No submissions yet.' : '아직 의뢰한 문항이 없습니다.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {mine.map((m) => (
                  <MyMissionRow key={m.id} m={m} en={en} onClose={closeMission} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm font-medium text-slate-700">
        <span>{label}</span>
        {hint && <span className="text-xs text-slate-500">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function PresetChips({
  options,
  value,
  onPick,
}: {
  options: readonly string[];
  value: string;
  onPick: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 pt-0.5">
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onPick(active ? '' : opt)}
            className={clsx(
              'rounded-full border px-3 py-1 text-xs transition',
              active
                ? 'border-brand bg-brand-soft font-semibold text-brand'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-brand/40 hover:text-slate-900',
            )}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

function ImageSlot({
  side,
  en,
  value,
  onChange,
  onError,
}: {
  side?: 'A' | 'B';
  en: boolean;
  value: string | null;
  onChange: (v: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  const [loading, setLoading] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setLoading(true);
    onError(null);
    try {
      onChange(await compressImage(file));
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <label className="relative flex aspect-square cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-500 transition hover:border-brand/50">
      {side && (
        <span className="absolute left-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-xs font-black text-white">
          {side}
        </span>
      )}
      {loading ? (
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      ) : value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt={`업로드 이미지 ${side ?? ''}`} className="h-full w-full object-cover" />
      ) : (
        <>
          <ImagePlus className="h-7 w-7" />
          <span className="mt-1.5 text-xs">
            {side ? (en ? `Select Image ${side}` : `이미지 ${side} 선택`) : en ? 'Select Image' : '이미지 선택'}
          </span>
        </>
      )}
      {value && !loading && (
        <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-xs text-white">
          <Upload className="h-3 w-3" />
          {en ? 'Change' : '변경'}
        </span>
      )}
      <input
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        className="sr-only"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </label>
  );
}

const STATUS_STYLE: Record<MyMissionItem['status'], { label: string; labelEn: string; cls: string }> = {
  draft: { label: '결제 대기', labelEn: 'Pending', cls: 'bg-amber-50 text-pi-light' },
  active: { label: '판별 중', labelEn: 'Active', cls: 'bg-emerald-50 text-human-dark' },
  closed: { label: '종료', labelEn: 'Closed', cls: 'bg-slate-100 text-slate-600' },
};

function MyMissionRow({
  m,
  en,
  onClose,
}: {
  m: MyMissionItem;
  en: boolean;
  onClose: (id: string) => Promise<void>;
}) {
  const [closing, setClosing] = useState(false);
  const total = m.votes.A + m.votes.B;
  const s = STATUS_STYLE[m.status];
  const isSingle = m.mode === 'single';

  const handleClose = async () => {
    setClosing(true);
    try {
      await onClose(m.id);
    } finally {
      setClosing(false);
    }
  };

  return (
    <article className="card space-y-2 py-3.5">
      <div className="flex items-center gap-2">
        {m.kind === 'text' ? <FileText className="h-4 w-4 text-slate-400" /> : <ImageIcon className="h-4 w-4 text-slate-400" />}
        <p className="flex-1 truncate text-base font-medium text-slate-900">
          {en ? translatePromptToEn(m.prompt) : translatePromptToKo(m.prompt)}
        </p>
        {m.minTier === 'gold' && (
          <span className="chip bg-brand-soft text-[10px] font-bold text-brand">Gold+</span>
        )}
        <span className={clsx('chip', s.cls)}>{en ? s.labelEn : s.label}</span>
        {(m.status === 'active' || m.status === 'draft') && (
          <button
            type="button"
            disabled={closing}
            onClick={() => void handleClose()}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            {closing ? '…' : m.status === 'draft' ? (en ? 'Cancel' : '취소') : en ? 'Close' : '마감'}
          </button>
        )}
      </div>
      {total > 0 && (
        <div className="space-y-1.5 pt-1 text-xs text-slate-600">
          <div className="flex items-center justify-between font-semibold">
            <span>
              {isSingle
                ? en
                  ? `Human ${m.votes.A} vs AI ${m.votes.B}`
                  : `실제 인간 ${m.votes.A}표 · AI ${m.votes.B}표`
                : `A ${m.votes.A} vs B ${m.votes.B}`}
            </span>
            <span>{total}/10</span>
          </div>
          {(m.status === 'closed' || total >= 6) && (
            <div className="rounded-xl border border-brand/20 bg-brand-soft/60 px-3 py-2 text-[11px] font-bold text-brand">
              {(() => {
                const aPct = Math.round((m.votes.A / total) * 100);
                const bPct = 100 - aPct;
                if (isSingle) {
                  return m.votes.A >= m.votes.B
                    ? en
                      ? `🛡️ VeriLens Official Verdict: ${aPct}% judged Authentic Human (${total} votes)`
                      : `🛡️ VeriLens 검증단 판정: ${aPct}%가 실제 인간 원본으로 판정 (${total}명)`
                    : en
                      ? `🤖 VeriLens Official Verdict: ${bPct}% flagged AI-Generated (${total} votes)`
                      : `🤖 VeriLens 검증단 판정: ${bPct}%가 AI 생성물로 판정 (${total}명)`;
                }
                const winner = m.votes.A >= m.votes.B ? 'A' : 'B';
                const winPct = Math.max(aPct, bPct);
                return en
                  ? `🛡️ VeriLens Verdict: ${winPct}% picked ${winner} as Authentic Human (${total} votes)`
                  : `🛡️ VeriLens 검증단 판정: ${winPct}%가 ${winner}를 실제 인간 원본으로 선택 (${total}명)`;
              })()}
            </div>
          )}
          {m.status !== 'draft' && (
            <Link
              href={`/verdict/${encodeURIComponent(m.id)}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
            >
              {en ? 'Open Official Verdict Report >' : '공식 판정서 열기 · 공유하기 >'}
            </Link>
          )}
        </div>
      )}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{formatDateTime(m.createdAt, en ? 'en' : 'ko')}</span>
        <span>
          {en ? 'Votes' : '실제 응답'} {total}/{GAME.REQUESTER_TARGET_VOTES} (
          {isSingle ? `${en ? 'Human' : '인간'} ${m.votes.A} · AI ${m.votes.B}` : `A ${m.votes.A} · B ${m.votes.B}`})
          {m.consensus && (
            <b className="ml-1 text-brand">
              → {isSingle ? (m.consensus === 'A' ? (en ? 'Human' : '인간 원본') : 'AI') : `${en ? 'Original' : '인간 원본'} ${m.consensus}`}
            </b>
          )}
        </span>
      </div>
    </article>
  );
}

function Spinner({ small }: { small?: boolean }) {
  return (
    <div className={clsx('flex justify-center text-slate-500', small ? 'py-6' : 'py-24')}>
      <Loader2 className="h-6 w-6 animate-spin text-brand" />
    </div>
  );
}
