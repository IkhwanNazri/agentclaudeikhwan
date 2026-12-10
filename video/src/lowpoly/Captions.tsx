// Caption perkataan demi perkataan ikut word timestamps + bubble dialog watak.
import '@fontsource/poppins/800.css';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';

export type Word = { text: string; start: number; end: number };

const CHUNK = 3;

const activeIndex = (words: Word[], sec: number) => {
  let cur = -1;
  for (let i = 0; i < words.length; i++) if (sec >= words[i].start - 0.05) cur = i;
  return cur;
};

// Bawah: di atas letterbox. center: tengah skrin (skrin hitam babak akhir)
export const WordCaptions = ({ words, bottom = 270, center = false }: { words: Word[]; bottom?: number; center?: boolean }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;
  const cur = activeIndex(words, sec);
  if (cur < 0) return null;
  const start = center ? 0 : Math.floor(cur / CHUNK) * CHUNK;
  const chunk = words.slice(start, center ? words.length : start + CHUNK);
  return (
    <div style={{
      position: 'absolute', left: 70, right: 70, ...(center ? { top: 0, bottom: 0 } : { bottom }),
      display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center', columnGap: 22, rowGap: 6,
      fontFamily: 'Poppins, sans-serif', fontWeight: 800, fontSize: center ? 78 : 68, lineHeight: 1.12, textTransform: 'uppercase',
      textAlign: 'center', WebkitTextStroke: '10px #0a0a10', paintOrder: 'stroke fill', textShadow: '0 6px 18px rgba(0,0,0,0.7)',
    }}>
      {chunk.map((w, i) => {
        const idx = start + i;
        const shown = idx <= cur;
        const pop = spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 14, stiffness: 260 }, durationInFrames: 8 });
        return (
          <span key={idx} style={{
            color: idx === cur ? '#ffd84a' : '#ffffff', opacity: center ? (shown ? 1 : 0) : 1,
            transform: `scale(${idx === cur ? 0.9 + pop * 0.12 : 1})`, display: 'inline-block',
          }}>{w.text}</span>
        );
      })}
    </div>
  );
};

export const SpeechBubble = ({ speaker, text, side = 'left' }: { speaker: string; text: string; side?: 'left' | 'right' }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 13, stiffness: 220 } });
  return (
    <div style={{
      position: 'absolute', top: 290, [side]: 70, maxWidth: 760, transform: `scale(${s})`, transformOrigin: side === 'left' ? 'bottom left' : 'bottom right',
      background: 'rgba(250,248,244,0.95)', borderRadius: 34, padding: '22px 34px 26px', boxShadow: '0 12px 40px rgba(0,0,0,0.45)',
      fontFamily: 'Poppins, sans-serif', color: '#15131c',
    }}>
      <div style={{ fontWeight: 800, fontSize: 30, letterSpacing: 3, color: '#8a5a9a' }}>{speaker}</div>
      <div style={{ fontWeight: 800, fontSize: 46, lineHeight: 1.18 }}>{text}</div>
      <div style={{
        position: 'absolute', bottom: -26, [side]: 70, width: 0, height: 0,
        borderLeft: '22px solid transparent', borderRight: '22px solid transparent', borderTop: '30px solid rgba(250,248,244,0.95)',
      }} />
    </div>
  );
};
