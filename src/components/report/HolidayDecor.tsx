'use client'

// ─── 시즌 장식 (보호자 케어리포트 전용) ───
// 한국 날짜 기준으로 자동 전환되고, 그 외 기간에는 아무것도 렌더하지 않는다.
//   12월 1일 ~ 12월 31일 : 'christmas' (트리 · Christmas Edition · Merry Christmas)
//   1월 1일 ~ 1월 31일   : 'winter'    (트리와 크리스마스 문구만 빠진 겨울 버전)
// 미리보기: 리포트 주소 뒤에 ?xmas=1 (크리스마스) / ?xmas=winter (겨울) / ?xmas=0 (끄기)

import { useSyncExternalStore } from 'react'

export type Season = 'christmas' | 'winter'
type Lang = 'ko' | 'en' | 'ja'

const GOLD = '#C9A96E'
const SNOW = '#FAFAF8' // 본문 배경과 같은 색 — 헤더 아래 쌓인 눈
const GREEN = '#1F3A2E'
const CREAM = '#FDFBF7'
const SUB = '#8A8A7A'

/** 시즌 헤더 색 (버건디) */
export const SEASON_HEADER = { bg: '#5A1A22', text: CREAM, sub: '#E2DCCF', gold: GOLD }

const KAKAO_CHAT_URL = 'https://pf.kakao.com/_xhrmMC/chat'

function seasonOf(now: Date): Season | null {
  // 접속 기기 시간대와 무관하게 한국 날짜 기준으로 판단
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(now)
  const m = Number(ymd.split('-')[1])
  if (m === 12) return 'christmas'
  if (m === 1) return 'winter'
  return null
}

// 서버 렌더에서는 항상 꺼짐, 브라우저에서만 날짜를 확인해 켠다 (하이드레이션 불일치 방지)
const noopSubscribe = () => () => {}
function clientSnapshot(): Season | null {
  const override = new URLSearchParams(window.location.search).get('xmas')
  if (override === '1' || override === 'christmas') return 'christmas'
  if (override === 'winter') return 'winter'
  if (override === '0') return null
  return seasonOf(new Date())
}
export function useSeason(): Season | null {
  return useSyncExternalStore(noopSubscribe, clientSnapshot, () => null)
}

// 눈송이 18개 — 위치·속도는 고정값(매 렌더 동일)
const FLAKES = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37 + 9) % 100,
  size: 3 + (i % 4),
  duration: 9 + ((i * 5) % 8),
  delay: -((i * 2.3) % 14),
  opacity: 0.55 + (i % 4) * 0.12,
}))

const PAWS: [number, number, number][] = [
  [128, 31, -18],
  [162, 27, 14],
  [204, 32, -12],
  [242, 28, 16],
]

