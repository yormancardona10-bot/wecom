import { useEffect, useRef, useState } from 'react';

export function useScrollDirection(threshold = 8) {
  const [isHidden, setIsHidden] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const lastScrollY = useRef(0);
  const ticking = useRef(false);

  useEffect(() => {
    const update = () => {
      const currentY = window.scrollY;
      setScrollY(currentY);

      if (currentY < 48) {
        setIsHidden(false);
      } else {
        const delta = currentY - lastScrollY.current;
        if (delta > threshold && currentY > 80) {
          setIsHidden(true);
        } else if (delta < -6) {
          setIsHidden(false);
        }
      }

      lastScrollY.current = currentY;
      ticking.current = false;
    };

    const onScroll = () => {
      if (!ticking.current) {
        window.requestAnimationFrame(update);
        ticking.current = true;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);

  return { isHidden, scrollY };
}
