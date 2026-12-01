// 语言练习工具数据：五十音（平假名/片假名/罗马音）与常见拗音、以及韩语数字词表。
// 纯前端查表与规则实现，数据按通行罗马字(赫本式)与韩语标准整理。

// 清音 + 浊音 + 半浊音 + 拗音：每项 { hi:平假名, ka:片假名, ro:罗马音 }
module.exports.kana = [
  // 元音
  { hi: 'あ', ka: 'ア', ro: 'a' }, { hi: 'い', ka: 'イ', ro: 'i' }, { hi: 'う', ka: 'ウ', ro: 'u' }, { hi: 'え', ka: 'エ', ro: 'e' }, { hi: 'お', ka: 'オ', ro: 'o' },
  // か行 / が行
  { hi: 'か', ka: 'カ', ro: 'ka' }, { hi: 'き', ka: 'キ', ro: 'ki' }, { hi: 'く', ka: 'ク', ro: 'ku' }, { hi: 'け', ka: 'ケ', ro: 'ke' }, { hi: 'こ', ka: 'コ', ro: 'ko' },
  { hi: 'が', ka: 'ガ', ro: 'ga' }, { hi: 'ぎ', ka: 'ギ', ro: 'gi' }, { hi: 'ぐ', ka: 'グ', ro: 'gu' }, { hi: 'げ', ka: 'ゲ', ro: 'ge' }, { hi: 'ご', ka: 'ゴ', ro: 'go' },
  // さ行 / ざ行
  { hi: 'さ', ka: 'サ', ro: 'sa' }, { hi: 'し', ka: 'シ', ro: 'shi' }, { hi: 'す', ka: 'ス', ro: 'su' }, { hi: 'せ', ka: 'セ', ro: 'se' }, { hi: 'そ', ka: 'ソ', ro: 'so' },
  { hi: 'ざ', ka: 'ザ', ro: 'za' }, { hi: 'じ', ka: 'ジ', ro: 'ji' }, { hi: 'ず', ka: 'ズ', ro: 'zu' }, { hi: 'ぜ', ka: 'ゼ', ro: 'ze' }, { hi: 'ぞ', ka: 'ゾ', ro: 'zo' },
  // た行 / だ行
  { hi: 'た', ka: 'タ', ro: 'ta' }, { hi: 'ち', ka: 'チ', ro: 'chi' }, { hi: 'つ', ka: 'ツ', ro: 'tsu' }, { hi: 'て', ka: 'テ', ro: 'te' }, { hi: 'と', ka: 'ト', ro: 'to' },
  { hi: 'だ', ka: 'ダ', ro: 'da' }, { hi: 'ぢ', ka: 'ヂ', ro: 'ji' }, { hi: 'づ', ka: 'ヅ', ro: 'zu' }, { hi: 'で', ka: 'デ', ro: 'de' }, { hi: 'ど', ka: 'ド', ro: 'do' },
  // な行
  { hi: 'な', ka: 'ナ', ro: 'na' }, { hi: 'に', ka: 'ニ', ro: 'ni' }, { hi: 'ぬ', ka: 'ヌ', ro: 'nu' }, { hi: 'ね', ka: 'ネ', ro: 'ne' }, { hi: 'の', ka: 'ノ', ro: 'no' },
  // は行 / ば行 / ぱ行
  { hi: 'は', ka: 'ハ', ro: 'ha' }, { hi: 'ひ', ka: 'ヒ', ro: 'hi' }, { hi: 'ふ', ka: 'フ', ro: 'fu' }, { hi: 'へ', ka: 'ヘ', ro: 'he' }, { hi: 'ほ', ka: 'ホ', ro: 'ho' },
  { hi: 'ば', ka: 'バ', ro: 'ba' }, { hi: 'び', ka: 'ビ', ro: 'bi' }, { hi: 'ぶ', ka: 'ブ', ro: 'bu' }, { hi: 'べ', ka: 'ベ', ro: 'be' }, { hi: 'ぼ', ka: 'ボ', ro: 'bo' },
  { hi: 'ぱ', ka: 'パ', ro: 'pa' }, { hi: 'ぴ', ka: 'ピ', ro: 'pi' }, { hi: 'ぷ', ka: 'プ', ro: 'pu' }, { hi: 'ぺ', ka: 'ペ', ro: 'pe' }, { hi: 'ぽ', ka: 'ポ', ro: 'po' },
  // ま行
  { hi: 'ま', ka: 'マ', ro: 'ma' }, { hi: 'み', ka: 'ミ', ro: 'mi' }, { hi: 'む', ka: 'ム', ro: 'mu' }, { hi: 'め', ka: 'メ', ro: 'me' }, { hi: 'も', ka: 'モ', ro: 'mo' },
  // や行
  { hi: 'や', ka: 'ヤ', ro: 'ya' }, { hi: 'ゆ', ka: 'ユ', ro: 'yu' }, { hi: 'よ', ka: 'ヨ', ro: 'yo' },
  // ら行
  { hi: 'ら', ka: 'ラ', ro: 'ra' }, { hi: 'り', ka: 'リ', ro: 'ri' }, { hi: 'る', ka: 'ル', ro: 'ru' }, { hi: 'れ', ka: 'レ', ro: 're' }, { hi: 'ろ', ka: 'ロ', ro: 'ro' },
  // わ / ん
  { hi: 'わ', ka: 'ワ', ro: 'wa' }, { hi: 'を', ka: 'ヲ', ro: 'wo' }, { hi: 'ん', ka: 'ン', ro: 'n' },
  // 拗音
  { hi: 'しゃ', ka: 'シャ', ro: 'sha' }, { hi: 'しゅ', ka: 'シュ', ro: 'shu' }, { hi: 'しょ', ka: 'ショ', ro: 'sho' },
  { hi: 'ちゃ', ka: 'チャ', ro: 'cha' }, { hi: 'ちゅ', ka: 'チュ', ro: 'chu' }, { hi: 'ちょ', ka: 'チョ', ro: 'cho' },
  { hi: 'にゃ', ka: 'ニャ', ro: 'nya' }, { hi: 'にゅ', ka: 'ニュ', ro: 'nyu' }, { hi: 'にょ', ka: 'ニョ', ro: 'nyo' },
  { hi: 'ひゃ', ka: 'ヒャ', ro: 'hya' }, { hi: 'ひゅ', ka: 'ヒュ', ro: 'hyu' }, { hi: 'ひょ', ka: 'ヒョ', ro: 'hyo' },
  { hi: 'みゃ', ka: 'ミャ', ro: 'mya' }, { hi: 'みゅ', ka: 'ミュ', ro: 'myu' }, { hi: 'みょ', ka: 'ミョ', ro: 'myo' },
  { hi: 'りゃ', ka: 'リャ', ro: 'rya' }, { hi: 'りゅ', ka: 'リュ', ro: 'ryu' }, { hi: 'りょ', ka: 'リョ', ro: 'ryo' },
  { hi: 'ぎゃ', ka: 'ギャ', ro: 'gya' }, { hi: 'ぎゅ', ka: 'ギュ', ro: 'gyu' }, { hi: 'ぎょ', ka: 'ギョ', ro: 'gyo' },
  { hi: 'じゃ', ka: 'ジャ', ro: 'ja' }, { hi: 'じゅ', ka: 'ジュ', ro: 'ju' }, { hi: 'じょ', ka: 'ジョ', ro: 'jo' },
  { hi: 'びゃ', ka: 'ビャ', ro: 'bya' }, { hi: 'びゅ', ka: 'ビュ', ro: 'byu' }, { hi: 'びょ', ka: 'ビョ', ro: 'byo' },
  { hi: 'ぴゃ', ka: 'ピャ', ro: 'pya' }, { hi: 'ぴゅ', ka: 'ピュ', ro: 'pyu' }, { hi: 'ぴょ', ka: 'ピョ', ro: 'pyo' }
];

// 韩语固有数词 1~10 与十位；汉字数词数字与单位。
module.exports.korNative = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
module.exports.korNativeTens = ['', '', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
module.exports.korSinoDigit = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
// 万以下单位（千/百/十）；分组单位（万/亿/兆）
module.exports.korSinoSmallUnit = ['', '십', '백', '천'];
module.exports.korSinoGroupUnit = ['', '만', '억', '조'];
