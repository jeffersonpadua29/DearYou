"use client";

const flakes = Array.from({ length: 28 }, (_, index) => ({
  left: `${(index * 37 + 11) % 100}%`,
  delay: `${-((index * 13) % 22)}s`,
  duration: `${15 + ((index * 7) % 17)}s`,
  opacity: 0.18 + ((index * 11) % 45) / 100,
  size: `${2 + ((index * 3) % 3)}px`,
}));

export function Snowfall() {
  return (
    <div aria-hidden="true" className="snow-field">
      {flakes.map((flake, index) => (
        <span
          className="snow-flake"
          key={index}
          style={{
            left: flake.left,
            animationDelay: flake.delay,
            animationDuration: flake.duration,
            opacity: flake.opacity,
            width: flake.size,
            height: flake.size,
          }}
        />
      ))}
    </div>
  );
}
