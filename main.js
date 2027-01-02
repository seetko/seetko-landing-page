const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Révélation au défilement, décalée de 60 ms entre éléments d'un même lot
const reveals = document.querySelectorAll('.reveal');
const observer = new IntersectionObserver(
  (entries) => {
    entries
      .filter((entry) => entry.isIntersecting)
      .forEach((entry, i) => {
        const el = entry.target;
        const delay = Math.min(i, 5) * 60;
        el.style.setProperty('--reveal-delay', `${delay}ms`);
        el.classList.add('visible');
        // Après l'entrée (900 ms), passe aux transitions courtes du survol
        setTimeout(() => el.classList.add('settled'), 950 + delay);
        observer.unobserve(el);
      });
  },
  { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
);
reveals.forEach((el) => observer.observe(el));

// Barre de navigation : ombre une fois la page défilée
const header = document.querySelector('.site-header');
const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });

// Menu mobile
const burger = document.querySelector('.nav-burger');
const links = document.getElementById('nav-links');
const isOpen = () => links.classList.contains('open');
const setMenu = (open) => {
  burger.classList.toggle('open', open);
  links.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
};
burger.addEventListener('click', () => setMenu(!isOpen()));
links.addEventListener('click', (e) => {
  if (e.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isOpen()) {
    setMenu(false);
    burger.focus();
  }
});
document.addEventListener('click', (e) => {
  if (isOpen() && !e.target.closest('.nav')) setMenu(false);
});

// Scène du hero : les autocollants suivent légèrement la souris (profondeur par élément)
const scene = document.querySelector('.hero-scene');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
if (scene && finePointer && !reduceMotion) {
  scene.querySelectorAll('[data-depth]').forEach((el) => {
    el.style.setProperty('--d', el.dataset.depth / 20);
  });
  const hero = document.querySelector('.hero');
  let frame = 0;
  hero.addEventListener('pointermove', (e) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = hero.getBoundingClientRect();
      // -1 à 1 selon la position dans le hero
      const x = ((e.clientX - r.left) / r.width) * 2 - 1;
      const y = ((e.clientY - r.top) / r.height) * 2 - 1;
      scene.style.setProperty('--px', (x * 10).toFixed(2));
      scene.style.setProperty('--py', (y * 10).toFixed(2));
    });
  });
  hero.addEventListener('pointerleave', () => {
    scene.style.setProperty('--px', 0);
    scene.style.setProperty('--py', 0);
  });
}

// Liste d'attente : inscription sans quitter la page
const waitlist = document.querySelector('.waitlist');
if (waitlist) {
  const status = waitlist.querySelector('.waitlist-status');
  const button = waitlist.querySelector('button');
  waitlist.addEventListener('submit', async (e) => {
    e.preventDefault();
    button.disabled = true;
    status.textContent = 'Inscription en cours…';
    const ok = await fetch(waitlist.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(waitlist))),
    }).then(
      (res) => res.ok,
      () => false,
    );
    button.disabled = false;
    if (ok) {
      waitlist.querySelector('.waitlist-fields').hidden = true;
      status.textContent = 'C’est noté ! Nous vous écrirons dès le lancement.';
      status.focus();
    } else {
      status.innerHTML =
        'L’inscription n’a pas marché. Vérifiez votre adresse et réessayez, ou écrivez à <a href="mailto:contact@seetko.com?subject=Liste%20d%27attente%20Seetko">contact@seetko.com</a>.';
    }
  });
}

// Manège des étapes : tourne seul toutes les 3,5 s, toujours dans le même sens
const carousel = document.querySelector('.carousel');
if (carousel) {
  const slides = [...carousel.querySelectorAll('.carousel-slide')];
  const dots = [...carousel.querySelectorAll('.carousel-dot')];
  const steps = [...carousel.querySelectorAll('.carousel-step')]; // liste visible sur grand écran
  const num = carousel.querySelector('.carousel-num');
  const text = carousel.querySelector('.carousel-text');
  const playBtn = carousel.querySelector('.carousel-play');
  const n = slides.length;
  const indexOf = (s) => ((s % n) + n) % n;
  let step = 0;
  let playing = !reduceMotion; // mouvement réduit : rien ne tourne seul
  let hovered = false;
  let onScreen = false;
  let elapsed = 0; // temps passé sur l'étape en cours (ms)
  const DURATION = 3500;
  const TICK = 100;

  const show = (s) => {
    step = s;
    const i = indexOf(s);
    slides.forEach((el, k) => {
      // Écart le plus court avec l'étape active : celle qui sort d'un côté repasse derrière vers l'autre
      let d = indexOf(k - i);
      if (d > n / 2) d -= n;
      el.style.setProperty('--d', d);
      el.style.setProperty('--ad', Math.abs(d));
      el.setAttribute('aria-hidden', String(d !== 0));
    });
    [dots, steps].forEach((list) =>
      list.forEach((d, k) =>
        k === i ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'),
      ),
    );
    elapsed = 0;
    steps.forEach((b) => b.style.setProperty('--progress', 0));
    num.textContent = i + 1;
    text.textContent = slides[i].dataset.caption;
  };

  // Vers l'étape k par le chemin le plus court
  const goTo = (k) => {
    let delta = indexOf(k - indexOf(step));
    if (delta > n / 2) delta -= n;
    show(step + delta);
  };

  const setPlaying = (on) => {
    playing = on;
    playBtn.setAttribute('aria-label', on ? 'Mettre en pause' : 'Lancer la rotation');
    playBtn.querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play');
  };
  setPlaying(playing);

  carousel.querySelector('.carousel-next').addEventListener('click', () => show(step + 1));
  carousel.querySelector('.carousel-prev').addEventListener('click', () => show(step - 1));
  [...dots, ...steps].forEach((d) =>
    d.addEventListener('click', () => goTo((dots.includes(d) ? dots : steps).indexOf(d))),
  );
  playBtn.addEventListener('click', () => setPlaying(!playing));

  // Pause tant que la souris ou le focus est dessus, ou qu'il est hors de l'écran
  carousel.addEventListener('pointerenter', (e) => (hovered = e.pointerType === 'mouse'));
  carousel.addEventListener('pointerleave', () => (hovered = false));
  carousel.addEventListener('focusin', () => (hovered = true));
  carousel.addEventListener('focusout', () => (hovered = false));
  new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting)).observe(carousel);

  // Glisser du doigt pour tourner à la main
  const stage = carousel.querySelector('.carousel-stage');
  let startX = null;
  stage.addEventListener('pointerdown', (e) => (startX = e.clientX));
  stage.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 40) {
      show(step + (dx < 0 ? 1 : -1));
      setPlaying(false); // la personne a pris la main
    }
  });

  // Avance seul et remplit la barre de l'étape en cours ; tout s'arrête en pause
  setInterval(() => {
    if (!playing || hovered || !onScreen || document.hidden) return;
    elapsed += TICK;
    if (elapsed >= DURATION) return show(step + 1);
    steps[indexOf(step)]?.style.setProperty('--progress', elapsed / DURATION);
  }, TICK);

  show(0);
}
