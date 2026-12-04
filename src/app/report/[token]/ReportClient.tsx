'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams, useRouter } from 'next/navigation'
import { useSeason, SeasonHeaderDecor, SeasonGreeting, WinterCare, SEASON_HEADER } from '@/components/report/HolidayDecor'

// ─── 다국어 ───
type Lang = 'ko' | 'en' | 'ja'

const T: Record<Lang, Record<string, string>> = {
  ko: {
    good: '정상', attention: '주의',
    bath: '목욕관리', fullGrooming: '전체미용',
    basic: '베이직 코스', essential: '✨ 에센셜 스파 코스', signature: '💎 시그니처 팩 코스', prestige: '👑 프레스티지 풀 케어 코스',
    nextVisit: '다음 방문 추천', inWeeks: '약 {n}주 후',
    copyLink: '링크 복사', copied: '복사됨 ✓',
    kakao: '카카오톡 문의', call: '전화 예약',
    all: '전체',
    todaysReport: '오늘의 웰니스 케어 기록',
    homeCare: 'HOME CARE',
    nextGrooming: '다음 미용 권장일',
    nextBath: '다음 목욕 권장일',
    pastVisits: '지난 방문 기록',
    clean: '깨끗함',
    signoff1: '소중한 가족을 믿고 맡겨주셔서 감사드리며,',
    signoff2: '앞으로도 최선을 다하겠습니다.',
    signoffSalon: '— 살롱드다줄 —',
    skin: '피부', coat: '엉킴', eyes: '눈', ears: '귀', teeth: '치아', nail: '발톱',
  },
  en: {
    good: 'Good', attention: 'Attention',
    bath: 'Bath & Care', fullGrooming: 'Full Grooming',
    basic: 'Basic', essential: 'Essential', signature: 'Signature', prestige: 'Prestige',
    nextVisit: 'Next Visit', inWeeks: 'in {n} weeks',
    copyLink: 'Copy Link', copied: 'Copied ✓',
    kakao: 'Book via KakaoTalk', call: 'Call to Book',
    all: 'All',
    todaysReport: "Today's Wellness Care",
    homeCare: 'HOME CARE TIPS',
    nextGrooming: 'Next Grooming',
    nextBath: 'Next Bath',
    pastVisits: 'Past Visits',
    clean: 'Clean',
    signoff1: 'Thank you for trusting us with your precious family.',
    signoff2: 'We will always do our best.',
    signoffSalon: '— Salon de Dazul —',
    skin: 'Skin', coat: 'Coat', eyes: 'Eyes', ears: 'Ears', teeth: 'Teeth', nail: 'Nails',
  },
  ja: {
    good: '良好', attention: '注意',
    bath: 'バス＆ケア', fullGrooming: 'フルグルーミング',
    basic: 'ベーシック', essential: 'エッセンシャル', signature: 'シグネチャー', prestige: 'プレステージ',
    nextVisit: '次回来店', inWeeks: '{n}週間後',
    copyLink: 'リンクをコピー', copied: 'コピー済み ✓',
    kakao: 'カカオで予約', call: 'お電話で予約',
    all: '全体',
    todaysReport: '本日のウェルネスケア',
    homeCare: 'ホームケアのヒント',
    nextGrooming: '次回グルーミング推奨日',
    nextBath: '次回バス推奨日',
    pastVisits: '過去の来店記録',
    clean: 'きれい',
    signoff1: '大切なご家族をお預けいただきありがとうございます。',
    signoff2: 'これからも精一杯努めてまいります。',
    signoffSalon: '— サロン・ド・ダジュル —',
    skin: '皮膚', coat: '毛並み', eyes: '目', ears: '耳', teeth: '歯', nail: '爪',
  },
}

