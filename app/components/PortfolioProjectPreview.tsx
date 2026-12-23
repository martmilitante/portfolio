import profile from "@/lib/profile.json";
import { author } from "@/lib/site";

// A lightweight illustration of the actual public hero, using the same
// profile data and CSS color tokens. It is not an external screenshot.
function wrapWords(text: string, length: number) {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (!last || last.length + word.length + 1 > length) lines.push(word);
    else lines[lines.length - 1] += " " + word;
  }
  return lines;
}

export default function PortfolioProjectPreview() {
  const summary = wrapWords(profile.summary, 85);
  return (
    <svg
      viewBox="0 0 960 540"
      role="img"
      aria-label="Illustration of the current light portfolio with its neutral navigation, name, professional headline and contact buttons"
      preserveAspectRatio="xMidYMin meet"
      className="absolute inset-0 h-full w-full bg-card"
      fontFamily="inherit"
    >
      <rect width="960" height="540" fill="hsl(var(--card))" />
      <path d="M0 61H960" stroke="hsl(var(--border))" />
      <text x="36" y="38" fontSize="19" fontWeight="600" fill="hsl(var(--foreground))">{author}</text>
      <g fontSize="14" fontWeight="500" fill="hsl(var(--muted-foreground))">
        <text x="500" y="38">About</text>
        <text x="560" y="38">Skills</text>
        <text x="612" y="38">Projects</text>
        <text x="690" y="38">Blog</text>
        <text x="737" y="38">Experience</text>
        <text x="835" y="38">Contact</text>
      </g>
      <text x="36" y="120" fontSize="17" fill="hsl(var(--muted-foreground))">{profile.location}</text>
      <text x="36" y="180" fontSize="48" letterSpacing="-1.5" fontWeight="600" fill="hsl(var(--foreground))">{author}</text>
      <text x="36" y="224" fontSize="29" fontWeight="500" fill="hsl(var(--primary))">{profile.headline}</text>
      <text x="36" y="254" fontSize="20" fill="hsl(var(--muted-foreground))">{profile.specialization}</text>
      <text fontSize="18" fill="hsl(var(--muted-foreground))">
        {summary.slice(0, 5).map((line, index) => (
          <tspan key={index} x="36" y={293 + index * 23}>{line}</tspan>
        ))}
      </text>
      <rect x="36" y="417" width="148" height="42" rx="6" fill="hsl(var(--primary))" />
      <text x="110" y="443" textAnchor="middle" fontSize="14" fontWeight="500" fill="hsl(var(--primary-foreground))">View projects</text>
      <rect x="196" y="417" width="148" height="42" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--input))" />
      <text x="270" y="443" textAnchor="middle" fontSize="14" fontWeight="500" fill="hsl(var(--foreground))">Contact me</text>
      <rect y="485" width="960" height="55" fill="hsl(var(--background))" />
      <path d="M0 485H960" stroke="hsl(var(--border))" />
      <text x="36" y="525" fontSize="26" fontWeight="600" fill="hsl(var(--foreground))">About me</text>
    </svg>
  );
}
