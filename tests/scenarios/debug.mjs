// Ad-hoc inspection: node tests/drive.mjs tests/scenarios/debug.mjs <out> with DEBUG_JS set.
export default async (t) => {
  await t.sleep(1200);
  const js = process.env.DEBUG_JS;
  if (js) console.log(JSON.stringify(await t.eval(js), null, 1));
  if (process.env.DEBUG_SHOT) await t.shot(process.env.DEBUG_SHOT);
};
