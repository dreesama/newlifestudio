import React from 'react';
import { PHOTO_SLOTS } from '../../data/churchConfig';
import { useSiteStore } from '../../context/SiteStoreContext';

interface EditorialPhotoSlotProps {
  slotId: string;
  src?: string;
  alt?: string;
  caption?: string;
  showCaption?: boolean;
  aspectClass?: string;
  imgClassName?: string;
  className?: string;
}

/**
 * Renders a razor-sharp (0px radius) real church photograph:
 * uses an admin-uploaded override from /admin if present,
 * otherwise displays the authentic locally hosted Facebook photo.
 */
export const EditorialPhotoSlot: React.FC<EditorialPhotoSlotProps> = ({
  slotId,
  src,
  alt,
  caption,
  showCaption = false,
  aspectClass = 'aspect-[16/10]',
  imgClassName = 'object-cover',
  className = '',
}) => {
  const { store } = useSiteStore();
  const def = PHOTO_SLOTS[slotId];
  const override = store.maintenance.photoSlots[slotId];

  const resolvedSrc = override?.dataUrl || src || def?.defaultSrc || '/assets/church/worship-stage.jpg';
  const resolvedAlt = alt || def?.defaultAlt || 'New Life Church of Jesus Christ Philippines';
  const resolvedCaption = override?.caption || caption || def?.defaultCaption;

  return (
    <figure className={`m-0 ${className}`}>
      <div className={`photo-frame w-full ${aspectClass}`}>
        <img
          src={resolvedSrc}
          alt={resolvedAlt}
          className={`h-full w-full ${imgClassName}`}
          loading="lazy"
        />
      </div>
      {showCaption && resolvedCaption && (
        <figcaption className="mt-2.5 flex items-center justify-between border-t border-[#E2E0D9] pt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#525D56]">
          <span>{resolvedCaption}</span>
          <span>#nlcjcph</span>
        </figcaption>
      )}
    </figure>
  );
};
