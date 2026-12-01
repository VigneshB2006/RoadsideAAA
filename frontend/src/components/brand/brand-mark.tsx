type BrandMarkProps = {
  className?: string;
};

export function BrandMark({ className = "" }: BrandMarkProps) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-primary shadow-sm shadow-blue-900/15 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" fill="none">
        <path
          d="M9 5c7 5 8 11 4 18s-3 13 2 20"
          stroke="#93c5fd"
          strokeWidth="2"
          strokeDasharray="3 3"
          strokeLinecap="round"
        />
        <path
          d="M12 30h23l-2.2-7a3 3 0 0 0-2.8-2H18a3 3 0 0 0-2.8 2L12 30Z"
          fill="white"
          stroke="white"
          strokeLinejoin="round"
          strokeWidth="2"
        />
        <path d="m18 21 2.2-5h8l2.2 5" stroke="#1d4ed8" strokeWidth="2" strokeLinejoin="round" />
        <path d="M10 30h27v6H10z" fill="#bfdbfe" stroke="white" strokeWidth="2" />
        <circle cx="16" cy="36" r="2.5" fill="#153b70" stroke="white" strokeWidth="1.5" />
        <circle cx="31" cy="36" r="2.5" fill="#153b70" stroke="white" strokeWidth="1.5" />
        <path
          d="m34.3 7.7 2.1 2.1-3.1 3.1 2.8 2.8 3.1-3.1a6.1 6.1 0 0 1-7.8 7.8L27 26.8l-3.8-3.8 6.4-6.4a6.1 6.1 0 0 1 4.7-8.9Z"
          fill="#fbbf24"
          stroke="white"
          strokeLinejoin="round"
          strokeWidth="1.6"
        />
      </svg>
    </span>
  );
}