// ─── 동적 번역 훅 (ko → en/ja, DB값 번역) ───
// 번역 결과를 Record<ko, 번역된 텍스트>로 반환.
// lang === 'ko' 이면 빈 map 반환 (원본 사용).
function useTranslations(texts: string[], lang: Lang, token?: string): { map: Record<string, string>; loading: boolean } {
  const [map, setMap] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const key = useMemo(() => Array.from(new Set(texts.filter((t) => t && t.trim()))).sort().join('|'), [texts])

  useEffect(() => {
    if (lang === 'ko' || !key) {
      setMap({})
      setLoading(false)
      return
    }
    const unique = key.split('|').filter(Boolean)
    if (unique.length === 0) {
      setMap({})
      return
    }

    let cancelled = false
    setLoading(true)

    // /api/translate 는 한 번에 50개까지만 받음 → 청크로 분할 호출
    // 청크가 작을수록 max_tokens 초과 / Anthropic 타임아웃 위험 감소
    const CHUNK = 25
    const chunks: string[][] = []
    for (let i = 0; i < unique.length; i += CHUNK) {
      chunks.push(unique.slice(i, i + CHUNK))
    }
    console.log('[useTranslations] start', { lang, total: unique.length, chunks: chunks.length })

    Promise.all(
      chunks.map((batch, idx) =>
        fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: batch, targetLang: lang, token }),
        })
          .then(async (r) => {
            if (!r.ok) {
              console.warn('[useTranslations] chunk failed', { idx, status: r.status })
              return null
            }
            return r.json()
          })
          .then((data): string[] | null => {
            const translations: unknown = data?.translations
            if (!Array.isArray(translations)) return null
            return translations as string[]
          })
          .catch((err) => {
            console.warn('[useTranslations] chunk error', { idx, err })
            return null
          })
      ),
    )
      .then((results) => {
        if (cancelled) return
        const m: Record<string, string> = {}
        for (let ci = 0; ci < chunks.length; ci++) {
          const batch = chunks[ci]
          const r = results[ci]
          if (!r) continue
          for (let i = 0; i < batch.length; i++) {
            const t = r[i]
            // 번역 결과가 원본과 동일하면 매핑 스킵 (의미 없음)
            if (typeof t === 'string' && t.trim() && t !== batch[i]) {
              m[batch[i]] = t
            }
          }
        }
        console.log('[useTranslations] done', {
          mappedCount: Object.keys(m).length,
          totalRequested: unique.length,
        })
        setMap(m)
        setLoading(false)
      })
      .catch((err) => {
        console.warn('[useTranslations] outer catch', err)
        if (!cancelled) {
          setMap({})
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [lang, key])

  return { map, loading }
}

function tr(text: string | null | undefined, map: Record<string, string>, lang: Lang): string {
  if (!text) return ''
  if (lang === 'ko') return text
  return map[text] || text
}

function useLang(): [Lang, (l: Lang) => void] {
  const searchParams = useSearchParams()
  const router = useRouter()
  const raw = searchParams.get('lang')
  const lang: Lang = raw === 'en' || raw === 'ja' ? raw : 'ko'

  function setLang(l: Lang) {
    const url = new URL(window.location.href)
    if (l === 'ko') url.searchParams.delete('lang')
    else url.searchParams.set('lang', l)
    router.replace(url.pathname + url.search, { scroll: false })
  }

  return [lang, setLang]
}

function tSvc(svc: string, lang: Lang): string {
  const t = T[lang]
  if (svc === '목욕관리') return t.bath
  if (svc === '전체미용') return t.fullGrooming
  return svc
}

function tSpa(key: string, lang: Lang): string {
  const map: Record<string, keyof typeof T.ko> = {
    basic: 'basic', premium: 'essential', essential: 'essential',
    deep: 'signature', signature: 'signature', prestige: 'prestige',
  }
  return T[lang][map[key] ?? 'basic'] ?? key
}

// ─── 타입 ───
type Pet = { id: string; name: string; breed: string | null }
type Rec = {
  id: number | string
  pet_id: string | null
  pet_name: string | null
  visit_date: string | null
  weight: number | string | null
  service: string | null
  service_type: string | null
  spa_level: string | null
  skin_status: string | null
  coat_status: string | null
  condition_status: string | null
  care_actions: string | null
  next_care_guide: string | null
  next_visit_date: string | null
  next_visit_recommendation: string | null
  comment: string | null
}

// ─── 팔레트 ───
const C = {
  bg: '#FAFAF8',
  card: '#FFFFFF',
  text: '#1A1A1A',
  sub: '#8A8A7A',
  gold: '#C9A96E',
  border: '#E8E5E0',
  line: '#F0EDE8',
  cream: '#FDFBF7',
}

const SPA: { [k: string]: { label: string; desc: string } } = {
  basic: { label: '베이직', desc: '기본 클렌징' },
  premium: { label: '에센셜', desc: '딥클렌징 & 보습' },
  essential: { label: '에센셜', desc: '딥클렌징 & 보습' },
  deep: { label: '시그니처', desc: '전신 영양 트리트먼트' },
  signature: { label: '시그니처', desc: '전신 영양 트리트먼트' },
  prestige: { label: '프레스티지', desc: '프리미엄 맞춤 풀케어' },
}

// ─── 유틸 ───
function fmtDate(v: string | null): string {
  if (!v) return ''
  const d = new Date(v)
  if (isNaN(d.getTime())) return v
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`
}

function fmtShort(v: string | null): string {
  if (!v) return ''
  const d = new Date(v)
  if (isNaN(d.getTime())) return v
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

function weeksFrom(v: string): string {
  const diff = new Date(v).getTime() - Date.now()
  if (diff <= 0) return ''
  return `약 ${Math.ceil(diff / (7 * 24 * 60 * 60 * 1000))}주 후`
}

function parseCond(s: string | null): { [k: string]: string } {
  const r: { [k: string]: string } = {}
  if (!s) return r
  for (const p of s.split('/').map((x) => x.trim())) {
    if (p.startsWith('눈:')) r.eyes = p.slice(2).trim()
    else if (p.startsWith('귀:')) r.ears = p.slice(2).trim()
    else if (p.startsWith('치아:')) r.teeth = p.slice(3).trim()
    else if (p.startsWith('발톱:')) r.nail = p.slice(3).trim()
  }
  return r
}

function isIssue(v: string | null): boolean {
  if (!v) return false
  return !['좋음', '깨끗함', '없음', '적당함', '양호'].some((g) => v.includes(g))
}

// ─── 섹션 헤더 ───
const SH = ({ children }: { children: string }) => (
  <p style={{ fontSize: 10, letterSpacing: '0.1em', fontWeight: 400, color: C.sub, textTransform: 'uppercase' as const, marginBottom: 16 }}>
    {children}
  </p>
)

// ─── 기록 카드 ───
function RecordCard({ rec, expanded, onToggle, lang, productSummaryMap, productCategoryMap, trMap, fullDate = false, hideHomeCare = false }: { rec: Rec; expanded: boolean; onToggle: () => void; lang: Lang; productSummaryMap: Record<string, string>; productCategoryMap: Record<string, string>; trMap: Record<string, string>; fullDate?: boolean; hideHomeCare?: boolean }) {
  const t = T[lang]
  const rawSvc = rec.service ?? rec.service_type ?? null
  // tSvc/tSpa는 정적 매핑값 처리 → 자유입력 값은 trMap으로 추가 번역
  const svc = rawSvc ? tr(tSvc(rawSvc, lang), trMap, lang) : null
  const spa = rec.spa_level
    ? { ...SPA[rec.spa_level], label: tr(tSpa(rec.spa_level, lang), trMap, lang) }
    : null
  const cond = parseCond(rec.condition_status)
  // 엉킴 라벨 중복 제거: '엉킴: 겨드랑이' → '겨드랑이'
  const coatValue = rec.coat_status
    ? rec.coat_status.replace(/^\s*엉킴\s*:\s*/, '').trim() || null
    : null
  // 한국어 fallback '깨끗함' 을 언어별로 치환
  const cleanFallback = t.clean
  const translate = (v: string | null): string => {
    if (!v) return cleanFallback
    if (v === '깨끗함' || v === '없음' || v === '양호') return cleanFallback
    return tr(v, trMap, lang) || v
  }
  // 6개 행 항상 표시 — 값 없으면 '깨끗함'으로 기본 표시
  const bodyItems = [
    { label: t.skin, value: translate(rec.skin_status) },
    { label: t.coat, value: translate(coatValue) },
    { label: t.eyes, value: translate(cond.eyes) },
    { label: t.ears, value: translate(cond.ears) },
    { label: t.teeth, value: translate(cond.teeth) },
    { label: t.nail, value: translate(cond.nail) },
  ]

  const rawTips = rec.next_care_guide
    ? rec.next_care_guide.split('\n').map((s) => s.trim()).filter(Boolean)
    : []
  const tips = rawTips.map((tip) => tr(tip, trMap, lang))

  const nextDate = rec.next_visit_date ? fmtDate(rec.next_visit_date) : null
  const nextWeeksN = rec.next_visit_date ? Math.ceil((new Date(rec.next_visit_date).getTime() - Date.now()) / (7 * 24 * 60 * 60 * 1000)) : 0
  const nextWeeks = nextWeeksN > 0 ? T[lang].inWeeks.replace('{n}', String(nextWeeksN)) : ''
  const weight = rec.weight ? `${rec.weight}kg` : null

  // care_actions 파싱 → 카테고리별 그룹
  type ProductItem = { label: string; summary: string | null }
  const productItems = (rec.care_actions ?? '')
    .split(',')
    .map((raw) => raw.trim())
    .filter(Boolean)
  const productsByCat: Record<string, ProductItem[]> = {}
  for (const label of productItems) {
    const productName = label.replace(/\s*\([^)]*\)\s*$/, '').trim()
    const cat = productCategoryMap[productName] || '기타'
    const summary = productSummaryMap[productName] || null
    if (!productsByCat[cat]) productsByCat[cat] = []
    productsByCat[cat].push({ label, summary })
  }

  return (
    <div style={{ background: C.card, borderTop: `1px solid ${C.border}` }}>
      {/* 날짜 헤더 */}
      <button
        type="button"
        onClick={onToggle}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '18px 20px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
        }}
      >
        <div>
          <p style={{ fontSize: 13, fontWeight: 400, color: C.text, letterSpacing: '0.08em' }}>
            {fullDate ? fmtDate(rec.visit_date) : fmtShort(rec.visit_date)}
          </p>
          <p style={{ fontSize: 11, color: C.sub, marginTop: 4, letterSpacing: '0.05em' }}>
            {[svc, spa ? spa.label : null, weight].filter(Boolean).join('  ·  ')}
          </p>
        </div>
        <span style={{ fontSize: 8, color: C.gold, transition: 'transform 0.3s ease', transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
          ▼
        </span>
      </button>

      {/* 상세 */}
      {expanded && (
        <div style={{ padding: '0 20px 28px' }}>
          <div style={{ height: 1, background: C.line, marginBottom: 24 }} />

          {/* SERVICE */}
          {svc && (
            <div style={{ marginBottom: 28 }}>
              <SH>Service</SH>
              <p style={{ fontSize: 15, fontWeight: 300, color: C.text, letterSpacing: '0.03em' }}>
                {svc}
              </p>
              {spa && (
                <div
                  style={{
                    marginTop: 12,
                    padding: '14px 16px',
                    background: C.cream,
                    border: `1px solid ${C.gold}`,
                    borderLeft: `3px solid ${C.gold}`,
                  }}
                >
                  <p
                    style={{
                      fontSize: 12,
                      color: C.gold,
                      letterSpacing: '0.15em',
                      fontWeight: 500,
                    }}
                  >
                    {spa.label}
                  </p>
                  {spa.desc && (
                    <p style={{ fontSize: 11, color: C.sub, marginTop: 4, letterSpacing: '0.02em' }}>
                      {tr(spa.desc, trMap, lang)}
                    </p>
                  )}
                  {/* 스파코스에서 사용한 제품 — 스파/팩 카테고리 제품 */}
                  {(() => {
                    const spaList = productsByCat['스파'] ?? []
                    const packList = productsByCat['팩'] ?? []
                    if (spaList.length === 0 && packList.length === 0) return null
                    return (
                      <div
                        style={{
                          marginTop: 12,
                          paddingTop: 12,
                          borderTop: `1px solid ${C.border}`,
                        }}
                      >
                        {[
                          { label: '스파', items: spaList },
                          { label: '팩', items: packList },
                        ].map(({ label, items }) => {
                          if (items.length === 0) return null
                          return (
                            <div key={label} style={{ display: 'flex', alignItems: 'baseline', padding: '4px 0' }}>
                              <span style={{ width: 44, fontSize: 11, color: C.sub, flexShrink: 0, letterSpacing: '0.05em' }}>
                                {tr(label, trMap, lang)}
                              </span>
                              <div style={{ flex: 1 }}>
                                {items.map((p, i) => (
                                  <div key={i} style={{ marginBottom: i < items.length - 1 ? 6 : 0 }}>
                                    <p
                                      style={{
                                        fontSize: 12,
                                        color: C.gold,
                                        lineHeight: 1.7,
                                      }}
                                    >
                                      {tr(p.label, trMap, lang)}
                                    </p>
                                    {p.summary && (
                                      <p
                                        style={{
                                          fontSize: 11,
                                          color: C.sub,
                                          lineHeight: 1.6,
                                          fontWeight: 300,
                                          marginTop: 2,
                                        }}
                                      >
                                        {tr(p.summary, trMap, lang)}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )
                  })()}
                </div>
              )}
              {/* 몸무게는 헤더 날짜 옆에만 표시 (중복 제거) */}
            </div>
          )}

          {/* PRODUCTS — 카테고리별 표시 (스파/팩은 SERVICE 카드 내부에 표시됨) */}
          {(() => {
            const grouped = productsByCat

            // 표시 규칙:
            // 항상 표시 (빈 경우 '—'): 샴푸, 린스
            // 값 있을 때만 표시: 피부케어, 피모케어, 위생관리, 기타
            const ALWAYS = ['샴푸', '린스']
            const ON_VALUE = ['피부케어', '피모케어', '위생관리', '기타']

            const orderedCats: string[] = []
            for (const c of ALWAYS) orderedCats.push(c)
            for (const c of ON_VALUE) {
              if ((grouped[c]?.length ?? 0) > 0) orderedCats.push(c)
            }

            if (orderedCats.length === 0) return null

            return (
              <div style={{ marginBottom: 28 }}>
                <SH>Products</SH>
                {orderedCats.map((cat) => {
                  const list = grouped[cat] ?? []
                  return (
                    <div key={cat} style={{ padding: '10px 0', borderBottom: `1px solid ${C.line}` }}>
                      <div className="flex items-baseline">
                        <span style={{ minWidth: 60, fontSize: 13, color: '#8A8A7A', letterSpacing: '0.05em', flexShrink: 0 }}>
                          {tr(cat, trMap, lang)}
                        </span>
                        <div style={{ flex: 1 }}>
                          {list.length === 0 ? (
                            <span style={{ fontSize: 13, color: '#D0D0D0' }}>—</span>
                          ) : (
                            list.map((p, i) => (
                              <div key={i} style={{ marginBottom: i < list.length - 1 ? 6 : 0 }}>
                                <p style={{ fontSize: 13, color: C.text, lineHeight: 1.6, fontWeight: 400 }}>{tr(p.label, trMap, lang)}</p>
                                {p.summary && (
                                  <p style={{ fontSize: 11, color: C.sub, lineHeight: 1.6, fontWeight: 300, marginTop: 2 }}>
                                    {tr(p.summary, trMap, lang)}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          })()}

          {/* CONDITION — 6개 항목 항상 표시, 색상 통일 */}
          <div style={{ marginBottom: 28 }}>
            <SH>Condition</SH>
            {bodyItems.map((item) => (
              <div
                key={item.label}
                className="flex items-baseline"
                style={{ padding: '10px 0', borderBottom: `1px solid ${C.line}` }}
              >
                <span style={{ minWidth: 60, fontSize: 13, color: '#8A8A7A', letterSpacing: '0.05em', textTransform: 'uppercase' as const, flexShrink: 0 }}>
                  {item.label}
                </span>
                <span style={{
                  fontSize: 13,
                  color: C.text,
                  fontWeight: 300,
                  lineHeight: 1.7,
                }}>
                  {item.value}
                </span>
              </div>
            ))}
          </div>

          {/* NEXT VISIT */}
          {(nextDate || rec.next_visit_recommendation) && (
            <div style={{ marginBottom: 32, padding: '28px 0', borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`, textAlign: 'center' }}>
              <SH>Next Visit</SH>
              {nextDate && (
                <p style={{ fontSize: 24, fontWeight: 300, color: C.text, letterSpacing: '0.06em' }}>
                  {nextDate}
                </p>
              )}
              {nextWeeks && (
                <p style={{ fontSize: 10, color: C.sub, marginTop: 8, letterSpacing: '0.15em' }}>{nextWeeks}</p>
              )}
              {!nextDate && rec.next_visit_recommendation && (
                <p style={{ fontSize: 13, color: C.text, fontWeight: 300, lineHeight: 2 }}>{tr(rec.next_visit_recommendation, trMap, lang)}</p>
              )}
            </div>
          )}

          {/* MESSAGE */}
          {rec.comment && (
            <div style={{ padding: '24px', background: C.cream, marginTop: 8 }}>
              <SH>Message</SH>
              <p style={{ fontSize: 13, color: C.text, lineHeight: 2, whiteSpace: 'pre-wrap', fontWeight: 300 }}>
                {tr(rec.comment, trMap, lang)}
              </p>
            </div>
          )}

          {/* HOME CARE */}
          {/* 시즌 기간에는 숨김 — 겨울 홈케어/살롱 케어 카드가 대신 노출됨 */}
          {!hideHomeCare && tips.length > 0 && (
            <div style={{ marginTop: 28 }}>
              <SH>{t.homeCare}</SH>
              {tips.map((tip, i) => (
                <div key={i} style={{ padding: '10px 0', borderBottom: `1px solid ${C.line}`, display: 'flex', gap: 10 }}>
                  <span style={{ color: C.gold, fontSize: 13, flexShrink: 0 }}>—</span>
                  <p style={{ fontSize: 13, color: C.text, lineHeight: 1.8, fontWeight: 300 }}>{tip}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── 메인 ───
export default function ReportClient({
  guardianName,
  pets,
  records,
  productSummaryMap = {},
  productCategoryMap = {},
}: {
  guardianName: string | null
  pets: Pet[]
  records: Rec[]
  productSummaryMap?: Record<string, string>
  productCategoryMap?: Record<string, string>
}) {
  const [lang, setLang] = useLang()
  const t = T[lang]
  // 시즌 장식 (12월: 크리스마스 / 1월: 겨울 — 자동 전환, 그 외 기간은 null)
  const season = useSeason()
  // 헤더 글자색 — 시즌에는 버건디 배경 위 밝은 색
  const H = season ? { text: SEASON_HEADER.text, sub: SEASON_HEADER.sub } : { text: C.text, sub: C.sub }
  // 선택된 반려견 — 기본: 최신 레코드의 pet_id (가장 최근 방문한 아이)
  const [activePetId, setActivePetId] = useState<string | null>(records[0]?.pet_id ?? null)
  const [expandedId, setExpandedId] = useState<string | number | null>(records[0]?.id ?? null)
  const [showPast, setShowPast] = useState(false)

  // 동적 번역 대상 — 모든 레코드에서 번역이 필요한 한국어 문자열 수집
  const translatableTexts = useMemo(() => {
    if (lang === 'ko') return []
    const list: string[] = []
    const CLEAN_SET = new Set(['깨끗함', '없음', '양호'])
    // 정적 매핑 보유 — 자유입력 값일 때만 번역 대상 추가
    const STATIC_SVC = new Set(['목욕관리', '전체미용'])
    const STATIC_SPA = new Set(['basic', 'premium', 'essential', 'deep', 'signature', 'prestige'])

    for (const r of records) {
      // 서비스 (자유입력일 때만)
      if (r.service && !STATIC_SVC.has(r.service)) list.push(r.service)
      if (r.service_type && !STATIC_SVC.has(r.service_type)) list.push(r.service_type)
      // SPA 레벨 (자유입력일 때만)
      if (r.spa_level && !STATIC_SPA.has(r.spa_level)) list.push(r.spa_level)

      // 신체 상태 값
      if (r.skin_status && !CLEAN_SET.has(r.skin_status)) list.push(r.skin_status)
      if (r.coat_status) {
        const v = r.coat_status.replace(/^\s*엉킴\s*:\s*/, '').trim()
        if (v && !CLEAN_SET.has(v)) list.push(v)
      }
      // condition_status 파싱
      if (r.condition_status) {
        for (const p of r.condition_status.split('/').map((x) => x.trim())) {
          const m = p.match(/^(?:눈|귀|치아|발톱)\s*:\s*(.+)$/)
          if (m && m[1] && !CLEAN_SET.has(m[1])) list.push(m[1])
        }
      }

      // 사용 제품 (라벨)
      if (r.care_actions) {
        for (const label of r.care_actions.split(',').map((s) => s.trim()).filter(Boolean)) {
          list.push(label)
        }
      }

      // 홈케어 팁
      if (r.next_care_guide) {
        for (const tip of r.next_care_guide.split('\n').map((s) => s.trim()).filter(Boolean)) {
          list.push(tip)
        }
      }

      // 다음 방문 권장
      if (r.next_visit_recommendation) list.push(r.next_visit_recommendation)

      // 보호자 메시지
      if (r.comment) list.push(r.comment)
    }

    // 제품 카테고리 / 설명도 번역 대상
    for (const cat of Object.values(productCategoryMap)) {
      if (cat) list.push(cat)
    }
    for (const summary of Object.values(productSummaryMap)) {
      if (summary) list.push(summary)
    }

    // SPA 코스 설명 (예: "딥클렌징 & 보습")
    for (const v of Object.values(SPA)) {
      if (v.desc) list.push(v.desc)
    }

    // 스파/팩 인라인 라벨
    list.push('스파', '팩')

    return list
  }, [records, lang, productCategoryMap, productSummaryMap])

  const routeParams = useParams()
  const reportToken =
    typeof routeParams?.token === 'string'
      ? routeParams.token
      : Array.isArray(routeParams?.token)
        ? routeParams.token[0]
        : undefined
  const { map: trMap } = useTranslations(translatableTexts, lang, reportToken)

  // 선택된 반려견 기준으로 필터 (pet_id 없는 레코드는 전체 노출)
  const filtered = activePetId
    ? records.filter((r) => r.pet_id === activePetId)
    : records
  const latest = filtered[0]
  const past = filtered.slice(1)
  // 겨울 케어 카드는 시즌 기간 + 최신 방문일이 12월·1월일 때만 홈케어 자리에 노출.
  // 그 외(가을 방문 기록, 지난 기록)는 스태프가 남긴 원래 홈케어 팁을 그대로 보여준다.
  const latestMonth = latest?.visit_date ? Number(latest.visit_date.slice(5, 7)) : 0
  const showWinterCare = !!season && (latestMonth === 12 || latestMonth === 1)
  const currentPet = pets.find((p) => p.id === activePetId)
  const petName = currentPet?.name ?? latest?.pet_name ?? '반려견'

  return (
    <div style={{ minHeight: '100vh', background: C.bg, paddingBottom: 80 }}>

      {/* ═══ 헤더 ═══ */}
      <header style={{ background: season ? C.bg : C.cream, position: 'relative', borderBottom: season ? 'none' : `1px solid ${C.gold}` }}>
        <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 2, display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* 언어 전환 */}
          {(['KO', 'EN', 'JA'] as const).map((l) => {
            const key = l.toLowerCase() as Lang
            const active = lang === key
            return (
              <button
                key={l}
                type="button"
                onClick={() => setLang(key)}
                style={{
                  fontSize: 10, letterSpacing: '0.15em', fontWeight: 300, padding: 0,
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: active ? H.text : H.sub,
                  borderBottom: active ? `1px solid ${C.gold}` : '1px solid transparent',
                  paddingBottom: 2, transition: 'all 0.3s ease',
                }}
              >
                {l}
              </button>
            )
          })}
        </div>

        {/* 시즌에는 이 영역만 버건디 배경 + 장식 (반려견 전환 탭은 기존 그대로) */}
        <div style={season ? { position: 'relative', background: SEASON_HEADER.bg } : undefined}>
        {season && <SeasonHeaderDecor season={season} />}
        <div className="mx-auto max-w-[480px] text-center" style={{ position: 'relative', padding: season ? '60px 24px 104px' : '60px 24px 48px' }}>
          {/* 로고 */}
          <p style={{ fontSize: 10, letterSpacing: '0.4em', fontWeight: 300, color: H.sub }}>
            SALON DE DAZUL
          </p>

          {/* 골드 라인 */}
          <div className="mx-auto" style={{ width: 32, height: 1, background: C.gold, margin: '16px auto' }} />

          <p style={{ fontSize: 12, fontStyle: 'italic', letterSpacing: '0.2em', color: season === 'christmas' ? C.gold : H.sub }}>
            {season === 'christmas' ? 'Christmas Edition' : 'Wellness Care Journal'}
          </p>

          {/* 반려견 이름 */}
          <h1 style={{ fontSize: 48, fontWeight: 200, letterSpacing: '0.1em', color: H.text, lineHeight: 1.1, marginTop: 32 }}>
            {petName}
          </h1>

          {/* 날짜 */}
          {latest?.visit_date && (
            <p style={{ fontSize: 11, color: H.sub, letterSpacing: '0.2em', marginTop: 20 }}>
              {fmtShort(latest.visit_date)}
            </p>
          )}

          {/* 몸무게 강조 행 + 이전 방문 대비 증감 */}
          {latest?.weight !== null && latest?.weight !== undefined && latest?.weight !== '' && (() => {
            const parseW = (v: unknown): number | null => {
              if (typeof v === 'number' && Number.isFinite(v)) return v
              if (typeof v === 'string' && v.trim()) {
                const n = parseFloat(v)
                return Number.isFinite(n) ? n : null
              }
              return null
            }
            const currentW = parseW(latest.weight)
            // 같은 반려견의 이전 방문 중 weight가 기록된 가장 최근 건
            const prevRec = past.find((r) => parseW(r.weight) !== null)
            const prevW = prevRec ? parseW(prevRec.weight) : null
            const diff = currentW !== null && prevW !== null ? currentW - prevW : null
            // 소수 1자리 반올림
            const diffRounded = diff !== null ? Math.round(diff * 10) / 10 : null
            return (
              <div style={{ marginTop: 16, display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 10 }}>
                <span style={{ fontSize: 10, color: H.sub, letterSpacing: '0.15em' }}>체중</span>
                <span style={{ fontSize: 16, fontWeight: 500, color: H.text, letterSpacing: '0.05em' }}>
                  {latest.weight} kg
                </span>
                {diffRounded !== null && diffRounded !== 0 && (
                  <span
                    style={{
                      fontSize: 11,
                      color: diffRounded > 0 ? '#C9A96E' : '#7A9E8A',
                      letterSpacing: '0.05em',
                    }}
                  >
                    {diffRounded > 0 ? '▲' : '▼'} {diffRounded > 0 ? '+' : ''}{diffRounded}kg
                  </span>
                )}
              </div>
            )
          })()}
        </div>
        </div>

        {/* 다견 가정 — 반려견 전환 탭 */}
        {pets.length > 1 && (
          <div
            className="mx-auto max-w-[480px]"
            style={{
              display: 'flex',
              gap: 24,
              justifyContent: 'center',
              fontSize: 12,
              letterSpacing: '0.1em',
              borderBottom: '1px solid #E8E5E0',
              paddingBottom: 12,
            }}
          >
            {pets.map((p) => {
              const active = p.id === activePetId
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActivePetId(p.id)
                    // 새 반려견의 최신 레코드를 자동 펼치기
                    const nextLatest = records.find((r) => r.pet_id === p.id)
                    setExpandedId(nextLatest?.id ?? null)
                    setShowPast(false)
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: '8px 0',
                    borderBottom: active ? '1px solid #1A1A1A' : '1px solid transparent',
                    color: active ? '#1A1A1A' : '#8A8A7A',
                    fontWeight: active ? 500 : 300,
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                  }}
                >
                  {p.name}
                </button>
              )
            })}
          </div>
        )}
      </header>

      {/* ═══ 기록 ═══ */}
      <main className="mx-auto max-w-[480px]" style={{ padding: '0' }}>
        {/* 오늘의 케어 리포트 — 강조 헤더 */}
        {latest && (
          <>
            <div
              style={{
                background: '#FFFFFF',
                padding: '16px 0',
                textAlign: 'center',
                fontSize: 11,
                letterSpacing: '0.2em',
                color: '#1A1A1A',
                fontWeight: 400,
                marginTop: 32,
              }}
            >
              {t.todaysReport}
            </div>

            <RecordCard
              key={latest.id}
              rec={latest}
              expanded={expandedId === latest.id}
              onToggle={() => setExpandedId(expandedId === latest.id ? null : latest.id)}
              lang={lang}
              productSummaryMap={productSummaryMap}
              productCategoryMap={productCategoryMap}
              trMap={trMap}
              hideHomeCare={showWinterCare}
            />
            {showWinterCare && <WinterCare lang={lang} />}
          </>
        )}

        {/* 지난 방문 기록 토글 */}
        {past.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setShowPast((v) => !v)}
              style={{
                width: '100%',
                borderTop: `1px solid ${C.border}`,
                borderBottom: `1px solid ${C.border}`,
                background: 'transparent',
                padding: '16px 24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 11,
                letterSpacing: '0.15em',
                color: C.sub,
                cursor: 'pointer',
                marginTop: 24,
              }}
            >
              <span>{t.pastVisits} ({past.length})</span>
              <span style={{ color: C.gold, fontSize: 9, transition: 'transform 0.3s ease', transform: showPast ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                ▼
              </span>
            </button>

            {showPast && past.map((rec) => (
              <RecordCard
                key={rec.id}
                rec={rec}
                expanded={expandedId === rec.id}
                onToggle={() => setExpandedId(expandedId === rec.id ? null : rec.id)}
                lang={lang}
                productSummaryMap={productSummaryMap}
                productCategoryMap={productCategoryMap}
                trMap={trMap}
                fullDate
              />
            ))}
          </>
        )}

        {season && <SeasonGreeting season={season} lang={lang} />}

        {/* Signoff — 항상 하단 고정 */}
        <div
          style={{
            textAlign: 'center',
            marginTop: season ? 8 : 48,
            padding: '32px 24px 16px',
            fontSize: 11,
            color: '#8A8A7A',
            lineHeight: 2,
          }}
        >
          <p>{t.signoff1}</p>
          <p>{t.signoff2}</p>
          <p style={{ color: '#C9A96E', letterSpacing: '0.15em', marginTop: 12 }}>{t.signoffSalon}</p>
        </div>
      </main>
    </div>
  )
}
