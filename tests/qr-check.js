// 临时验证脚本：qr-encode.js 生成的矩阵，用 jsQR 独立解码器读回文本比对
const jsQR = require('jsqr');
const { generate } = require('../utils/qr-encode.js');

// 矩阵 → RGBA 位图（每模块 8px，四周 4 模块静区）
function toImageData(modules, size) {
  const scale = 8, quiet = 4;
  const dim = (size + quiet * 2) * scale;
  const data = new Uint8ClampedArray(dim * dim * 4).fill(255);
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    if (!modules[r][c]) continue;
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
      const y = (r + quiet) * scale + dy, x = (c + quiet) * scale + dx;
      const i = (y * dim + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 0;
    }
  }
  return { data, width: dim, height: dim };
}

const cases = [
  'hi',
  '12345678',
  'https://mp.weixin.qq.com',
  'https://example.com/some/path?query=1&x=2#frag',
  '藏宝侠二维码测试',
  'A'.repeat(60),
  '混合 mixed 内容 123 !@#$%^&*() 中文测试',
  'x'.repeat(150)
];
let pass = 0;
cases.forEach(text => {
  try {
    const qr = generate(text);
    const img = toImageData(qr.modules, qr.size);
    const result = jsQR(img.data, img.width, img.height);
    if (result && result.data === text) { pass++; console.log('PASS v' + qr.version, JSON.stringify(text.slice(0, 24))); }
    else console.log('FAIL', JSON.stringify(text.slice(0, 24)), 'decoded=', result && JSON.stringify(result.data.slice(0, 40)));
  } catch (e) {
    console.log('ERROR', JSON.stringify(text.slice(0, 24)), e.message);
  }
});
console.log(pass + '/' + cases.length + ' QR DECODE TESTS PASS');
