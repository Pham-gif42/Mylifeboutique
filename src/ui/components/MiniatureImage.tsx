import { useEffect, useState } from 'react';
import type { Collectible, ImageRef } from '../../domain/types';
import { SampleArt } from '../../assets/sampleArt';
import { localRepository } from '../../data/repositories';

/** Loads a stored photo Blob and returns a temporary URL for it. */
export function useImageUrl(ref: ImageRef | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  const blobId = ref?.kind === 'blob' ? ref.blobId : null;

  useEffect(() => {
    if (!blobId) {
      setUrl(null);
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    localRepository.getBlob(blobId).then((stored) => {
      if (cancelled || !stored) return;
      objectUrl = URL.createObjectURL(stored.blob);
      setUrl(objectUrl);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [blobId]);

  return url;
}

/** Shows a collectible's miniature. Sample art always carries a visible "Sample" badge. */
export function MiniatureImage({ item, badge = true }: { item: Collectible; badge?: boolean }) {
  const img = item.generatedImage ?? item.originalImage;
  const url = useImageUrl(img);
  return (
    <div className="mini">
      {img?.kind === 'builtin' && <SampleArt assetId={img.assetId} title={item.name} />}
      {img?.kind === 'asset' && <img src={img.src} alt={item.name} draggable={false} className="mini-asset" />}
      {img?.kind === 'blob' && url && item.artSource === 'photo-cutout' && (
        <div className="cutout">
          <img src={url} alt={item.name} draggable={false} />
        </div>
      )}
      {img?.kind === 'blob' && url && item.artSource !== 'photo-cutout' && <img src={url} alt={item.name} draggable={false} />}
      {!img && <div className="mini-empty" aria-label={item.name} />}
      {badge && item.artSource === 'sample' && <span className="badge-sample">Sample</span>}
      {badge && item.artSource === 'photo-cutout' && <span className="badge-sample">Photo</span>}
    </div>
  );
}
