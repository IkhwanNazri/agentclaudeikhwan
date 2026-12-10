// Skrip → suara (Gemini TTS) → tempoh + word timestamps (whisper.cpp) → src/data/lines.json
// Guna: npm run tts            (jana baris yang berubah sahaja)
//       npm run tts -- --force (jana semula semua)
//       npm run tts -- --only=3,8
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { downloadWhisperModel, installWhisperCpp, transcribe } from '@remotion/install-whisper-cpp';

const VIDEO = resolve(import.meta.dirname, '..');
const ROOT = resolve(VIDEO, '..');
const LINES_DIR = join(VIDEO, 'public/audio/lines');
const DATA = join(VIDEO, 'src/data/lines.json');
const WHISPER_DIR = join(VIDEO, '.whisper');
const WHISPER_VERSION = '1.5.5';
const WHISPER_MODEL = 'small' as const;
// Model TTS terkini dulu; jatuh ke model lain kalau had percuma (429) / tiada (404)
const MODELS = ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
const GAP_TRIM_DB = -45;

type Voice = { name: string; style: string; tempo?: number };
// Suara prebuilt Gemini + arahan nada setiap watak. Nada keseluruhan: sedih, rentak laju.
export const VOICES: Record<string, Voice> = {
  NARATOR: { name: 'Charon', style: 'Male narrator, deep, low and slow-feeling but keep the pace brisk. Sad, cinematic, intimate.', tempo: 1.17 },
  HAMID: { name: 'Umbriel', style: 'Gentle, soft-spoken man, warm and calm, slightly sad.', tempo: 1.05 },
  ISTERI: { name: 'Achernar', style: 'Soft woman, tender and on the verge of tears (sebak), quiet.', tempo: 1.05 },
  LELAKI: { name: 'Algenib', style: 'Cold, flat, dismissive man. Short and cutting.', tempo: 1.05 },
  // PEREMPUAN = isteri sebelum kahwin: suara sama
  PEREMPUAN: { name: 'Achernar', style: 'Soft, gentle young woman, kind and a little shy.', tempo: 1.05 },
  ORANG: { name: 'Puck', style: 'Mocking, teasing, laughing tone, loud like a bully in a crowd.', tempo: 1.1 },
  DOKTOR: { name: 'Schedar', style: 'Calm, reassuring, professional doctor.', tempo: 1.05 },
};

export type Word = { text: string; start: number; end: number };
export type Line = { id: string; speaker: string; text: string; file: string; duration: number; hash: string; words: Word[] };
export type LinesData = { fps: number; lines: Line[] };

const args = process.argv.slice(2);
const force = args.includes('--force');
// --reuse: guna wav sedia ada walaupun lines.json hilang (cth selepas gagal separuh jalan)
const reuse = args.includes('--reuse');
// --clean: buang letupan 'radio' dari wav sedia ada tanpa jana semula
const clean = args.includes('--clean');
const onlyArg = args.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',').map(Number)) : null;

loadDotEnv();
const apiKey = process.env.GEMINI_API_KEY || 'proxy-injected';
let modelIndex = 0;

