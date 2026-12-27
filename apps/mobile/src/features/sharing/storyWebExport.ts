import { Image, type ImageSourcePropType } from 'react-native';
import type { StoryCardModel, StoryCardTheme } from '@aurarank/core';
import { resolveCharacterStageAsset } from '@/src/features/characters/characterAssetRegistry';

function resolveWebAssetUri(source: ImageSourcePropType | null | undefined): string | null {
  if (!source) return null;
  if (typeof source === 'string') return source;
  if (typeof source === 'object' && !Array.isArray(source) && 'uri' in source && typeof source.uri === 'string') {
    return source.uri;
  }
  if (typeof Image.resolveAssetSource === 'function') {
    const resolved = Image.resolveAssetSource(source);
    if (resolved?.uri) return resolved.uri;
  }
  if (typeof source === 'number') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const registry = require('@react-native/assets-registry/registry') as {
        getAssetByID?: (id: number) => { httpServerLocation?: string; name?: string; type?: string } | null;
      };
      const asset = registry.getAssetByID?.(source);
      if (asset?.httpServerLocation && asset.name && asset.type) {
        return `${asset.httpServerLocation}/${asset.name}.${asset.type}`;
      }
    } catch {
      // Fallback to null if registry is unavailable
    }
  }
  return null;
}

const WEB_THEME: Record<
  StoryCardTheme,
  { bgTop: string; bgBottom: string; accent: string; border: string; pillBg: string }
> = {
  cobalt: {
    bgTop: '#0B1633',
    bgBottom: '#04060D',
    accent: '#64D2FF',
    border: '#0A84FF',
    pillBg: 'rgba(10, 132, 255, 0.22)',
  },
  crimson: {
    bgTop: '#240B1A',
    bgBottom: '#07050A',
    accent: '#FF6482',
    border: '#FF375F',
    pillBg: 'rgba(255, 55, 95, 0.22)',
  },
  gold: {
    bgTop: '#221706',
    bgBottom: '#080705',
    accent: '#FFD60A',
    border: '#FF9F0A',
    pillBg: 'rgba(255, 214, 10, 0.20)',
  },
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadHtmlImage(uri: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof window.Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = uri;
  });
}

/**
 * Renders a crisp 1080x1920 PNG on web canvas and shares it as an image file
 * (via Web Share API when supported) or downloads `aurarank-story.png`.
 */
export async function exportStoryImageOnWeb(
  card: StoryCardModel,
  caption: string,
): Promise<'shared_file' | 'downloaded'> {
  if (typeof document === 'undefined') {
    throw new Error('Image export is only available in a browser.');
  }

  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas for story image.');
  }

  const palette = WEB_THEME[card.theme];

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow circles
  const topGlow = ctx.createRadialGradient(840, 260, 40, 840, 260, 420);
  topGlow.addColorStop(0, palette.pillBg);
  topGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, height);

  // Outer card border
  drawRoundRect(ctx, 48, 48, width - 96, height - 96, 48);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Header brand + rank badge
  drawRoundRect(ctx, 100, 106, 250, 60, 30);
  ctx.fillStyle = palette.pillBg;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.font = '700 26px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AURARANK', 225, 136);

  drawRoundRect(ctx, width - 380, 106, 280, 60, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(card.rankBadgeLabel.toUpperCase(), width - 240, 136);

  // Character portrait
  const resolution = resolveCharacterStageAsset(card.assetKey);
  const imgUri = resolveWebAssetUri(resolution.slot?.source);

  const portraitW = 480;
  const portraitH = 600;
  const portraitX = (width - portraitW) / 2;
  const portraitY = 220;

  ctx.save();
  drawRoundRect(ctx, portraitX, portraitY, portraitW, portraitH, 36);
  ctx.clip();
  ctx.fillStyle = '#121216';
  ctx.fillRect(portraitX, portraitY, portraitW, portraitH);
  if (imgUri) {
    const htmlImg = await loadHtmlImage(imgUri);
    if (htmlImg) {
      ctx.drawImage(htmlImg, portraitX, portraitY, portraitW, portraitH);
    }
  }
  ctx.restore();

  drawRoundRect(ctx, portraitX, portraitY, portraitW, portraitH, 36);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Username & Headlines
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.accent;
  ctx.font = '700 32px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`@${card.username}`, width / 2, 888);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 58px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(card.headline.slice(0, 28), width / 2, 956);

  ctx.fillStyle = 'rgba(235, 235, 245, 0.72)';
  ctx.font = '500 30px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(card.subheadline.slice(0, 48), width / 2, 1018);

  // Badges
  if (card.badges.length > 0) {
    const badgeLine = card.badges.join('   •   ');
    ctx.fillStyle = palette.accent;
    ctx.font = '600 26px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(badgeLine, width / 2, 1086);
  }

  // 2x2 Stats Grid
  const gridX = 100;
  const gridY = 1150;
  const gap = 24;
  const boxW = (width - 200 - gap) / 2;
  const boxH = 180;

  card.stats.slice(0, 4).forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = gridX + col * (boxW + gap);
    const by = gridY + row * (boxH + gap);

    drawRoundRect(ctx, bx, by, boxW, boxH, 28);
    ctx.fillStyle = 'rgba(28, 28, 30, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 48px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(stat.value, bx + boxW / 2, by + 76);

    ctx.fillStyle = 'rgba(235, 235, 245, 0.60)';
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(stat.label, bx + boxW / 2, by + 132);
  });

  // Optional Lift PRs
  if (card.liftRows.length > 0) {
    const liftLine = card.liftRows
      .slice(0, 3)
      .map((r) => `${r.label}: ${r.value} (${r.rankTier})`)
      .join('   ·   ');
    ctx.fillStyle = 'rgba(235, 235, 245, 0.82)';
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(liftLine, width / 2, 1600);
  }

  // Footer
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(100, height - 165);
  ctx.lineTo(width - 100, height - 165);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(235, 235, 245, 0.55)';
  ctx.font = '700 24px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(card.footerTag, 100, height - 115);

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.accent;
  ctx.fillText(
    `${card.heroName.split(',')[0]?.toUpperCase()} · STAGE ${card.stageNumber}`,
    width - 100,
    height - 115,
  );

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 1));
  if (!blob) {
    throw new Error('Could not generate story PNG image.');
  }

  const file = new File([blob], 'aurarank-story.png', { type: 'image/png' });
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav && typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({
        files: [file],
        title: 'AuraRank Story',
        text: caption,
      });
      return 'shared_file';
    } catch {
      // If user dismissed share sheet or browser blocks file share, download PNG cleanly
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'aurarank-story.png';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
