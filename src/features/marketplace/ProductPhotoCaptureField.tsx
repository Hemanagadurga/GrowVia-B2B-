import { type ChangeEvent, useId, useState } from 'react';
import { Camera, Image as ImageIcon, Link2, Loader2, X } from 'lucide-react';
import { DEMO_PRODUCT_IMAGE_PRESETS } from './demoMarketplaceSeed';

const ACCEPTED_SUPABASE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_OUTPUT_BYTES = 4.5 * 1024 * 1024;

async function normalizeSmartphoneImageFile(file: File): Promise<File> {
  const needsTypeFix = !ACCEPTED_SUPABASE_TYPES.has(file.type);
  const needsResize = file.size > MAX_OUTPUT_BYTES;

  if (!needsTypeFix && !needsResize) {
    return file;
  }

  if (typeof createImageBitmap !== 'function') {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  try {
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.86)
    );
    if (!blob) return file;

    const cleanBase =
      file.name.replace(/\.[^.]+$/, '').trim() || `product-photo-${Date.now()}`;
    return new File([blob], `${cleanBase}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

interface ProductPhotoCaptureFieldProps {
  selectedFile: File | null;
  filePreviewUrl: string | null;
  imageUrl: string;
  storageBucketLabel?: string;
  onSelectFile: (file: File | null) => void;
  onChangeImageUrl: (nextUrl: string) => void;
  allowUrlInput?: boolean;
}

export function ProductPhotoCaptureField({
  selectedFile,
  filePreviewUrl,
  imageUrl,
  storageBucketLabel,
  onSelectFile,
  onChangeImageUrl,
  allowUrlInput = true,
}: ProductPhotoCaptureFieldProps) {
  const cameraInputId = useId();
  const galleryInputId = useId();
  const urlInputId = useId();

  const [processing, setProcessing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [urlDrawerOpen, setUrlDrawerOpen] = useState(
    () => Boolean(imageUrl.trim() && !imageUrl.startsWith('preset:'))
  );

  async function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const rawFile = event.target.files?.[0] ?? null;
    event.target.value = '';
    setCaptureError(null);

    if (!rawFile) return;

    setProcessing(true);
    try {
      const normalized = await normalizeSmartphoneImageFile(rawFile);
      if (!ACCEPTED_SUPABASE_TYPES.has(normalized.type)) {
        setCaptureError('Please choose a JPG, PNG, WebP, or GIF image.');
        return;
      }
      if (normalized.size > 5 * 1024 * 1024) {
        setCaptureError('Image is larger than 5 MB even after compression.');
        return;
      }
      onSelectFile(normalized);
    } catch {
      setCaptureError('Could not process this photo. Try a JPG or PNG image.');
    } finally {
      setProcessing(false);
    }
  }

  const activePreset = DEMO_PRODUCT_IMAGE_PRESETS.find(
    (p) => p.id === imageUrl
  );
  const activePreviewSrc =
    filePreviewUrl ||
    activePreset?.url ||
    (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')
      ? imageUrl
      : null);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
      <div className="space-y-1">
        <p className="text-xs font-semibold text-slate-900">
          Product Photo (Camera or Gallery)
        </p>
        <p className="text-[11px] text-slate-500">
          Snap a product photo directly with your phone camera, pick from your
          gallery, or choose a studio sample below.
        </p>
      </div>

      {/* Large Smartphone-First Capture & Gallery Buttons */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <label
          htmlFor={cameraInputId}
          className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 active:scale-[0.99]"
        >
          {processing ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          ) : (
            <Camera className="h-4 w-4 shrink-0" />
          )}
          <span>{selectedFile ? 'Retake Photo' : 'Take Photo'}</span>
          <input
            id={cameraInputId}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleInputChange(e)}
            className="sr-only"
          />
        </label>

        <label
          htmlFor={galleryInputId}
          className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 active:scale-[0.99]"
        >
          <ImageIcon className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{selectedFile ? 'Choose Another' : 'Choose from Gallery'}</span>
          <input
            id={galleryInputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => void handleInputChange(e)}
            className="sr-only"
          />
        </label>
      </div>

      {captureError && (
        <p role="alert" className="text-xs font-medium text-rose-700">
          {captureError}
        </p>
      )}

      {/* Selected Photo Preview Frame */}
      {selectedFile && filePreviewUrl ? (
        <div className="overflow-hidden rounded-xl border border-emerald-200 bg-white">
          <div className="relative aspect-[4/3] max-h-60 w-full bg-slate-100">
            <img
              src={filePreviewUrl}
              alt="Captured product preview"
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => onSelectFile(null)}
              aria-label="Remove selected product photo"
              className="absolute right-2.5 top-2.5 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-slate-900/75 text-white hover:bg-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
            <span className="truncate font-medium text-slate-900">
              {selectedFile.name}
            </span>
            <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
              {(selectedFile.size / 1024).toFixed(0)} KB
              {storageBucketLabel ? ` · ${storageBucketLabel}` : ''}
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {activePreviewSrc && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <img
                src={activePreviewSrc}
                alt={activePreset?.label ?? 'Product visual preview'}
                referrerPolicy="no-referrer"
                className="aspect-[16/9] max-h-44 w-full object-cover"
              />
            </div>
          )}

          {/* Horizontal mobile scroll / desktop grid of quick presets */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-6 sm:overflow-visible">
            {DEMO_PRODUCT_IMAGE_PRESETS.map((preset) => {
              const active = imageUrl === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setUrlDrawerOpen(false);
                    onChangeImageUrl(preset.id);
                  }}
                  className={`w-24 shrink-0 sm:w-auto overflow-hidden rounded-xl border bg-white text-left transition-all ${
                    active
                      ? 'border-emerald-700 ring-2 ring-emerald-700/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <p className="truncate px-2 py-1.5 text-[11px] font-medium text-slate-700">
                    {preset.label.split(' ')[0]}
                  </p>
                </button>
              );
            })}

            {allowUrlInput && (
              <button
                type="button"
                onClick={() => {
                  setUrlDrawerOpen(true);
                  if (imageUrl.startsWith('preset:')) {
                    onChangeImageUrl('');
                  }
                }}
                className={`flex w-24 shrink-0 sm:w-auto min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center text-[11px] font-semibold ${
                  urlDrawerOpen || (imageUrl.trim() && !imageUrl.startsWith('preset:'))
                    ? 'border-emerald-700 bg-emerald-50/70 text-emerald-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Photo URL</span>
              </button>
            )}
          </div>

          {allowUrlInput &&
            (urlDrawerOpen ||
              (imageUrl.trim().length > 0 && !imageUrl.startsWith('preset:'))) && (
              <div>
                <label htmlFor={urlInputId} className="sr-only">
                  Image URL
                </label>
                <input
                  id={urlInputId}
                  type="url"
                  value={imageUrl}
                  onChange={(e) => onChangeImageUrl(e.target.value)}
                  placeholder="https://... (optional photo link)"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            )}
        </div>
      )}
    </div>
  );
}