const main = async () => {
  const script = parseScript(readFileSync(join(VIDEO, 'script.txt'), 'utf8'));
  const old: LinesData = existsSync(DATA) ? JSON.parse(readFileSync(DATA, 'utf8')) : { fps: 30, lines: [] };
  const oldByHash = new Map(old.lines.map((l) => [l.id + l.hash, l]));
  mkdirSync(LINES_DIR, { recursive: true });

  const lines: Line[] = [];
  const toTranscribe: Line[] = [];
  for (const [i, { speaker, text }] of script.entries()) {
    const id = String(i + 1).padStart(3, '0');
    const voice = VOICES[speaker];
    if (!voice) throw new Error(`Watak "${speaker}" tiada dalam VOICES (baris ${i + 1})`);
    const hash = sha({ speaker, text, voice });
    const file = `audio/lines/${id}.wav`;
    const cached = oldByHash.get(id + hash);
    const wanted = force || (only ? only.has(i + 1) : !cached || !existsSync(join(VIDEO, 'public', file)));
    if (!wanted && cached) {
      if (clean) cleanLine(cached);
      lines.push(cached);
      continue;
    }
    const outPath = join(VIDEO, 'public', file);
    if (reuse && !force && existsSync(outPath)) { lines.push({ id, speaker, text, file, duration: audioSeconds(outPath), hash, words: [] }); continue; }

    console.log(`${id} ${speaker}: ${text}`);
    const out = join(VIDEO, 'public', file);
    synthesize(voice, text, out);
    removeBursts(out);
    const line: Line = { id, speaker, text, file, duration: audioSeconds(out), hash, words: [] };
    lines.push(line);
    toTranscribe.push(line);
  }

  // simpan dulu supaya audio tak hilang kalau whisper gagal; baris tanpa words ditranskrip lagi nanti
  writeFileSync(DATA, JSON.stringify({ fps: 30, lines }, null, 2) + '\n');
  for (const l of lines) if (!l.words.length && !toTranscribe.includes(l)) toTranscribe.push(l);
  if (toTranscribe.length) await addWordTimestamps(toTranscribe);
  // padam fail baris yang dah tiada dalam skrip
  for (const l of old.lines) if (!lines.some((n) => n.file === l.file)) rmSync(join(VIDEO, 'public', l.file), { force: true });

  writeFileSync(DATA, JSON.stringify({ fps: 30, lines }, null, 2) + '\n');
  const total = lines.reduce((s, l) => s + l.duration, 0);
  console.log(`\n${lines.length} baris, ${toTranscribe.length} dijana. Jumlah suara ${total.toFixed(1)}s (+1s = video).`);
  if (total + 1 > 45) console.warn('AMARAN: lebih 45s. Pendekkan skrip atau naikkan tempo.');
};

// Gemini TTS kadang tinggalkan letupan static pendek ('radio') di antara senyap, biasanya di hujung.
// Ciri: segmen < 0.35s diapit senyap, jauh lebih kuat dari suara (RMS > -13 dB) dan bising (zero-crossing > 0.09).
// Pulangkan julat yang dibuang (saat) supaya word timestamps boleh dianjak.
const removeBursts = (file: string): [number, number][] => {
  const dur = audioSeconds(file);
  const r = spawnSync('ffmpeg', ['-v', 'info', '-i', file, '-af', 'silencedetect=noise=-40dB:d=0.08', '-f', 'null', '-'], { encoding: 'utf8' });
  const starts = [...r.stderr.matchAll(/silence_start: ([\d.]+)/g)].map((m) => parseFloat(m[1]));
  const ends = [...r.stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => parseFloat(m[1]));
  // segmen bunyi = antara hujung senyap k dan mula senyap k+1 (atau hujung fail)
  const sounds: [number, number][] = [[0, starts[0] ?? dur]];
  ends.forEach((e, k) => sounds.push([e, starts[k + 1] ?? dur]));
  const bursts = sounds.filter(([a, b]) => {
    if (b - a > 0.35 || b - a < 0.02) return false;
    const st = spawnSync('ffmpeg', ['-v', 'info', '-ss', String(a), '-t', String(b - a), '-i', file, '-af', 'astats', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const rms = parseFloat(st.match(/RMS level dB: (-?[\d.]+)/)?.[1] ?? '-99');
    const zcr = parseFloat(st.match(/Zero crossings rate: ([\d.]+)/)?.[1] ?? '0');
    return rms > -13 && zcr > 0.09;
  });
  if (!bursts.length) return [];
  // buang segmen + senyap selepasnya (atau sebelumnya kalau di hujung fail)
  const cuts = bursts.map(([a, b]): [number, number] => {
    const k = starts.findIndex((s0) => s0 >= b - 0.001);
    return b >= dur - 0.01 ? [Math.max(0, (starts.filter((s0) => s0 < a).pop() ?? a) + 0.05), dur] : [a, k >= 0 ? ends[k] ?? dur : b];
  });
  const keep = cuts.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join('+');
  const tmp = file + '.clean.wav';
  run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-af', `aselect='not(${keep})',asetpts=N/SR/TB,areverse,afade=t=in:d=0.04,areverse`, tmp]);
  rmSync(file);
  spawnSync('mv', [tmp, file]);
  console.log(`  buang letupan 'radio': ${cuts.map(([a, b]) => `${a.toFixed(2)}-${b.toFixed(2)}s`).join(', ')}`);
  return cuts;
};

const cleanLine = (line: Line) => {
  const cuts = removeBursts(join(VIDEO, 'public', line.file));
  if (!cuts.length) return;
  const shift = (t: number) => t - cuts.filter(([, b]) => b <= t).reduce((s0, [a, b]) => s0 + (b - a), 0);
  line.duration = audioSeconds(join(VIDEO, 'public', line.file));
  line.words = line.words.map((w) => ({ ...w, start: round(Math.min(shift(w.start), line.duration)), end: round(Math.min(shift(w.end), line.duration)) }));
};

// "WATAK: ayat" — baris kosong / # diabaikan
const parseScript = (src: string) =>
  src.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
    const m = l.match(/^([A-Z_]+)\s*:\s*(.+)$/);
    if (!m) throw new Error(`Format salah (perlu WATAK: ayat): ${l}`);
    return { speaker: m[1], text: m[2] };
  });

