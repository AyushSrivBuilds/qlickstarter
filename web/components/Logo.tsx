/** QlickStarter mark: a "Q" ring with a launch spark. Independent of any institution's branding. */
export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#0B1F3A" />
      <circle cx="15" cy="15" r="7.5" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M19.5 19.5 25 25" stroke="#7AA2FF" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="24.5" cy="7.5" r="2.2" fill="#C9A24A" />
    </svg>
  );
}
