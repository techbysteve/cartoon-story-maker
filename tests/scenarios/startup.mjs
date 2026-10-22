// The editor boots to its empty state.
export default async (t) => {
  await t.sleep(1500);
  await t.shot("startup");
  const state = await t.eval(`(() => {
    const R = __player.root;
    return {
      frame: R._currentframe,
      label: R.txtFrameIndex1.text,
      bg: R.lib_bg.txt.text,
      main0: R.lib_main0.txt.text,
      bubble0: R.panel_bubble.txt0.text,
      accentVisible: R.AccentPanel._visible,
      accentFirst: R.AccentPanel.S0.keyChar.text,
    };
  })()`);
  console.log(JSON.stringify(state));
};
