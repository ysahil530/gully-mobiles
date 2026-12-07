type IconName = 'search' | 'bag' | 'arrow' | 'sparkle' | 'phone' | 'camera' | 'headphones'
  | 'close' | 'minus' | 'plus' | 'truck' | 'shield' | 'exchange' | 'chevron' | 'filter' | 'pause' | 'play';

const paths: Record<IconName, React.ReactNode> = {
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  bag: <><path d="M5 8h14l1 12H4L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></>,
  arrow: <><path d="M4 12h15" /><path d="m13 6 6 6-6 6" /></>,
  sparkle: <><path d="M12 2.5c.8 5.2 2.3 6.7 7.5 7.5-5.2.8-6.7 2.3-7.5 7.5-.8-5.2-2.3-6.7-7.5-7.5C9.7 9.2 11.2 7.7 12 2.5Z" /><path d="M19 16v5M16.5 18.5h5" /></>,
  phone: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M10 5h4M11 18.5h2" /></>,
  camera: <><path d="M3 8h4l2-3h6l2 3h4v11H3V8Z" /><circle cx="12" cy="13.5" r="3.5" /></>,
  headphones: <><path d="M4 13v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="12" width="4" height="7" rx="2" /><rect x="17" y="12" width="4" height="7" rx="2" /></>,
  close: <path d="m5 5 14 14M19 5 5 19" />,
  minus: <path d="M5 12h14" />,
  plus: <path d="M12 5v14M5 12h14" />,
  truck: <><path d="M2.5 6h11v10h-11zM13.5 10h4l3 3v3h-7z" /><circle cx="6.5" cy="18" r="1.7" /><circle cx="17" cy="18" r="1.7" /></>,
  shield: <><path d="m12 2 8 3v6c0 5-3.3 8.1-8 10-4.7-1.9-8-5-8-10V5l8-3Z" /><path d="m8.5 11.5 2.4 2.4 4.6-4.6" /></>,
  exchange: <><path d="M4 8h15l-3-3M20 16H5l3 3" /></>,
  chevron: <path d="m9 6 6 6-6 6" />,
  filter: <><path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="2" fill="currentColor" /><circle cx="15" cy="17" r="2" fill="currentColor" /></>,
  pause: <><path d="M9 5v14M15 5v14" strokeWidth="3" /></>,
  play: <path d="m8 5 11 7-11 7V5Z" fill="currentColor" stroke="none" />,
};

export function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  return <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
