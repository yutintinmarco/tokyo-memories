'use strict';

const album = {
  cover: {
    src: 'assets/photos/imperial-family.webp',
    alt: '七位家人在東京皇居秋色下的合照',
    label: '皇居 · 七人合照',
  },
  days: [
    {
      date: '11月28日',
      title: '六本木櫸樹坂 · Tokyo Midtown',
      illustration: 1,
      stops: [
        { title: '抵達成田機場', map: ['成田機場', '成田国際空港'], text: '七人乘國泰抵達東京。' },
        { title: '上野 APA 酒店放行李', map: ['上野', '上野駅 東京'] },
        { title: '六本木之丘 · 櫸樹坂', map: ['六本木櫸樹坂', '六本木けやき坂通り 東京'], text: '聖誕市集、櫸樹坂燈飾與東京鐵塔。' },
        { title: '六本木晚餐' },
        { title: 'Tokyo Midtown 聖誕燈飾', map: ['Tokyo Midtown', '東京ミッドタウン 六本木'] },
        { title: '返回上野' },
        { title: '香港機場出發', opening: true },
      ],
    },
    {
      date: '11月29日',
      title: '上野恩賜公園 · 新宿御苑 · 外苑銀杏並木 · 大田黑公園',
      illustration: 0,
      stops: [
        { title: '上野恩賜公園', map: ['上野恩賜公園', '上野恩賜公園 東京'], text: '在上野公園和不忍池一帶散步。' },
        { title: '新宿御苑', map: ['新宿御苑', '新宿御苑 東京'], text: '逛市區庭園看紅葉。' },
        { title: '午餐' },
        { title: '新宿自由購物 · 歌舞伎町', map: ['新宿歌舞伎町', '歌舞伎町 新宿 東京'] },
        { title: '明治神宮外苑銀杏並木', map: ['外苑銀杏並木', '明治神宮外苑 いちょう並木 東京'] },
        { title: '大田黑公園夜楓', map: ['大田黑公園', '大田黒公園 杉並区'], text: '到荻窪看夜間點燈下的紅葉。' },
        { title: '晚餐' },
        { title: '返回上野酒店' },
      ],
    },
    {
      date: '11月30日',
      title: '東京大學 · 小石川後樂園 · 澀谷 · 原宿 Google Store · 秋葉原',
      illustration: 2,
      stops: [
        { title: '東京大學本鄉校園', map: ['東京大學本鄉校園', '東京大学 本郷キャンパス 東京'], text: '銀杏大道、安田講堂和樹下留影。' },
        { title: '小石川後樂園', map: ['小石川後樂園', '小石川後楽園 文京区'] },
        { title: '澀谷', map: ['澀谷十字路口', '渋谷スクランブル交差点 東京'], text: '八公、十字路口和購物。' },
        { title: '原宿 Google Store', text: '一起製作家庭卡通插畫。' },
        { title: '秋葉原自由活動', map: ['秋葉原', '秋葉原 東京'] },
        { title: '肉屋橫丁 秋葉原店', map: ['肉屋橫丁 秋葉原店', '和牛放題の殿堂 秋葉原 肉屋横丁'], text: '七人一起食燒肉放題。' },
        { title: '返回上野酒店' },
      ],
    },
    {
      date: '12月1日',
      title: '皇居 · 北之丸公園 · 銀座 · 東京站',
      illustration: 1,
      stops: [
        { title: '皇居乾通秋季特別公開', map: ['皇居乾通', '皇居 乾通 東京'], text: '由坂下門入內，沿乾通看秋色。' },
        { title: '北之丸公園', map: ['北之丸公園', '北の丸公園 東京'], text: '賞楓散步。' },
        { title: '銀座自由購物', map: ['銀座', '銀座 東京'] },
        { title: '東京焼肉いのうえ 銀座店', map: ['東京焼肉いのうえ 銀座店', '東京焼肉いのうえ 銀座店'], text: '七人一起食燒肉午餐。' },
        { title: '東京站 · 行幸通 · 丸之內', map: ['東京站 · 丸之內', '東京駅 丸の内駅前広場'], text: '逛東京站一帶，看看行幸通的銀杏和丸之內的燈飾。' },
        { title: '返回上野' },
      ],
    },
    {
      date: '12月2日',
      title: '六義園 · 淺草寺 · 阿美橫町',
      illustration: 4,
      stops: [
        { title: '上野 APA 酒店退房', text: '把行李寄存在酒店。' },
        { title: '六義園日間散步', map: ['六義園', '六義園 文京区'], text: '朝早沿庭園小徑看秋色。' },
        { title: '淺草雷門及淺草寺', map: ['淺草寺', '浅草寺 東京'], text: '由雷門走過仲見世，去淺草寺參拜。' },
        { title: '午餐' },
        { title: '阿美橫町 · 御徒町', map: ['阿美橫町 · 御徒町', 'アメ横 東京'], text: '返上野一帶作最後購物。' },
        { title: '上野酒店取行李', text: 'Team YU 三位取行李準備回港。' },
        { title: '京成上野站 · 成田機場', map: ['京成上野站', '京成上野駅 東京'], text: 'Team YU 乘 Skyliner 前往成田。' },
        { title: 'CX501 成田飛香港', map: ['成田機場', '成田国際空港'], text: 'Team YU 三人回港。' },
      ],
    },
  ],
  postcards: [
    { src: 'assets/otaguro-postcard.webp', label: '大田黑公園', english: 'Ōtaguro Park' },
    { src: 'assets/imperial-postcard.webp', label: '皇居', english: 'Imperial Palace' },
    { src: 'assets/university-postcard.webp', label: '東京大學 · 銀杏樹旁', english: 'The University of Tokyo' },
    { src: 'assets/university-seated-postcard.webp', label: '東京大學 · 銀杏樹下', english: 'The University of Tokyo' },
    { src: 'assets/rikugien-postcard.webp', label: '六義園', english: 'Rikugien Gardens' },
  ],
};


// Keep stored destination indices stable when adding an opening activity.
function journeyStopsInOrder(day) {
  return day.stops.map((stop, index) => ({ stop, index }))
    .sort((a, b) => Number(Boolean(b.stop.opening)) - Number(Boolean(a.stop.opening)));
}
