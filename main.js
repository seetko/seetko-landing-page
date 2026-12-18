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