const synthesize = (voice: Voice, text: string, outWav: string) => {
  const prompt = [
    '### DIRECTOR NOTES (do NOT read aloud)',
    `Voice: ${voice.style}`,
    'Language: Malaysian Malay (Bahasa Melayu Malaysia), natural accent.',
    'Overall mood: sad and cinematic, but brisk pace with no long pauses. Speak ONLY the transcript.',
    '',
    '### TRANSCRIPT',
    text,
  ].join('\n');
  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.name } } } },
  });
  const tmp = outWav + '.req.json';
  writeFileSync(tmp, body);
  const maxSec = text.split(/\s+/).length / 1.6 + 2;
  for (let attempt = 1; attempt <= 8; attempt++) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODELS[modelIndex]}:generateContent`;
    const r = spawnSync('curl', ['-sS', '-X', 'POST', url, '-H', 'Content-Type: application/json', '-H', `x-goog-api-key: ${apiKey}`,
      '--data-binary', `@${tmp}`, '-w', '\n%{http_code}'], { encoding: 'utf8', maxBuffer: 64 << 20 });
    const out = r.stdout ?? '';
    const code = out.slice(out.lastIndexOf('\n') + 1);
    const json = out.slice(0, out.lastIndexOf('\n'));
    if (code === '200') {
      const data = JSON.parse(json).candidates?.[0]?.content?.parts?.find((p: { inlineData?: unknown }) => p.inlineData)?.inlineData?.data;
      if (!data) { console.log('  tiada audio, cuba lagi'); continue; }
      writeFileSync(outWav + '.pcm', Buffer.from(data, 'base64'));
      // potong senyap depan/belakang, tempo watak, fade pendek supaya tiada klik
      const tempo = voice.tempo && voice.tempo !== 1 ? `,atempo=${voice.tempo}` : '';
      const trim = `silenceremove=start_periods=1:start_threshold=${GAP_TRIM_DB}dB,areverse,silenceremove=start_periods=1:start_threshold=${GAP_TRIM_DB}dB,areverse`;
      run('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', outWav + '.pcm',
        '-af', `${trim}${tempo},afade=t=in:d=0.02,areverse,afade=t=in:d=0.05,areverse`, '-ar', '48000', outWav]);
      rmSync(outWav + '.pcm');
      // TTS kadang ulang ayat: kalau terlalu panjang, jana semula
      if (audioSeconds(outWav) > maxSec && attempt < 3) { console.log('  terlalu panjang, cuba lagi'); continue; }
      rmSync(tmp);
      return;
    }
    if ((code === '429' || code === '404' || code === '503') && modelIndex < MODELS.length - 1) {
      modelIndex++;
      console.log(`  HTTP ${code}: tukar ke ${MODELS[modelIndex]}`);
      continue;
    }
    if (code === '429' || code === '503') { spawnSync('sleep', [String(15 * attempt)]); continue; }
    throw new Error(`Gemini TTS gagal (HTTP ${code}): ${json.slice(0, 400)}`);
  }
  throw new Error('Gemini TTS gagal selepas beberapa cubaan');
};

// Whisper beri masa perkataan; teks diambil dari skrip (ejaan tepat), masa dipetakan ikut kedudukan aksara.
const addWordTimestamps = async (lines: Line[]) => {
  const whisperPath = join(WHISPER_DIR, 'whisper.cpp');
  await installWhisperCpp({ to: whisperPath, version: WHISPER_VERSION, printOutput: false });
  await downloadWhisperModel({ model: WHISPER_MODEL, folder: whisperPath, printOutput: false });
  for (const line of lines) {
    const wav16 = join(WHISPER_DIR, `${line.id}.16k.wav`);
    run('ffmpeg', ['-v', 'error', '-y', '-i', join(VIDEO, 'public', line.file), '-ar', '16000', '-ac', '1', wav16]);
    const res = await transcribe({ inputPath: wav16, whisperPath, whisperCppVersion: WHISPER_VERSION, model: WHISPER_MODEL,
      tokenLevelTimestamps: true, language: 'ms', printOutput: false });
    const tokens = res.transcription.flatMap((t) => t.tokens)
      .filter((t) => !t.text.startsWith('[') && t.text.trim())
      .map((t) => ({ text: t.text.trim(), start: t.offsets.from / 1000, end: t.offsets.to / 1000 }));
    line.words = alignWords(line.text, tokens, line.duration);
    rmSync(wav16, { force: true });
    console.log(`  ${line.id} timestamps: ${line.words.map((w) => `${w.text}@${w.start.toFixed(2)}`).join(' ')}`);
  }
};

export const alignWords = (text: string, tokens: Word[], duration: number): Word[] => {
  const words = text.split(/\s+/).filter(Boolean);
  const start = tokens.length ? tokens[0].start : 0;
  const end = Math.min(tokens.length ? tokens[tokens.length - 1].end : duration, duration) || duration;
  // garis masa whisper: aksara kumulatif → masa
  const tl: { c: number; t: number }[] = [{ c: 0, t: start }];
  let c = 0;
  for (const tok of tokens) { tl.push({ c, t: tok.start }); c += tok.text.replace(/\W/g, '').length || 1; tl.push({ c, t: tok.end }); }
  const total = c || 1;
  const scriptTotal = words.reduce((s, w) => s + (w.replace(/[^\p{L}\p{N}]/gu, '').length || 1), 0);
  const timeAt = (frac: number) => {
    if (!tokens.length) return start + frac * (end - start);
    const target = frac * total;
    for (let k = 1; k < tl.length; k++) {
      if (tl[k].c >= target) {
        const a = tl[k - 1], b = tl[k];
        return b.c === a.c ? b.t : a.t + ((target - a.c) / (b.c - a.c)) * (b.t - a.t);
      }
    }
    return end;
  };
  let acc = 0;
  return words.map((w) => {
    const len = w.replace(/[^\p{L}\p{N}]/gu, '').length || 1;
    const s = timeAt(acc / scriptTotal);
    acc += len;
    const e = timeAt(acc / scriptTotal);
    return { text: w, start: round(s), end: round(Math.max(e, s + 0.05)) };
  });
};

const round = (n: number) => Math.round(n * 1000) / 1000;
const sha = (o: unknown) => createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 12);
const audioSeconds = (f: string) => round(parseFloat(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])));
const run = (cmd: string, a: string[]) => {
  const r = spawnSync(cmd, a, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${cmd} gagal: ${r.stderr}`);
  return r.stdout;
};
function loadDotEnv() {
  for (const p of [join(VIDEO, '.env'), join(ROOT, '.env')]) {
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
