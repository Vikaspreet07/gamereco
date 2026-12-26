import React, { useLayoutEffect, useRef } from 'react';

import { Shield } from './GameRecoBrand';

export function OrbitLoader({ label = 'Loading your vault', compact = false }) {
  return (
    <div role="status" className={'vault-loader' + (compact ? ' is-compact' : '')}>
      <div aria-hidden="true" className="vault-orrery">
        <div className="orbit-plane"><i /></div>
        <div className="orbit-plane"><i /></div>
        <div className="orbit-plane"><i /></div>
        <Shield neon />
      </div>
      <span>{label}</span>
    </div>
  );
}

export function LensMenu({ children, section, filter }) {
  const nav = useRef(null);
  useLayoutEffect(() => {
    const node = nav.current;
    const buttons = [...node.querySelectorAll('button')];
    function align(resized = false) {
      const target = buttons.find(b => b.hasAttribute('aria-current') && b.offsetWidth)
        || buttons.find(b => b.dataset.section === section && b.offsetWidth);
      if (!target) return;
      const lens = node.firstElementChild;
      const x = 'translateX(' + target.offsetLeft + 'px)';
      const width = target.offsetWidth + 'px';
      if (lens.style.transform === x && lens.style.width === width) return;
      if (resized) lens.style.transition = 'none';
      lens.style.transform = x;
      lens.style.width = width;
      if (resized) {
        void lens.offsetWidth;
        lens.style.transition = '';
      }
    }
    align();
    const observer = new ResizeObserver(() => align(true));
    buttons.forEach(button => observer.observe(button));
    observer.observe(node);
    return () => observer.disconnect();
  }, [section, filter]);

  return (
    <nav ref={nav} aria-label="Main navigation" className="vault-nav">
      <span className="menu-lens" aria-hidden="true" />
      {children}
    </nav>
  );
}
