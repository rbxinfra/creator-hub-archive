import { useQuery } from '@tanstack/react-query';
import { DEFAULT_AVATAR_IMAGES } from '../defaultAvatar';
import { loadImage } from '../utils/canvas';
import type { ContentBounds } from '../utils/pixels';

export type PreviewAvatarImages = {
  fullBody: HTMLImageElement;
  /** Visible part of `fullBody`, used to line the avatar up with the camera framing. */
  fullBodyBounds: ContentBounds;
  headshot: HTMLImageElement;
};

const fetchDefaultAvatar = async (): Promise<PreviewAvatarImages> => {
  const [fullBody, headshot] = await Promise.all([
    loadImage(DEFAULT_AVATAR_IMAGES.fullBodyUrl),
    loadImage(DEFAULT_AVATAR_IMAGES.headshotUrl),
  ]);
  return { fullBody, fullBodyBounds: DEFAULT_AVATAR_IMAGES.fullBodyBounds, headshot };
};

const defaultAvatarQueryKey = ['avatarBackgroundPreview', 'defaultAvatar'] as const;

/** The bundled default avatar to stand in front of the preview, or null while it loads. */
const usePreviewAvatar = (): PreviewAvatarImages | null => {
  const { data } = useQuery({
    queryKey: defaultAvatarQueryKey,
    queryFn: fetchDefaultAvatar,
    enabled: typeof window !== 'undefined',
    staleTime: Number.POSITIVE_INFINITY,
  });
  return data ?? null;
};

export default usePreviewAvatar;
