// What can be wrong with a browser before any game has loaded, and how to put it right, in words for whoever is using
// it. check.tsx finds it out and shows it.

import type { Browser, Checked } from '../protocol.ts';

/** What was found out about this browser. Left out until it is known. */
export type Found = {
  graphics?: Graphics;
  /** The game server answered. */
  reached?: boolean;
  /** Milliseconds between the screen's refreshes, over a second or two. */
  gaps?: readonly number[];
  /** They, or their browser, have said no to the microphone here. */
  micBlocked?: boolean;
};
export type Graphics = {
  /** What WebGL calls the graphics card, where it says. */
  gpu?: string;
  /** WebGL 2, which the 3D games draw with. */
  webgl2: boolean;
  /** The browser itself says that drawing will be slow. */
  slow: boolean;
};
export type Issue = {
  id: 'app' | 'graphics' | 'connection' | 'frames' | 'mic';
  title: string;
  /** What it does to the games. */
  effect: string;
  steps: string[];
  /** A settings page to open. Browsers don't let a page link to these, so it can only be copied. */
  address?: string;
};

type Kind = Browser;
/** `touches` tells an iPad from the Mac it says it is. */
export function browserOf(ua: string, { brave = false, touches = 0 } = {}): Kind {
  if (/FBAN|FBAV|FB_IAB|Instagram|Snapchat|musical_ly|BytedanceWebview|\bLine\/|; wv\)/.test(ua)) return 'app';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touches > 1)) return 'iOS';
  if (/Android/.test(ua)) return 'Android';
  if (brave) return 'Brave';
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'other';
}

/** Whether that is the processor standing in for a graphics card. */
export const isSoftware = (gpu = '') =>
  /swiftshader|llvmpipe|softpipe|swrast|microsoft basic render|software/i.test(gpu);

/**
 * Whether the screen is held to about 30 refreshes a second. A page that is only busy still gets some of them on time,
 * so it goes by the quickest fifth.
 */
export function held(gaps: readonly number[]) {
  return gaps.length >= 20 && gaps.toSorted((a, b) => a - b)[Math.floor(gaps.length / 5)] >= 28;
}

const CHROMIUM: Partial<Record<Kind, string>> = { Chrome: 'chrome', Edge: 'edge', Brave: 'brave', Opera: 'opera' };

function graphicsFix(kind: Kind): Pick<Issue, 'steps' | 'address'> {
  const scheme = CHROMIUM[kind];
  if (scheme)
    return {
      address: `${scheme}://settings/system`,
      steps: [
        'Copy the address below and open it in a new tab.',
        `Turn on “Use ${kind === 'Opera' ? 'hardware' : 'graphics'} acceleration when available”.`,
        `Restart ${kind}, then come back to this page.`,
        'Already on? Update your graphics driver, or try another browser.',
      ],
    };
  if (kind === 'Firefox')
    return {
      address: 'about:preferences#general',
      steps: [
        'Copy the address below and open it in a new tab.',
        'Under Performance, untick “Use recommended performance settings”.',
        'Tick “Use hardware acceleration when available”.',
        'Restart Firefox, then come back to this page.',
      ],
    };
  if (kind === 'iOS')
    return { steps: ['If Lockdown Mode is on, turn it off for this site.', 'Install any iOS update.'] };
  if (kind === 'Android') return { steps: ['Update Chrome from the Play Store, then open this page in it.'] };
  return { steps: ['Update your browser and restart it.', 'If that doesn’t help, open this page in Chrome.'] };
}

function framesFix(kind: Kind): Pick<Issue, 'steps' | 'address'> {
  if (kind === 'iOS') return { steps: ['Open Settings, then Battery, and turn off Low Power Mode.'] };
  if (kind === 'Android') return { steps: ['Turn off Battery Saver in your phone’s settings.'] };
  const plug = 'On a laptop, plug in the charger.';
  const last = 'If it’s still limited, turn off Low Power Mode or battery saver on your computer.';
  if (kind === 'Chrome')
    return {
      address: 'chrome://settings/performance',
      steps: [plug, 'Copy the address below, open it in a new tab and turn off Energy Saver.', last],
    };
  return { steps: [plug, 'Turn off any energy saver in your browser’s settings.', last] };
}

