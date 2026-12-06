// flow.js — shared by the opening and every room.
// Which animal you are and which rooms are left travel in the page address after "#",
// e.g. koala.html#owl-bat-koala-1  =  you are the owl, rooms are bat then koala, now on room 1.
(function () {
  const ANIMALS = {
    rhino: { name: 'Rhino', hp: 150, fog: 0.6, head: 'assets/animals/head-rhino.webp', paws: 'assets/animals/paws-rhino.webp', fly: false },
    owl:   { name: 'Owl',   hp: 100, fog: 1.0, head: 'assets/animals/head-owl.webp',   paws: 'assets/animals/paws-owl.webp',   fly: true },
    bat:   { name: 'Bat',   hp: 80,  fog: 1.2, head: 'assets/animals/head-bat.webp',   paws: 'assets/animals/paws-bat.webp',   fly: true },
    koala: { name: 'Koala', hp: 120, fog: 0,   head: 'assets/animals/head-koala.webp', paws: 'assets/animals/paws-koala.webp', fly: false },
  };
  const ROOMS = { bat: 'bat.html', koala: 'koala.html' };   // rooms that are ready so far

  function read(defaultAnimal, thisRoom) {
    const parts = (location.hash || '').replace('#', '').split('-').filter(Boolean);
    let animal = parts[0], rooms = parts.slice(1, -1), i = +parts[parts.length - 1];
    if (!ANIMALS[animal]) animal = defaultAnimal;
    if (!rooms.length || isNaN(i)) { rooms = [thisRoom]; i = 0; }
    return { animal, rooms, i };
  }
  const hashFor = (animal, rooms, i) => '#' + [animal, ...rooms, i].join('-');

  window.FLOW = {
    ANIMALS, ROOMS,
    // called by the opening once a sticker is peeled
    start(animal) {
      const rooms = Object.keys(ROOMS).sort(() => Math.random() - 0.5);
      location.href = ROOMS[rooms[0]] + hashFor(animal, rooms, 0);
    },
    // called by a room when it loads
    here(defaultAnimal, thisRoom) {
      const s = read(defaultAnimal, thisRoom);
      return { ...s, info: ANIMALS[s.animal], last: s.i >= s.rooms.length - 1 };
    },
    // called by a room when its exit door is walked through
    next(state) {
      if (state.last) { location.href = 'index.html#end'; return; }
      const i = state.i + 1;
      location.href = ROOMS[state.rooms[i]] + hashFor(state.animal, state.rooms, i);
    },
    // test helper: same room, different animal
    swap(state, animal) { location.hash = hashFor(animal, state.rooms, state.i); location.reload(); },
  };
})();