/** 헤더(버건디 영역) 안쪽에 깔리는 장식: 흰 눈 · 트리 · 눈사람 · 쌓인 눈 · 발자국. 터치를 가로막지 않는다. */
export function SeasonHeaderDecor({ season }: { season: Season }) {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      <style>{`
        @keyframes dz-snow-fall {
          0%   { transform: translate3d(0, -20px, 0); }
          50%  { transform: translate3d(10px, 240px, 0); }
          100% { transform: translate3d(-6px, 500px, 0); }
        }
        @keyframes dz-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
        .dz-snow span {
          position: absolute; top: 0; border-radius: 50%; background: #FFFFFF;
          animation: dz-snow-fall linear infinite; will-change: transform;
        }
        .dz-tw { animation: dz-twinkle 2.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .dz-snow span, .dz-tw { animation: none; } }
        @media print { .dz-snow { display: none; } }
      `}</style>

      <div className="dz-snow" style={{ position: 'absolute', inset: 0 }}>
        {FLAKES.map((f, i) => (
          <span
            key={i}
            style={{
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
            }}
          />
        ))}
      </div>

      {/* 트리 · 눈사람 — 본문 폭(480px) 안쪽 양 끝에 세운다 */}
      <div style={{ position: 'absolute', left: '50%', bottom: 0, transform: 'translateX(-50%)', width: '100%', maxWidth: 480, height: 100 }}>
        {season === 'christmas' && (
          <svg width="52" height="72" viewBox="0 0 52 72" fill="none" style={{ position: 'absolute', left: 26, bottom: 18 }}>
            <rect x="23" y="56" width="6" height="14" fill="#8A6A2C" />
            <path d="M26 10 L38 28 H14 Z" fill="#4E8068" />
            <path d="M26 22 L43 44 H9 Z" fill="#457460" />
            <path d="M26 36 L48 60 H4 Z" fill="#3C6855" />
            <path d="M17.5 28 Q22 24.5 26 28 Q30 31 34.5 28 L38 28 H14 Z M12 44 Q19 40 26 44 Q33 47.5 40 44 L43 44 H9 Z" fill="#FFFFFF" opacity="0.9" />
            {([[21, 36, 0.4], [32, 39, 1.1], [17, 52, 1.7], [27, 50, 0.8], [37, 54, 2.1]] as const).map(([cx, cy, d]) => (
              <circle key={`${cx}-${cy}`} className="dz-tw" style={{ animationDelay: `${d}s` }} cx={cx} cy={cy} r="1.8" fill={GOLD} />
            ))}
            <path className="dz-tw" d="M26 1 L27.8 6.2 L33 8 L27.8 9.8 L26 15 L24.2 9.8 L19 8 L24.2 6.2 Z" fill={GOLD} />
          </svg>
        )}
        <svg width="46" height="66" viewBox="0 0 46 66" fill="none" style={{ position: 'absolute', right: 28, bottom: 16 }}>
          <circle cx="23" cy="48" r="16" fill="#FFFFFF" />
          <circle cx="23" cy="24" r="11" fill="#FFFFFF" />
          <rect x="15" y="4" width="16" height="10" rx="1" fill="#1A1A1A" />
          <rect x="11" y="13" width="24" height="3" rx="1.5" fill="#1A1A1A" />
          <rect x="15" y="10" width="16" height="2.5" fill={GOLD} />
          <circle cx="19" cy="22" r="1.4" fill="#1A1A1A" />
          <circle cx="27" cy="22" r="1.4" fill="#1A1A1A" />
          <path d="M23 25 L31 27.5 L23 28.5 Z" fill="#D98A4A" />
          <path d="M13 32 Q23 37 33 32 L33 36 Q23 41 13 36 Z" fill={GOLD} />
          <path d="M30 35 L34 46 L29.5 46.5 L27.5 37 Z" fill={GOLD} />
          <circle cx="23" cy="45" r="1.4" fill="#1A1A1A" />
          <circle cx="23" cy="52" r="1.4" fill="#1A1A1A" />
        </svg>
      </div>

      {/* 쌓인 눈 — 화면 폭 전체 */}
      <svg viewBox="0 0 390 40" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, bottom: -1, width: '100%', height: 40, display: 'block' }}>
        <path d="M0 40 V16 C30 4 62 6 96 14 C128 22 150 8 190 9 C232 10 250 22 292 16 C330 10 360 4 390 14 V40 Z" fill={SNOW} />
      </svg>

      {/* 눈 위 발자국 */}
      <svg width="390" height="40" viewBox="0 0 390 40" style={{ position: 'absolute', left: '50%', bottom: -1, transform: 'translateX(-50%)' }}>
        {PAWS.map(([x, y, r]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${r})`} fill="#D6CFC2">
            <ellipse cx="0" cy="2" rx="3.4" ry="2.8" />
            <circle cx="-3.8" cy="-2" r="1.3" />
            <circle cx="-1.3" cy="-3.6" r="1.3" />
            <circle cx="1.3" cy="-3.6" r="1.3" />
            <circle cx="3.8" cy="-2" r="1.3" />
          </g>
        ))}
      </svg>
    </div>
  )
}

const GREETING: Record<Season, { title: string; line: Record<Lang, string> }> = {
  christmas: {
    title: 'Merry Christmas',
    line: {
      ko: '따뜻하고 행복한 연말 보내세요',
      en: 'Wishing you a warm and joyful holiday season',
      ja: '心温まる素敵なホリデーをお過ごしください',
    },
  },
  winter: {
    title: 'Happy New Year',
    line: {
      ko: '새해 복 많이 받으세요',
      en: 'Wishing you a happy and healthy new year',
      ja: '本年もどうぞよろしくお願いいたします',
    },
  },
}

/** 하단 감사 인사 위에 놓는 시즌 인사 */
export function SeasonGreeting({ season, lang }: { season: Season; lang: Lang }) {
  const g = GREETING[season]
  return (
    <div style={{ textAlign: 'center', marginTop: 40, padding: '0 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <span style={{ width: 28, height: 1, background: GOLD, opacity: 0.6 }} />
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
          <path d="M6 0 L7.2 4.8 L12 6 L7.2 7.2 L6 12 L4.8 7.2 L0 6 L4.8 4.8 Z" fill={GOLD} />
        </svg>
        <span style={{ width: 28, height: 1, background: GOLD, opacity: 0.6 }} />
      </div>
      <p style={{ fontSize: 15, fontStyle: 'italic', fontWeight: 300, letterSpacing: '0.2em', color: GOLD, marginTop: 16 }}>
        {g.title}
      </p>
      <p style={{ fontSize: 11, letterSpacing: '0.08em', color: SUB, marginTop: 8, lineHeight: 1.8 }}>
        {g.line[lang]}
      </p>
    </div>
  )
}

const CARE: Record<Lang, { tips: string[]; salonTitle: string; salonBody: string; cta: string }> = {
  ko: {
    tips: [
      '눈 오는 날 산책길에는 제설용 염화칼슘이 뿌려져 있을 수 있어요. 산책 후 발바닥과 발가락 사이를 미온수로 씻고 완전히 말려주세요.',
      '난방으로 실내가 건조해지기 쉬운 계절이에요. 실내 온도 20~24℃, 습도 40~60%를 유지해 주세요.',
    ],
    salonTitle: '겨울 보습팩 케어',
    salonBody: '건조한 계절, 다음 방문 때 다줄의 시그니처 팩 코스로 피부와 모질에 수분과 영양을 채워보세요.',
    cta: '카카오톡으로 예약 문의',
  },
  en: {
    tips: [
      'On snowy days, sidewalks may be treated with de-icing salt (calcium chloride). After walks, rinse the paws and between the toes with lukewarm water and dry them completely.',
      'Heating dries out indoor air this season. Keep the room at 20–24°C and 40–60% humidity.',
    ],
    salonTitle: 'Winter Moisture Pack Care',
    salonBody: "This dry season, add DAZUL's Signature Pack Course on your next visit to replenish moisture and nourishment for skin and coat.",
    cta: 'Book via KakaoTalk',
  },
  ja: {
    tips: [
      '雪の日の散歩道には融雪剤（塩化カルシウム）がまかれていることがあります。お散歩の後は肉球と指の間をぬるま湯で洗い、しっかり乾かしてください。',
      '暖房で室内が乾燥しやすい季節です。室温20〜24℃、湿度40〜60％を保ってください。',
    ],
    salonTitle: '冬の保湿パックケア',
    salonBody: '乾燥する季節、次回のご来店時にDAZULのシグネチャーパックコースで、皮膚と被毛にうるおいと栄養を。',
    cta: 'カカオトークで予約・お問い合わせ',
  },
}

/** 시즌 고정 카드: 겨울 홈케어 팁 + 살롱 케어 안내(카카오톡 채널 연결) */
export function WinterCare({ lang }: { lang: Lang }) {
  const c = CARE[lang]
  return (
    <div style={{ padding: '24px 24px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ border: `1px solid ${GOLD}`, background: CREAM, padding: '16px 20px' }}>
        <p style={{ fontSize: 10, letterSpacing: '0.25em', color: GOLD, marginBottom: 8 }}>WINTER HOME CARE</p>
        {c.tips.map((tip, i) => (
          <div key={i} style={{ display: 'flex', gap: 10, padding: '4px 0' }}>
            <span aria-hidden="true" style={{ color: GOLD, fontSize: 13, lineHeight: 1.8, flexShrink: 0 }}>—</span>
            <p style={{ fontSize: 13, color: '#1A1A1A', lineHeight: 1.8, fontWeight: 300 }}>{tip}</p>
          </div>
        ))}
      </div>

      <div style={{ background: GREEN, padding: 20, textAlign: 'center' }}>
        <p style={{ fontSize: 10, letterSpacing: '0.25em', color: GOLD }}>WINTER SALON CARE</p>
        <p style={{ fontSize: 16, fontWeight: 300, letterSpacing: '0.08em', color: CREAM, marginTop: 8 }}>{c.salonTitle}</p>
        <p style={{ fontSize: 12, lineHeight: 1.7, color: '#E2DCCF', marginTop: 8 }}>{c.salonBody}</p>
        <a
          href={KAKAO_CHAT_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            minHeight: 44, padding: '0 22px', marginTop: 14,
            border: `1px solid ${GOLD}`, color: CREAM, fontSize: 12, letterSpacing: '0.12em', textDecoration: 'none',
          }}
        >
          {c.cta}
        </a>
      </div>
    </div>
  )
}
