'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function BrandLogo() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <Link href="/" className="brand-link">
      {!imgFailed ? (
        <img
          src="/logo.png"
          alt="Shohoz Mart"
          width={40}
          height={40}
          style={{ objectFit: 'contain', borderRadius: 8 }}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <svg width="38" height="38" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M22 20V16C22 10.5 26.5 6 32 6C37.5 6 42 10.5 42 16V20" stroke="#14532D" strokeWidth="5" strokeLinecap="round" />
          <rect x="12" y="20" width="40" height="36" rx="10" fill="#14532D" />
          <path d="M12 29C24 34 40 38 52 44V50C40 44 24 40 12 35V29Z" fill="#65A30D" />
        </svg>
      )}
      <span className="brand-title">
        <span className="shohoz">Shohoz</span> <span className="mart">Mart</span>
      </span>
    </Link>
  );
}