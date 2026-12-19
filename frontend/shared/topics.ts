// Conversation topics for cafe tables. depth 1 = light, 3 = deeper.
// Balance topics carry two options that people at the table vote on.
import type { Topic, TopicCat } from './types';

export const TOPIC_CAT_LABEL: Record<TopicCat, string> = {
  ice: '가벼운 첫인사',
  year: '연말 돌아보기',
  xmas: '크리스마스 취향',
  goal: '내년 목표',
  balance: '밸런스 게임',
};

const q = (cat: TopicCat, depth: 1 | 2 | 3, text: string): Omit<Topic, 'id'> => ({ cat, depth, text });
const b = (depth: 1 | 2 | 3, text: string, a: string, c: string): Omit<Topic, 'id'> => ({ cat: 'balance', depth, text, options: [a, c] });

const RAW: Omit<Topic, 'id'>[] = [
  // 가벼운 첫인사
  q('ice', 1, '오늘 마시고 싶은 음료는 뭐예요?'),
  q('ice', 1, '겨울 하면 제일 먼저 떠오르는 음식 하나!'),
  q('ice', 1, '요즘 가장 많이 듣는 노래가 있나요?'),
  q('ice', 1, '닉네임은 어떻게 짓게 됐어요?'),
  q('ice', 1, '추운 날 집에 있을 때 제일 좋아하는 것은?'),
  q('ice', 2, '요즘 빠져 있는 취미나 콘텐츠가 있다면?'),
  q('ice', 2, '최근에 소소하게 기분 좋았던 일 하나 알려 주세요'),
  q('ice', 2, '나만 아는 겨울 꿀팁이 있나요?'),
  q('ice', 2, '가장 기억에 남는 첫눈은 언제였어요?'),
  q('ice', 3, '요즘 나를 가장 편하게 해주는 사람이나 장소는?'),
  q('ice', 3, '어릴 적 겨울에 하던 놀이 중 다시 해보고 싶은 것은?'),
  q('ice', 3, '처음 만난 사람과 친해지는 나만의 방법이 있나요?'),
  // 연말 돌아보기
  q('year', 1, '올해를 한 단어로 표현한다면?'),
  q('year', 1, '올해 가장 맛있게 먹은 음식은?'),
  q('year', 1, '올해 가장 많이 쓴 앱이나 물건은?'),
  q('year', 1, '올해 처음 가본 곳이 있나요?'),
  q('year', 2, '올해 새로 시작한 것이 있다면?'),
  q('year', 2, '올해 가장 잘 샀다고 생각하는 물건은?'),
  q('year', 2, '올해 가장 많이 웃었던 순간은 언제였어요?'),
  q('year', 2, '올해 나에게 생긴 작은 변화 하나'),
  q('year', 3, '올해 나를 칭찬하고 싶은 순간은?'),
  q('year', 3, '올해 힘들었지만 잘 버텨낸 일이 있다면?'),
  q('year', 3, '올해 고마웠던 사람에게 한마디 한다면?'),
  q('year', 3, '올해 배운 것 중 가장 오래 기억하고 싶은 것은?'),
  // 크리스마스 취향
  q('xmas', 1, '크리스마스에 꼭 먹는 음식이 있나요?'),
  q('xmas', 1, '가장 좋아하는 캐롤은?'),
  q('xmas', 1, '크리스마스 영화 하나 추천해 주세요'),
  q('xmas', 1, '트리 장식 중 제일 좋아하는 것은?'),
  q('xmas', 2, '지금까지 받은 선물 중 가장 기억에 남는 것은?'),
  q('xmas', 2, '이상적인 크리스마스 하루를 그려 본다면?'),
  q('xmas', 2, '산타가 진짜라고 믿었던 시절 이야기가 있나요?'),
  q('xmas', 2, '올해 크리스마스에 누구와 무엇을 하고 싶어요?'),
  q('xmas', 3, '선물을 줄 때 가장 신경 쓰는 것은?'),
  q('xmas', 3, '크리스마스에 꼭 연락하고 싶은 사람이 있나요?'),
  q('xmas', 3, '나에게 주고 싶은 올해의 크리스마스 선물은?'),
  q('xmas', 3, '가족이나 친구와 만들고 싶은 연말 전통이 있다면?'),
  // 내년 목표
  q('goal', 1, '내년에 가보고 싶은 여행지는?'),
  q('goal', 1, '내년에 배워 보고 싶은 것 하나!'),
  q('goal', 1, '내년에 꼭 사고 싶은 물건이 있나요?'),
  q('goal', 2, '내년에 새로 만들고 싶은 습관은?'),
  q('goal', 2, '내년에 그만두고 싶은 습관은?'),
  q('goal', 2, '내년 이맘때 나는 어떤 모습이면 좋겠어요?'),
  q('goal', 2, '내년에 도전해 보고 싶은 작은 모험은?'),
  q('goal', 3, '내년에 꼭 이루고 싶은 목표 하나와 그 이유는?'),
  q('goal', 3, '내년의 나에게 편지를 쓴다면 첫 문장은?'),
  q('goal', 3, '목표를 지키기 위해 서로 응원해 줄 방법이 있을까요?'),
  // 밸런스 게임
  b(1, '겨울 데이트라면?', '눈사람 만들기', '썰매 타기'),
  b(1, '크리스마스 아침 메뉴는?', '팬케이크', '따뜻한 떡국'),
  b(1, '겨울 음료 하나만 고른다면?', '핫초코', '뱅쇼'),
  b(1, '크리스마스 이브에는?', '집에서 영화 보기', '밖에서 일루미네이션 구경'),
  b(1, '선물 포장은?', '정성껏 직접 포장', '예쁜 쇼핑백에 쏙'),
  b(1, '트리 꼭대기에는?', '반짝이는 별', '귀여운 천사'),
  b(2, '연말 모임 스타일은?', '소수의 친한 사람들', '여럿이 북적북적'),
  b(2, '선물 받는다면?', '갖고 싶던 물건', '손편지와 작은 선물'),
  b(2, '겨울 여행지는?', '눈 내리는 산속 오두막', '따뜻한 남쪽 바다'),
  b(2, '새해 첫날은?', '해돋이 보러 가기', '푹 늦잠 자기'),
  b(3, '내년의 나에게 더 필요한 것은?', '새로운 도전', '충분한 휴식'),
  b(3, '고민이 생기면?', '바로 털어놓는다', '혼자 정리한 뒤 말한다'),
];

export const TOPICS: Topic[] = RAW.map((t, i) => ({ ...t, id: `t${i + 1}` }));

/** Topics get deeper as a table talks more: every 10 messages, one level. */
export const depthFor = (messages: number): 1 | 2 | 3 => (Math.min(3, 1 + Math.floor(messages / 10)) as 1 | 2 | 3);

/** Pick an unused topic at `depth`, falling back to any unused one; resets `used` when exhausted. */
export function pickTopic(depth: 1 | 2 | 3, used: Set<string>): Topic {
  let pool = TOPICS.filter((t) => t.depth === depth && !used.has(t.id));
  if (!pool.length) pool = TOPICS.filter((t) => !used.has(t.id));
  if (!pool.length) {
    used.clear();
    pool = TOPICS.filter((t) => t.depth === depth);
  }
  const t = pool[Math.floor(Math.random() * pool.length)];
  used.add(t.id);
  return t;
}
