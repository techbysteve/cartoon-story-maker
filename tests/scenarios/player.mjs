// Story player: first frame renders, "next" moves to frame 2, "first" returns.
export default async (t) => {
  await t.sleep(2500);
  await t.shot("player-1");
  const read = () => t.eval(`document.querySelector(".swf-stage") && [...document.querySelectorAll(".tfview")].map(e => e.textContent).filter(Boolean)`);
  console.log("texts frame 1", JSON.stringify(await read()));
  // stage is centred: left = (922 - 680) / 2
  const ox = (922 - 680) / 2;
  await t.click(ox + 556, 396);
  await t.sleep(1500);
  await t.shot("player-2");
  console.log("texts frame 2", JSON.stringify(await read()));
  await t.click(ox + 470, 396);
  await t.sleep(1500);
  await t.shot("player-3");
  console.log("texts back on 1", JSON.stringify(await read()));
};
