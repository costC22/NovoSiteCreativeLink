(() => {
  const gsap = window.gsap;
  if (!gsap) return;

  const media = gsap.matchMedia();
  const motion = '(prefers-reduced-motion: no-preference)';
  const vortex = document.querySelector('.modern-hero-art img');

  function enter(targets, options = {}) {
    if (!targets.length) return;
    return gsap.from(targets, {
      y: 18, opacity: 0.2, duration: 0.55, stagger: 0.07,
      ease: 'power3.out', clearProps: 'transform,opacity', ...options
    });
  }

  media.add(motion, context => {
    const select = gsap.utils.toArray;
    const cleanups = [];

    if (!location.hash && window.scrollY < 80) {
      enter(select('.hero-content > *'), { y: 24, duration: 0.72, stagger: 0.085 });
      enter(select('.page-hero h1, .page-hero .container > p, .page-hero .page-actions, .legal-document h1'));
      enter(select('.welcome-row, .welcome-card'), { y: 10, duration: 0.4 });
      if (vortex) {
        gsap.from(vortex, {
          rotation: -42, scale: 0.78, duration: 1.65, ease: 'power3.out'
        });
        enter(select('.modern-art-caption'), { delay: 0.45, y: 12 });
      }
    }

    // Start only when visible so content stays readable even without JavaScript.
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(context.add(null, entries => {
        const groups = new Map();
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const item = entry.target;
          observer.unobserve(item);
          if (entry.boundingClientRect.top < 0 || item.matches(':focus-within, :target')) continue;
          const parent = item.parentElement;
          if (!groups.has(parent)) groups.set(parent, []);
          groups.get(parent).push(item);
        }
        for (const items of groups.values()) {
          enter(items, { stagger: Math.min(0.08, 0.24 / items.length) });
        }
      }));
      select([
        '.modern-capabilities span', '.split-heading', '.home-pricing-head',
        '.service-row', '.home-price-item', '.product-preview', '.product-coming',
        '.process-list li', '.about-copy', '.about-principles li', '.contact-item',
        '.solution-card-link', '.detail-block', '.pricing-plan', '.service-item',
        '.livefast-visual', '.upcoming-product-visual', '.product-facts li',
        '.upcoming-product-facts li', '.blog-featured', '.blog-card', '.blog-cta-band',
        '.privacy-summary-item', '.article-content h2', '.band p'
      ].join(',')).forEach(item => observer.observe(item));
      cleanups.push(() => observer.disconnect());
    }

    const nav = document.querySelector('header nav');
    if (nav) {
      const items = nav.querySelectorAll('li');
      const links = gsap.timeline({ paused: true })
        .set(items, { y: -8, opacity: 0.25 })
        .to(items, {
          y: 0, opacity: 1, duration: 0.28, stagger: 0.032,
          ease: 'power3.out', clearProps: 'transform,opacity'
        });
      const menu = new MutationObserver(() => {
        if (nav.classList.contains('active')) links.restart();
        else links.progress(1).pause();
      });
      menu.observe(nav, { attributes: true, attributeFilter: ['class'] });
      cleanups.push(() => menu.disconnect());
    }

    const briefing = document.querySelector('.form-shell');
    if (briefing) {
      const onStep = context.add(null, event => {
        if (event.target.matches('.step.active h2, .done.active h2')) {
          enter([event.target], { y: 8, opacity: 0.6, duration: 0.3, overwrite: true });
        }
      });
      briefing.addEventListener('focusin', onStep);
      cleanups.push(() => briefing.removeEventListener('focusin', onStep));
    }
    return () => cleanups.forEach(cleanup => cleanup());
  });

  if (vortex) {
    media.add(motion + ' and (hover: hover) and (pointer: fine) and (min-width: 951px)', () => {
      const hero = vortex.closest('.hero');
      const options = { duration: 0.7, ease: 'power3.out' };
      const moveX = gsap.quickTo(vortex, 'x', options);
      const moveY = gsap.quickTo(vortex, 'y', options);
      function follow(event) {
        const rect = hero.getBoundingClientRect();
        moveX(((event.clientX - rect.left) / rect.width - 0.5) * 24);
        moveY(((event.clientY - rect.top) / rect.height - 0.5) * 18);
      }
      function center() {
        moveX(0);
        moveY(0);
      }
      hero.addEventListener('pointermove', follow);
      hero.addEventListener('pointerleave', center);
      return () => {
        hero.removeEventListener('pointermove', follow);
        hero.removeEventListener('pointerleave', center);
      };
    });
  }
})();
