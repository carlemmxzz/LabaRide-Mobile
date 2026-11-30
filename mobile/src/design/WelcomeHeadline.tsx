import { Txt, usePalette } from "./ui";

export function WelcomeHeadline({ size }: { size: number }) {
  const palette = usePalette();
  return <Txt accessibilityRole="header" style={{ fontSize: size, lineHeight: size * 1.1, letterSpacing: -1.4, fontWeight: "700" }}>
    Laundry, picked up and <Txt style={{ color: palette.primary, fontSize: size, fontWeight: "700" }}>delivered.</Txt>
  </Txt>;
}
