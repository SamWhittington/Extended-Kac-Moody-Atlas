// Clean stills of candidate pictures: node scripts/promo/stills.mjs <out> <hash>...
import { record } from './capture.mjs';
const [out, ...hashes] = process.argv.slice(2);
let i = 0;
for (const hash of hashes) {
  await record({
    name: `s${i++}`,
    hash,
    out,
    scene: async (s) => {
      await s.caption(hash);
      await s.frame();
    },
  });
}
