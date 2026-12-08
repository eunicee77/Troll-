// flow.js — shared by the opening and every room.
// Which animal you are and which rooms are left travel in the page address after "#",
// e.g. koala.html#owl-bat-koala-artefact-1  =  you are the owl, rooms are bat, koala, artefact; now on room 1 (koala).
// 12/8：开场 → 房间 1–4 随机抽 2 个 → 房间 5（Artefact）→ 结局 BE → 自动回开头。
// 页面可以在根目录（Eunice）也可以在 olivia/ 里，所以所有路径都从这个文件的位置算。
(function () {
  const BASE = new URL('..', document.currentScript.src).href;   // opening-test/ 根目录
  const A = f => BASE + 'assets/animals/' + f;
  const ANIMALS = {
    rhino: { name: 'Rhino', hp: 150, fog: 0.6, head: A('head-rhino.webp'), paws: A('paws-rhino.webp'), fly: false },
    owl:   { name: 'Owl',   hp: 100, fog: 1.0, head: A('head-owl.webp'),   paws: A('paws-owl.webp'),   fly: true },
    bat:   { name: 'Bat',   hp: 80,  fog: 1.2, head: A('head-bat.webp'),   paws: A('paws-bat.webp'),   fly: true },
    koala: { name: 'Koala', hp: 120, fog: 0,   head: A('head-koala.webp'), paws: A('paws-koala.webp'), fly: false },
  };
  // 房间 1–4 随机抽 2 个；房间 5 永远最后
  const ROOMS = { quake: 'olivia/quake.html', dark: 'olivia/dark.html', bat: 'bat.html', koala: 'koala.html' };
  const LAST = { artefact: 'olivia/artefact.html' };
  const PAGE = { ...ROOMS, ...LAST };
  const PICK = 2;
  const ENDING = 'ending/index.html';

  // 12/8：网页版（claude.ai）换页时会把 # 后面的东西弄丢，所以同时存一份在浏览器里（sessionStorage）
  const KEY = 'troll-flow';
  // window.name 换页也会留着（网页版里 sessionStorage 可能用不了），三个地方都存
  const save = st => { const j = JSON.stringify(st); try { sessionStorage.setItem(KEY, j); } catch (e) {} try { window.name = KEY + ':' + j; } catch (e) {} };
  const load = () => {
    try { const j = sessionStorage.getItem(KEY); if (j && j !== 'null') return JSON.parse(j); } catch (e) {}
    try { if (window.name.startsWith(KEY + ':')) return JSON.parse(window.name.slice(KEY.length + 1)); } catch (e) {}
    return null; };
  function read(defaultAnimal, thisRoom) {
    const parts = (location.hash || '').replace('#', '').split('-').filter(Boolean);
    let animal = parts[0], rooms = parts.slice(1, -1), i = +parts[parts.length - 1];
    if (ANIMALS[animal] && rooms.length && !isNaN(i)) return { animal, rooms, i };
    const st = load();   // # 丢了：用存着的，只要它说现在就是这个房间
    if (st && ANIMALS[st.animal] && st.rooms && st.rooms[st.i] === thisRoom) return st;
    // 什么都没找到：至少接着去房间 5 和结局，不会停在测试页
    return { animal: ANIMALS[animal] ? animal : defaultAnimal, rooms: thisRoom === 'artefact' ? [thisRoom] : [thisRoom, 'artefact'], i: 0 };
  }
  const go = (animal, rooms, i) => { save({ animal, rooms, i }); location.href = BASE + PAGE[rooms[i]] + hashFor(animal, rooms, i); };
  const hashFor = (animal, rooms, i) => '#' + [animal, ...rooms, i].join('-');

  window.FLOW = {
    ANIMALS, ROOMS, BASE,
    // called by the opening once a sticker is peeled
    start(animal) {
      const rooms = [...Object.keys(ROOMS).sort(() => Math.random() - 0.5).slice(0, PICK), ...Object.keys(LAST)];
      go(animal, rooms, 0);
    },
    // called by a room when it loads
    here(defaultAnimal, thisRoom) {
      const s = read(defaultAnimal, thisRoom);
      return { ...s, room: s.rooms[s.i], info: ANIMALS[s.animal], last: s.i >= s.rooms.length - 1 };
    },
    // called by a room when its exit door is walked through
    next(state) {
      if (state.last) { save(null); location.href = BASE + ENDING + '#' + state.animal; return; }
      go(state.animal, state.rooms, state.i + 1);
    },
    // the ending calls this when it's over
    restart() { location.href = BASE + 'index.html'; },
    // test helper: same room, different animal
    swap(state, animal) { save({ animal, rooms: state.rooms, i: state.i }); location.hash = hashFor(animal, state.rooms, state.i); location.reload(); },
  };
})();
