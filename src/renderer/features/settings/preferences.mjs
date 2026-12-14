export const DEFAULT_VOLUME = 70;
export const isVolume = value => typeof value === 'string' && /^(?:100|[1-9]?\d)$/.test(value);
export const isAccent = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

function luminance(rgb) {
  const [r,g,b] = rgb.map(v => v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126*r + 0.7152*g + 0.0722*b;
}

// Preserve the chosen fill. Adapt text and thin marks independently for contrast.
export function accentColors(hex, mode) {
  if (!isAccent(hex)) return null;
  const light = mode === 'light';
  const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair,16));
  const ink = luminance(rgb) > 0.179 ? '#000000' : '#ffffff';
  let text = rgb;
  for (let i=1; i<=20 && (light ? luminance(text)>0.12 : luminance(text)<0.44); i++) {
    text = rgb.map(v=>Math.round(v + ((light?0:255)-v)*i/20));
  }
  return { fill:hex, ink, text:'#'+text.map(v=>v.toString(16).padStart(2,'0')).join('') };
}

export const reminderPositions = [
  { id: 'left', label: '왼쪽 상단' },
  { id: 'center', label: '중앙 상단' },
  { id: 'right', label: '오른쪽 상단' },
];

export const isReminderPosition = value => reminderPositions.some(option => option.id === value);
