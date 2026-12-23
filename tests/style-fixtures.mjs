// Controlled examples with known register and contrast. Nothing is taken from a community or user.
const sets = {
  ko: [
    ['friendly', '그림의 색이 차분해 보여요.'],
    ['friendly', '비가 그친 뒤라 상쾌하네요!'],
    ['friendly', '이 부분도 멋진 것 같아요.'],
    ['friendly', '생각보다 어렵지 않더라고요.'],
    ['friendly', '이 순서로 비교하면 되겠죠?'],
    ['polite', '이 정리는 비교에 유용합니다.'],
    ['polite', '결과를 차근차근 살폈습니다.'],
    ['casual', '그렇게 보면 차이가 있구나.'],
    ['casual', '다른 색도 잘 어울리겠다!'],
    ['casual', '이 부분은 정말 눈에 띄네.']
  ],
  ja: [
    ['friendly', '雨が上がると気持ちがいいですね。'],
    ['friendly', '夕方は風がやさしいですよね！'],
    ['polite', '要点が分かりやすいです。'],
    ['polite', '全体の違いがよく分かりました。'],
    ['polite', '右から順番に確認します。'],
    ['polite', 'この条件には当てはまりません。'],
    ['casual', '別の色もよさそうかも。'],
    ['casual', '最初はこの順でいいかな？'],
    ['casual', 'ゆっくり読むと分かりやすいね。'],
    ['casual', 'ここがいちばん見やすいよ。']
  ]
};
const objects = {
  ko: ['숲', '강', '빛', '그림', '우산', '도구', '공원', '의자', '지도', '연필'],
  ja: ['森', '川', '光', '絵', '傘', '道具', '公園', '椅子', '地図', '鉛筆']
};
export const fixtureProfiles = Object.fromEntries(Object.entries(sets).map(([locale, profiles]) => [
  locale, profiles.map(([register, text], index) => ({
    name: `${locale}-sample-${index + 1}`, register,
    samples: objects[locale].map(object => `${object}：${text}`)
  }))
]));

export function syntheticRows(size, locale = 'ko') {
  const rows = fixtureProfiles[locale];
  return Array.from({ length: size }, (_, index) => {
    const group = rows[index % rows.length];
    const body = group.samples[Math.floor(index / rows.length) % group.samples.length];
    const mark = ['✨', '🙂', '', ''][index % 4];
    return `${locale === 'ko' ? '예시' : '例文'} ${index}：${body}${mark}`;
  });
}
