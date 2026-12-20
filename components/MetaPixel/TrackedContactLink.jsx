'use client';

import { trackContact } from '@/lib/meta/client';

export default function TrackedContactLink({ placement, onClick, children, ...rest }) {
  return (
    <a
      {...rest}
      onClick={(event) => {
        trackContact(placement);
        onClick?.(event);
      }}
    >
      {children}
    </a>
  );
}
