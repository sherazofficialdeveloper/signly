import React from 'react';
import Svg, { Rect, G, Ellipse, Path } from 'react-native-svg';

interface LogoProps {
  size?: number;
}

export const Logo: React.FC<LogoProps> = ({ size = 64 }) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 1254 1254" accessibilityLabel="i-Sign">
      <Rect width="1254" height="1254" rx="236" fill="#D97757" />
      <G fill="#F5F4ED">
        <Ellipse cx="626" cy="506.5" rx="346" ry="337.5" />
        <Path d="M577 820H676V1035C676 1062 654 1084 626.5 1084S577 1062 577 1035Z" />
      </G>
      <Path
        fill="#C15F3C"
        d="M630 284C735 284 802 332 816 365C819 372 820 378 820 385C820 409 800 428 775 428C759 428 746 421 737 410C716 383 680 365 630 365C572 365 529 388 529 420C529 447 555 457 600 464L694 480C783 496 834 529 834 598C834 677 747 739 632 739C537 739 466 700 438 650C432 640 429 632 429 623C429 599 449 579 473 579C492 579 508 589 516 605C533 638 576 660 632 660C692 660 736 635 736 605C736 580 713 570 668 563L575 547C486 531 432 494 432 426C432 346 516 284 630 284Z"
      />
    </Svg>
  );
};
