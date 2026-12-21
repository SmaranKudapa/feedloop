import type { Brand } from '@/lib/types';
import type { AgentName } from '@/lib/types';

/** Pip, the channel host (same character the renderer draws in every video). */
export function Mascot({ color = '#ffc93c', accent = '#ff6b6b', size = 64, mood = 'idle' }: { color?: string; accent?: string; size?: number; mood?: 'idle' | 'cheer' | 'gasp' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={`mascot ${mood}`} style={{ flexShrink: 0 }}>
      <path d="M56 22 Q62 8 70 6" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />
      <circle cx="71" cy="6" r="6" fill={accent} />
      <circle cx="50" cy="58" r="38" fill={color} />
      <circle cx="50" cy="58" r="38" fill="url(#pipShade)" />
      <defs>
        <radialGradient id="pipShade" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </radialGradient>
      </defs>
      <ellipse cx="27" cy="68" rx="7" ry="4" fill={accent} opacity="0.45" />
      <ellipse cx="73" cy="68" rx="7" ry="4" fill={accent} opacity="0.45" />
      {mood === 'cheer' ? (
        <g stroke="#1a1206" strokeWidth="4.5" strokeLinecap="round" fill="none"><path d="M30 54 Q37 46 44 54" /><path d="M56 54 Q63 46 70 54" /></g>
      ) : (
        <g>
          <ellipse cx="37" cy="51" rx="10" ry={mood === 'gasp' ? 14 : 12} fill="#fff" /><ellipse cx="63" cy="51" rx="10" ry={mood === 'gasp' ? 14 : 12} fill="#fff" />
          <circle className="pupil" cx="39" cy="53" r="5" fill="#1a1206" /><circle className="pupil" cx="65" cy="53" r="5" fill="#1a1206" />
        </g>
      )}
      {mood === 'gasp' ? <ellipse cx="50" cy="76" rx="6" ry="8" fill="#1a1206" />
        : mood === 'cheer' ? <path d="M38 68 Q50 88 62 68 Z" fill="#1a1206" />
        : <path d="M41 70 Q50 78 59 70" fill="none" stroke="#1a1206" strokeWidth="4" strokeLinecap="round" />}
    </svg>
  );
}

/** One small creature per agent; the prop says what it does. */
export function AgentAvatar({ agent, color, size = 44, working = false }: { agent: AgentName; color: string; size?: number; working?: boolean }) {
  const ink = '#14160f';
  const prop: Record<AgentName, React.ReactNode> = {
    scout: <g><circle cx="74" cy="30" r="11" fill="none" stroke={ink} strokeWidth="5" /><path d="M82 38 L92 48" stroke={ink} strokeWidth="6" strokeLinecap="round" /></g>,
    strategist: <g fill="none" stroke={ink} strokeWidth="4"><circle cx="38" cy="52" r="11" /><circle cx="62" cy="52" r="11" /><path d="M49 52 h2" /></g>,
    planner: <g><rect x="64" y="20" width="24" height="30" rx="4" fill="#fff" stroke={ink} strokeWidth="3.5" /><path d="M69 30 h14 M69 37 h14 M69 44 h9" stroke={ink} strokeWidth="3" /></g>,
    ideator: <g><path d="M50 4 a12 12 0 0 1 7 22 v6 h-14 v-6 a12 12 0 0 1 7-22z" fill="#fff6c4" stroke={ink} strokeWidth="3.5" /><path d="M44 36 h12" stroke={ink} strokeWidth="3.5" /></g>,
    renderer: <g><rect x="62" y="24" width="28" height="20" rx="3" fill={ink} /><path d="M62 24 l28 -8 l2 7 l-28 8z" fill="#fff" stroke={ink} strokeWidth="2.5" /><path d="M70 21 l4 6 M79 18 l4 6" stroke={ink} strokeWidth="2.5" /></g>,
    publisher: <g><path d="M60 34 L94 18 L80 48 L74 38 Z" fill="#fff" stroke={ink} strokeWidth="3.5" strokeLinejoin="round" /><path d="M74 38 L94 18" stroke={ink} strokeWidth="3" /></g>,
    inventor: <g><path d="M70 12 h12 M73 12 v12 l-10 22 a4 4 0 0 0 4 6 h18 a4 4 0 0 0 4-6 l-10-22 v-12" fill="#fff" stroke={ink} strokeWidth="3.5" strokeLinejoin="round" /><path d="M66 44 h22" stroke="#e86fb0" strokeWidth="5" /></g>,
    reviewer: <g><rect x='62' y='14' width='30' height='34' rx='4' fill='#fff' stroke={ink} strokeWidth='3' /><path d='M68 31 l6 6 l12 -13' fill='none' stroke='#2a9d50' strokeWidth='5' strokeLinecap='round' strokeLinejoin='round' /></g>,
    overseer: <g><path d="M56 28 q18 -18 36 0 q-18 18 -36 0z" fill="#fff" stroke={ink} strokeWidth="3.5" strokeLinejoin="round" /><circle cx="74" cy="28" r="5.5" fill={ink} /></g>,
    analyst: <g><rect x="64" y="14" width="28" height="30" rx="4" fill="#fff" stroke={ink} strokeWidth="3" /><path d="M71 38 v-8 M78 38 v-16 M85 38 v-11" stroke={ink} strokeWidth="4" strokeLinecap="round" /></g>,
  };
  const glasses = agent === 'strategist';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={`avatar ${working ? 'working' : ''}`}>
      <ellipse cx="50" cy="94" rx="26" ry="4" fill="#000" opacity="0.35" className="shadow" />
      <g className="body">
        <rect x="16" y="26" width="68" height="64" rx="30" fill={color} />
        <rect x="16" y="26" width="68" height="64" rx="30" fill="url(#avShade)" />
        <defs><linearGradient id="avShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.28" /><stop offset="1" stopColor="#000" stopOpacity="0.18" /></linearGradient></defs>
        {!glasses && <g><ellipse cx="38" cy="54" rx="7" ry="9" fill="#fff" /><ellipse cx="62" cy="54" rx="7" ry="9" fill="#fff" /><circle cx="39" cy="56" r="3.6" fill={ink} /><circle cx="63" cy="56" r="3.6" fill={ink} /></g>}
        {glasses && <g><circle cx="38" cy="52" r="6" fill="#fff" /><circle cx="62" cy="52" r="6" fill="#fff" /><circle cx="39" cy="53" r="3" fill={ink} /><circle cx="63" cy="53" r="3" fill={ink} /></g>}
        <path d={working ? 'M42 72 Q50 80 58 72' : 'M43 73 h14'} fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
        {prop[agent]}
      </g>
    </svg>
  );
}

/** A channel's face on the dashboard: its profile picture when it has one (style.brand.avatar), else its mascot. */
export function ChannelAvatar({ brand, size = 64, mood = 'idle' }: { brand: Pick<Brand, 'avatar' | 'mascot' | 'secondary' | 'name'>; size?: number; mood?: 'idle' | 'cheer' | 'gasp' }) {
  if (brand.avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={brand.avatar} alt="" width={size} height={size} className="channel-pfp" style={{ width: size, height: size, flexShrink: 0 }} />;
  }
  return <Mascot color={brand.mascot.color} accent={brand.secondary} size={size} mood={mood} />;
}
