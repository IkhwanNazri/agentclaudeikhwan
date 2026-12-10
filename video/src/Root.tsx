import { Composition } from 'remotion';
import spec from '../../config/spec.json';
import { TikTokVideo, type VideoProps } from './TikTokVideo';
import { PuppetShow, showDurationFrames, type ShowProps } from './PuppetShow';
import showDemo from '../../content/contoh-puppet/scenes.json';
import demo from '../../content/contoh-demo/scenes.json';
import { ImageScene, type ImageSceneProps } from './ImageScene';
import scene1 from '../../content/2026-11-15-bilik-378/scene1.json';
import { CharacterSheet } from './paper/CharacterSheet';
import { Episode, episodeDuration, type EpisodeProps } from './Episode';
import episod from '../../content/2026-11-23-bilik-378/episod.json';
import { StoryScene, storyDuration, type StoryProps } from './StoryScene';
import storyDemo from '../../content/2026-11-23-bilik-378/cerita/story.json';
import { RefPodcast, type RefPodcastProps } from './RefPodcast';
import refDemo from '../../content/2026-11-23-bilik-378/ref.json';
import { PaperShow, paperDuration, type PaperShowProps } from './paper/PaperShow';
import paperDemo from '../../content/2026-11-23-bilik-378/paper.json';
import { PodcastOpening, type PodcastOpeningProps } from './PodcastOpening';
import { HamidPreview } from './lowpoly/HamidPreview';
import { Story, storyFrames, type StoryProps as LowPolyStoryProps } from './lowpoly/Story';
import linesData from './data/lines.json';
import { staticFile } from 'remotion';
import opening from '../../content/2026-11-15-bilik-378/scene1-puppet.json';

const totalSeconds = (props: VideoProps) => props.scenes.reduce((sum, s) => sum + s.duration, 0);

export const RemotionRoot = () => (
  <>
  <Composition id="PuppetShow" component={PuppetShow} width={spec.width} height={spec.height} fps={spec.fps}
    durationInFrames={showDurationFrames(showDemo as ShowProps, spec.fps)} defaultProps={showDemo as ShowProps}
    calculateMetadata={({ props }) => ({ durationInFrames: showDurationFrames(props, spec.fps) })} />
  <Composition id="ImageScene" component={ImageScene} width={spec.width} height={spec.height} fps={spec.fps}
    durationInFrames={Math.round((scene1 as ImageSceneProps).duration * spec.fps)} defaultProps={scene1 as ImageSceneProps}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.round(props.duration * spec.fps) })} />
  <Composition id="PodcastOpening" component={PodcastOpening} width={spec.width} height={spec.height} fps={spec.fps}
    durationInFrames={Math.round((opening as PodcastOpeningProps).duration * spec.fps)} defaultProps={opening as PodcastOpeningProps}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.round(props.duration * spec.fps) })} />
  <Composition id="PaperShow" component={PaperShow} width={spec.width} height={spec.height} fps={spec.fps}
    durationInFrames={paperDuration(paperDemo as PaperShowProps, spec.fps)} defaultProps={paperDemo as PaperShowProps}
    calculateMetadata={({ props }) => ({ durationInFrames: paperDuration(props, spec.fps) })} />
  <Composition id="Episode" component={Episode} width={spec.width} height={spec.height} fps={spec.fps}
    durationInFrames={episodeDuration(episod as EpisodeProps, spec.fps)} defaultProps={episod as EpisodeProps}
    calculateMetadata={({ props }) => ({ durationInFrames: episodeDuration(props, spec.fps) })} />
  <Composition id="StoryScene" component={StoryScene} width={spec.width} height={spec.height} fps={spec.fps}
    durationInFrames={storyDuration(storyDemo as StoryProps, spec.fps)} defaultProps={storyDemo as StoryProps}
    calculateMetadata={({ props }) => ({ durationInFrames: storyDuration(props, spec.fps) })} />
  <Composition id="RefPodcast" component={RefPodcast} width={spec.width} height={spec.height} fps={spec.fps}
    durationInFrames={Math.round((refDemo as RefPodcastProps).duration * spec.fps)} defaultProps={refDemo as RefPodcastProps}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.round(props.duration * spec.fps) })} />
  <Composition id="PenjualTisuButa" component={Story} width={1080} height={1920} fps={30}
    durationInFrames={storyFrames((linesData as { lines: LowPolyStoryProps['lines'] }).lines, 30)}
    defaultProps={{ lines: (linesData as { lines: LowPolyStoryProps['lines'] }).lines, music: 'audio/music.mp3' } as LowPolyStoryProps}
    calculateMetadata={async ({ props }) => {
      // slot muzik: kalau public/audio/music.mp3 tiada, video tetap render tanpa muzik
      const ok = props.music ? await fetch(staticFile(props.music), { method: 'HEAD' }).then((r) => r.ok).catch(() => false) : false;
      return { durationInFrames: storyFrames(props.lines, 30, props.tailSec), props: { ...props, music: ok ? props.music : null } };
    }} />
  <Composition id="HamidPreview" component={HamidPreview} width={1080} height={1920} fps={30} durationInFrames={200} />
  <Composition id="CharacterSheet" component={CharacterSheet} width={1920} height={1080} fps={30} durationInFrames={1} />
  <Composition
    id="TikTok"
    component={TikTokVideo}
    width={spec.width}
    height={spec.height}
    fps={spec.fps}
    durationInFrames={Math.round(totalSeconds(demo as VideoProps) * spec.fps)}
    defaultProps={demo as VideoProps}
    calculateMetadata={({ props }) => ({
      durationInFrames: Math.round(totalSeconds(props) * spec.fps),
    })}
  />
  </>
);
