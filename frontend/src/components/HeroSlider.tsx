import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { heroSlides } from '@/data/heroSlides';
import { categorySrcSet } from '@/data/categoryImages';
import { Icon } from '@/components/Icon';

export function HeroSlider() {
  const [slideState, setSlideState] = useState<{ index: number; previous: number | null; direction: 'forward' | 'backward' }>({
    index: 0, previous: null, direction: 'forward',
  });
  const { index, previous, direction } = slideState;
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const touchStart = useRef<number | null>(null);
  const section = useRef<HTMLElement>(null);
  const running = !paused && !hovered && !focused && !hidden && !reduced;
  function move(next: number, movement: 'forward' | 'backward' = 'forward') {
    const target = (next + heroSlides.length) % heroSlides.length;
    if (target !== index && section.current?.querySelector('.hero-slide:not([aria-hidden="true"])')?.contains(document.activeElement)) {
      section.current.querySelector<HTMLButtonElement>(`button[aria-label="Show slide ${target + 1}"]`)?.focus();
    }
    setSlideState((current) => target === current.index ? current : {
      index: target, previous: reduced ? null : current.index, direction: movement,
    });
  }

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => {
      setReduced(media.matches);
      if (media.matches) {
        setPaused(true);
        setSlideState((current) => current.previous === null ? current : { ...current, previous: null });
      }
    };
    const visibility = () => setHidden(document.hidden);
    media.addEventListener('change', change);
    document.addEventListener('visibilitychange', visibility);
    return () => { media.removeEventListener('change', change); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setSlideState((current) => ({
      index: (current.index + 1) % heroSlides.length,
      previous: current.index,
      direction: 'forward',
    })), 5000);
    return () => window.clearInterval(timer);
  }, [running]);
  useEffect(() => {
    if (previous === null) return;
    const timer = window.setTimeout(() => setSlideState((current) => ({ ...current, previous: null })), 600);
    return () => window.clearTimeout(timer);
  }, [index, previous]);
  return <section ref={section} className="hero-slider page-width mt-4 overflow-hidden rounded-card border border-divider bg-white" aria-roledescription="carousel" aria-label="Featured offers"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    onKeyDown={(event) => {
      if (event.key === 'ArrowRight') { event.preventDefault(); move(index + 1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); move(index - 1, 'backward'); }
    }}
    onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
    onTouchEnd={(event) => {
      const end = event.changedTouches[0]?.clientX;
      if (touchStart.current !== null && end !== undefined && Math.abs(end - touchStart.current) > 40) {
        const forward = end < touchStart.current;
        move(index + (forward ? 1 : -1), forward ? 'forward' : 'backward');
      }
      touchStart.current = null;
    }}>
    <div className="hero-viewport relative aspect-[1/1.65] w-full overflow-hidden sm:aspect-[1/1.23] md:aspect-[2.25/1] lg:aspect-[3.2/1]" aria-live={running ? 'off' : 'polite'} aria-atomic="true">
      {heroSlides.map((slide, slideIndex) => <div className={`hero-slide absolute inset-0 h-full overflow-hidden${slideIndex === 0 ? ' hero-slide--featured' : ''}${previous !== null && slideIndex === index ? ` hero-slide--enter-${direction}` : ''}${previous !== null && slideIndex === previous ? ` hero-slide--exit-${direction}` : ''}`} key={slide.id}
        role="group" aria-roledescription="slide" aria-label={`${slideIndex + 1} of ${heroSlides.length}`}
        ref={(node) => { if (node) node.inert = slideIndex !== index; }}
        aria-hidden={slideIndex !== index ? 'true' : undefined}
        hidden={slideIndex !== index && slideIndex !== previous}>
        <picture className="hero-featured-picture absolute inset-0 size-full [&_img]:absolute [&_img]:inset-0 [&_img]:size-full [&_img]:object-cover [&_img]:object-bottom md:[&_img]:object-right">
          {slideIndex === 0 && <source media="(max-width: 767px)" type="image/webp"
            srcSet="/images/hero-mobile-480.webp 480w, /images/hero-mobile-768.webp 768w, /images/hero-mobile-1024.webp 1024w"
            sizes="(min-width: 640px) calc(100vw - 64px), calc(100vw - 40px)" />}
          {slideIndex === 0 ? <img src={slide.image}
            srcSet="/images/hero-desktop-960.webp 960w, /images/hero-desktop-1440.webp 1440w, /images/hero-desktop-1920.webp 1920w, /images/hero-desktop-2400.webp 2400w"
            sizes="(min-width: 1384px) 1320px, calc(100vw - 64px)"
            width="3168" height="1344" alt={slide.alt} fetchPriority="high" /> :
            <img src={`${slide.image}-800.webp`} srcSet={categorySrcSet(slide.image, true)}
              sizes="(min-width: 1384px) 1320px, (min-width: 640px) calc(100vw - 64px), calc(100vw - 40px)"
              width="800" height="597" alt={slide.alt} loading="lazy" decoding="async" />}
        </picture>
        <div className="hero-slide-copy absolute top-3 left-3 z-1 flex w-[min(75%,310px)] flex-col items-start justify-center rounded-card bg-[#f5f7f3] p-3 md:top-1/2 md:left-8 md:w-[min(43%,485px)] md:-translate-y-1/2 md:p-6">
          <p className="section-kicker">GULLYMOBILES OFFERS</p>
          <h2 className="my-2 max-w-[12ch] text-[clamp(26px,8vw,38px)] leading-[1.04] font-bold md:text-[clamp(38px,5vw,59px)]">{slide.heading}</h2>
          <p className="max-w-[43ch] text-[13px] leading-[1.55] text-muted">{slide.supportingLine}</p>
          {slideIndex !== 0 && <small className="hero-image-disclaimer mt-1.5 text-xs text-muted">Illustrative category image</small>}
          <Link className="button button-dark mt-2.5" to={slide.link} tabIndex={slideIndex === index ? undefined : -1}>{slide.ctaLabel} <span aria-hidden="true">↗</span></Link>
        </div>
      </div>)}
    </div>
    <div className="hero-controls flex items-center justify-center border-t border-divider px-3 py-1">
      <div className="hero-dots flex items-center">{heroSlides.map((slide, n) => <button key={slide.id} type="button"
        className="grid h-11 w-8 place-items-center rounded border-0 bg-transparent [@media(pointer:coarse)]:w-11"
        aria-label={`Show slide ${n + 1}`} aria-current={n === index ? 'true' : undefined}
        onClick={() => move(n)}><span aria-hidden="true" className={`size-2.5 rounded-full border border-accent ${n === index ? 'bg-accent' : 'bg-transparent'}`} /></button>)}
        <button type="button" onClick={() => setPaused((value) => !value)} disabled={reduced}
          className="hero-pause icon-button ml-1 text-accent disabled:opacity-50"
          aria-label={reduced ? 'Autoplay disabled for reduced motion' : paused ? 'Play slides' : 'Pause slides'}>
          <Icon name={paused || reduced ? 'play' : 'pause'} size={16} />
        </button>
      </div>
    </div>
  </section>;
}
