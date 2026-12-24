// Player of still images for a timelapse. Plain JavaScript, no build step.
//
//   <div class="tl-player" data-src=".../frames.json" data-title="..."> <img ...poster...> </div>
//   <script src=".../timelapse-player.js" defer></script>
//
// frames.json and the images are written by odc/player_export.py. What is inside the
// element stays on the page until the first image is ready, and if something fails.
//
// The page opens with the image `start` of frames.json (the reference image). The others are
// loaded when the visitor uses the player; play then begins at the first date.
(function () {
  'use strict';

  const STEP_MS = 400; // Time of each image, without the hold before a long gap
  const END_MS = 1200; // Extra time of the last image, before it starts again
  const LOADERS = 4; // Images downloaded at the same time
  const MARK_PX = 6; // The dates have no marks if they would be closer than this
  const YEAR_PX = 40; // Room for the number of a year

  const TEXTS = {
    en: {
      play: 'Play', pause: 'Pause', previous: 'Previous image', next: 'Next image',
      timeline: 'Acquisition date', of: 'of',
      image: 'This image could not be loaded. Check the connection and try again.',
      all: 'The timelapse could not be loaded. Reload the page to try again.',
    },
    pt: {
      play: 'Reproduzir', pause: 'Pausar', previous: 'Imagem anterior', next: 'Próxima imagem',
      timeline: 'Data de aquisição', of: 'de',
      image: 'Não foi possível carregar esta imagem. Verifique a conexão e tente novamente.',
      all: 'Não foi possível carregar o timelapse. Recarregue a página para tentar novamente.',
    },
  };

  const ICONS = {
    play: 'M8 5v14l11-7z',
    pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
    previous: 'M15.5 5v14L6 12z',
    next: 'M8.5 5v14l9.5-7z',
  };

  function element(tag, className, parent) {
    const made = document.createElement(tag);
    made.className = className;
    if (parent) parent.append(made);
    return made;
  }

  function button(name, label, parent, action) {
    const made = element('button', 'tl-button tl-button--' + name, parent);
    made.type = 'button';
    made.addEventListener('click', action);
    face(made, name, label);
    return made;
  }

  function face(target, icon, label) {
    target.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">'
      + '<path fill="currentColor" d="' + ICONS[icon] + '"/></svg>';
    target.setAttribute('aria-label', label);
    target.title = label;
  }

  // Place of each time between the first one (0) and the last one (1)
  function positions(times) {
    const first = times[0];
    const span = Math.max(times[times.length - 1] - first, 1);
    return times.map((time) => (time - first) / span);
  }

  function nearest(places, place) {
    let best = 0;
    places.forEach((p, k) => {
      if (Math.abs(p - place) < Math.abs(places[best] - place)) best = k;
    });
    return best;
  }

  // First days of the years to write below the timeline, at most `room` of them
  function yearMarks(times, room) {
    const first = times[0];
    const last = times[times.length - 1];
    const years = [];
    for (let y = new Date(first).getUTCFullYear() + 1; Date.UTC(y, 0) <= last; y += 1) years.push(y);
    const step = Math.ceil(years.length / Math.max(room, 1));
    return years.filter((y, k) => k % step === 0)
      .map((y) => ({ year: y, place: (Date.UTC(y, 0) - first) / Math.max(last - first, 1) }));
  }

  function start(root, index, base) {
    const language = root.closest('[lang]') ? root.closest('[lang]').lang : 'en';
    const text = TEXTS[language.slice(0, 2)] || TEXTS.en;
    const format = new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' });
    const frames = index.frames;
    const title = root.dataset.title || index.title;
    const times = frames.map((frame) => Date.parse(frame.time + 'Z'));
    const places = positions(times);
    const dates = times.map((time) => format.format(time));
    const severalCameras = new Set(frames.map((frame) => frame.camera)).size > 1;
    const loaded = []; // Promise of each image, asked for only once
    let at = -1; // Image on the page
    let wanted = 0; // Image asked for, on the page as soon as it is loaded
    let untouched = true; // Until the visitor uses the player
    let playing = false;
    let timer = 0;

    function fetchImage(k) {
      const image = new Image();
      image.alt = title + ', ' + dates[k];
      image.src = new URL(frames[k].file, base).href;
      return image.decode().then(() => image);
    }

    function load(k) {
      if (!loaded[k]) {
        loaded[k] = fetchImage(k).catch(() => fetchImage(k)).catch((error) => {
          loaded[k] = undefined; // The next time it is asked for again
          throw error;
        });
      }
      return loaded[k];
    }

    // The date changes together with the image, never before it
    async function show(k) {
      wanted = k;
      root.classList.toggle('tl-waiting', k !== at);
      let image;
      try {
        image = await load(k);
      } catch (error) {
        if (wanted === k) {
          stop();
          wanted = at;
          root.classList.remove('tl-waiting');
          status.textContent = text.image;
        }
        return false;
      }
      if (wanted !== k) return false;
      stage.replaceChildren(image);
      at = k;
      root.classList.remove('tl-waiting');
      status.textContent = '';
      date.textContent = dates[k];
      camera.textContent = severalCameras ? frames[k].camera : '';
      count.textContent = (k + 1) + ' / ' + frames.length;
      marker.style.left = 100 * places[k] + '%';
      timeline.setAttribute('aria-valuenow', k + 1);
      timeline.setAttribute('aria-valuetext', dates[k] + ', ' + (k + 1) + ' ' + text.of + ' ' + frames.length);
      return true;
    }

    function wait() {
      clearTimeout(timer);
      const extra = at === frames.length - 1 ? END_MS : frames[at].hold_ms;
      timer = setTimeout(async () => {
        if (await show((at + 1) % frames.length) && playing) wait();
      }, STEP_MS + extra);
    }

    function stop() {
      if (!playing) return;
      playing = false;
      clearTimeout(timer);
      face(toggle, 'play', text.play);
    }

    async function play() {
      const fromTheStart = untouched;
      use();
      playing = true;
      face(toggle, 'pause', text.pause);
      if (fromTheStart && !(await show(0) && playing)) return;
      wait();
    }

    // The other images are only downloaded for a visitor who wants to see them
    function use() {
      if (!untouched) return;
      untouched = false;
      loadOthers();
    }

    // By hand: from the image asked for, so that quick clicks all count
    function step(by) {
      use();
      stop();
      show((wanted + by + frames.length) % frames.length);
    }

    function go(k) {
      use();
      stop();
      if (k !== wanted) show(k);
    }

    const stage = element('div', 'tl-stage');
    root.style.setProperty('--tl-width', index.width);
    root.style.setProperty('--tl-height', index.height);
    stage.addEventListener('click', () => (playing ? stop() : play()));

    const caption = element('div', 'tl-caption');
    const date = element('span', 'tl-date', caption);
    const camera = element('span', 'tl-camera', caption);
    const count = element('span', 'tl-count', caption);

    const controls = element('div', 'tl-controls');
    button('previous', text.previous, controls, () => step(-1));
    const toggle = button('play', text.play, controls, () => (playing ? stop() : play()));
    button('next', text.next, controls, () => step(1));

    const timeline = element('div', 'tl-timeline', controls);
    timeline.tabIndex = 0;
    timeline.setAttribute('role', 'slider');
    timeline.setAttribute('aria-label', text.timeline);
    timeline.setAttribute('aria-valuemin', 1);
    timeline.setAttribute('aria-valuemax', frames.length);
    const line = element('div', 'tl-line', timeline);
    places.forEach((place) => { element('i', 'tl-tick', line).style.left = 100 * place + '%'; });
    const marker = element('i', 'tl-marker', line);
    const years = element('div', 'tl-years', line);

    const status = element('p', 'tl-status');
    status.setAttribute('role', 'status');

    function point(event) {
      const box = line.getBoundingClientRect();
      go(nearest(places, (event.clientX - box.left) / Math.max(box.width, 1)));
    }
    timeline.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      timeline.setPointerCapture(event.pointerId);
      point(event);
    });
    timeline.addEventListener('pointermove', (event) => {
      if (timeline.hasPointerCapture(event.pointerId)) point(event);
    });

    // Only while the player has the focus: the arrows also move the page
    root.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const onTimeline = event.target === timeline;
      const actions = {
        ArrowLeft: () => step(-1),
        ArrowRight: () => step(1),
        Home: () => go(0),
        End: () => go(frames.length - 1),
      };
      if (onTimeline) {
        actions.ArrowDown = actions.ArrowLeft;
        actions.ArrowUp = actions.ArrowRight;
        actions[' '] = () => (playing ? stop() : play());
      }
      if (!actions[event.key]) return;
      event.preventDefault();
      actions[event.key]();
    });

    // The bar stays readable for any number of dates and any width
    function fitTimeline() {
      const width = line.getBoundingClientRect().width;
      line.classList.toggle('tl-dense', width / (frames.length - 1) < MARK_PX);
      const marks = yearMarks(times, Math.floor(width / YEAR_PX));
      years.replaceChildren(...marks.map((mark) => {
        const label = element('span', 'tl-year');
        label.textContent = mark.year;
        label.style.left = 100 * mark.place + '%';
        return label;
      }));
    }

    async function loadOthers() {
      const rest = frames.map((frame, k) => k);
      await Promise.all(Array.from({ length: LOADERS }, async () => {
        // One that fails is asked for again when it is its turn
        while (rest.length) await load(rest.shift()).catch(() => {});
      }));
    }

    return show(index.start || 0).then((ready) => {
      if (!ready) throw new Error('No first image');
      root.replaceChildren(stage, caption, controls, status);
      root.classList.add('tl-ready');
      new ResizeObserver(fitTimeline).observe(line);
    });
  }

  async function open(root) {
    const base = new URL(root.dataset.src, document.baseURI);
    try {
      const answer = await fetch(base);
      if (!answer.ok) throw new Error(base + ': ' + answer.status);
      await start(root, await answer.json(), base);
    } catch (error) {
      console.error(error);
      const language = (root.closest('[lang]') || { lang: 'en' }).lang.slice(0, 2);
      const message = element('p', 'tl-status', root);
      message.setAttribute('role', 'status');
      message.textContent = (TEXTS[language] || TEXTS.en).all;
    }
  }

  document.querySelectorAll('.tl-player[data-src]').forEach(open);
})();