/** Everything worth putting right, worst first. */
export function issuesOf({ graphics, reached, gaps, micBlocked }: Found, kind: Kind): Issue[] {
  const all: Issue[] = [];
  if (kind === 'app')
    all.push({
      id: 'app',
      title: 'Open this page in your real browser',
      effect: 'You’re in another app’s built-in browser, where sound, voice and full screen often don’t work.',
      steps: ['Open the app’s menu (often ⋯ or ⋮) and choose to open in your browser, Safari or Chrome.'],
    });
  const undrawn = graphics && !graphics.webgl2;
  const software = !!graphics && (graphics.slow || isSoftware(graphics.gpu));
  if (undrawn || software)
    all.push({
      id: 'graphics',
      title: undrawn ? '3D graphics aren’t available' : 'Graphics acceleration is off',
      effect: undrawn ? 'The 3D games won’t load in this browser.' : 'The 3D games will be very slow.',
      ...graphicsFix(kind),
    });
  if (reached === false)
    all.push({
      id: 'connection',
      title: 'Can’t connect to the game server',
      effect: 'You won’t be able to join a room.',
      steps: [
        'Check that you’re online.',
        'Turn off any VPN or ad blocker for this site.',
        'On work or school Wi-Fi, try another network or your phone’s hotspot.',
      ],
    });
  // Without a graphics card the page itself is slow, which is that and not this.
  if (gaps && held(gaps) && !software && !undrawn)
    all.push({
      id: 'frames',
      title: 'Your screen is held to 30 frames a second',
      effect: 'Games will look choppy. This is usually a battery saver.',
      ...framesFix(kind),
    });
  if (micBlocked)
    all.push({
      id: 'mic',
      title: 'Your microphone is blocked',
      effect: 'In the voice call you’d hear everyone, but they wouldn’t hear you. Skip this if you won’t use it.',
      steps: [
        kind === 'iOS'
          ? 'Open this site’s settings from the address bar and allow the microphone.'
          : 'Click the icon beside the page’s address and allow the microphone.',
      ],
    });
  return all;
}

/** What was found, as an admin is told it. */
export const summary = ({ graphics, gaps, micBlocked }: Found, browser: Kind): Checked => ({
  browser,
  ...(graphics?.gpu && { gpu: graphics.gpu }),
  webgl2: graphics?.webgl2 ?? true,
  slow: !!graphics && (graphics.slow || isSoftware(graphics.gpu)),
  held: !!gaps && held(gaps),
  micBlocked: !!micBlocked,
});
/** The same issues that the player is shown, from that. */
export const issuesIn = ({ browser, gpu, webgl2, slow, held, micBlocked }: Checked) =>
  issuesOf({ graphics: { gpu, webgl2, slow }, gaps: held ? Array(20).fill(33) : [], micBlocked }, browser);

// ---- the voice test (voicetest.tsx) ----
export type MicProblem = 'blocked' | 'none' | 'busy' | 'quiet';
/** What it means when a browser won't give the microphone, by the name of its error. */
export const micProblem = (error: string): MicProblem =>
  error === 'NotAllowedError' || error === 'SecurityError' ? 'blocked' : error === 'NotFoundError' ? 'none' : 'busy';

export function micSteps(problem: MicProblem, kind: Kind): Pick<Issue, 'steps' | 'address'> {
  const scheme = CHROMIUM[kind];
  const phone = kind === 'iOS' || kind === 'Android';
  const system = phone
    ? 'In your phone’s settings, check that your browser may use the microphone.'
    : 'In your computer’s privacy settings, check that your browser may use the microphone.';
  if (problem === 'blocked')
    return {
      steps: [
        kind === 'iOS'
          ? 'Open this site’s settings from the address bar and allow the microphone.'
          : 'Click the icon beside the page’s address and allow the microphone.',
        system,
      ],
    };
  if (problem === 'none') return { steps: ['Plug in or connect a microphone or headset.', system] };
  if (problem === 'busy')
    return { steps: ['Close other apps that use the microphone, such as Zoom or Discord.', system] };
  const muted = 'Check for a mute switch on your headset or microphone.';
  if (!scheme)
    return { steps: [muted, 'If that’s the wrong microphone, choose another in your sound settings.', system] };
  return {
    address: `${scheme}://settings/content/microphone`,
    steps: [muted, 'If that’s the wrong microphone, open the address below in a new tab and choose another.', system],
  };
}
export const SOUND_STEPS = [
  'Turn up your volume, and check that this tab isn’t muted.',
  'Check that sound is going to the right speakers or headphones.',
  'On an iPhone, turn off silent mode.',
];
