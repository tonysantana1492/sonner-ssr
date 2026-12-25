'use client';
import { toast } from 'sonner-ssr';

export function CopyLink() {
  return (
    <button type="button" onClick={() => toast.success('Link copied')}>
      Copy link
    </button>
  );
}
