import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';

import {
  isAcceptedListingImage,
  MAX_LISTING_IMAGES,
} from '@/validation/schemas';

export interface PickedImage {
  uri: string;
  name: string;
  type: string;
  size?: number;
}

const REJECT_TYPE = 'Choose JPEG, PNG or WebP images up to 10 MB each.';
const REJECT_LIMIT = `You can upload up to ${MAX_LISTING_IMAGES} photos.`;

/**
 * Shared image selection for listing create/edit: permission handling,
 * client-side type/size validation (the server re-validates), and a
 * per-image error message.
 */
export function useImageSelection(maxImages = MAX_LISTING_IMAGES) {
  const [images, setImages] = useState<PickedImage[]>([]);
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);

  const pick = useCallback(async (): Promise<PickedImage[]> => {
    setError('');
    if (images.length >= maxImages) {
      setError(REJECT_LIMIT);
      return [];
    }
    setPicking(true);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('Photo library access is needed to add photos.');
        return [];
      }
      const remaining = maxImages - images.length;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsMultipleSelection: remaining > 1,
        selectionLimit: remaining,
        orderedSelection: true,
      });
      if (result.canceled) return [];

      const next: PickedImage[] = [];
      for (const asset of result.assets ?? []) {
        const picked: PickedImage = {
          uri: asset.uri,
          name: asset.fileName ?? `listing-${Date.now()}-${next.length}.jpg`,
          type: asset.mimeType ?? 'image/jpeg',
          size: asset.fileSize,
        };
        if (!isAcceptedListingImage(picked)) {
          setError(REJECT_TYPE);
          continue;
        }
        if (images.length + next.length >= maxImages) break;
        next.push(picked);
      }
      if (next.length) setImages((prev) => [...prev, ...next].slice(0, maxImages));
      return next;
    } catch {
      setError('Could not open the photo picker. Please try again.');
      return [];
    } finally {
      setPicking(false);
    }
  }, [images, maxImages]);

  const remove = useCallback((uri: string) => {
    setImages((prev) => prev.filter((img) => img.uri !== uri));
    setError('');
  }, []);

  const reset = useCallback(() => {
    setImages([]);
    setError('');
  }, []);

  return {
    images,
    error,
    picking,
    canAdd: images.length < maxImages,
    pick,
    remove,
    reset,
    clearError: () => setError(''),
  };
}
