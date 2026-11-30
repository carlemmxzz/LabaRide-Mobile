import { Pressable, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { Button, Txt, styles, usePalette } from "./ui";

export const ORDERS_PER_PAGE = 5;

export function PageControls({ page, total, onChange, numbered = false }: { page: number; total: number; onChange: (page: number) => void; numbered?: boolean }) {
  const palette = usePalette();
  const pages = Math.max(1, Math.ceil(total / ORDERS_PER_PAGE));
  const first = Math.max(0, Math.min(page - 1, pages - 3));
  const visiblePages = Math.min(pages, 3);
  if (numbered) return <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, paddingTop: 12 }}>
    <Txt style={{ color: palette.muted, fontSize: 12 }} accessibilityLiveRegion="polite">Showing {page * ORDERS_PER_PAGE + 1}–{Math.min((page + 1) * ORDERS_PER_PAGE, total)} of {total}</Txt>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      {Array.from({ length: visiblePages + 2 }, (_, position) => {
        const index = first + position - 1;
        const previous = position === 0;
        const next = position === visiblePages + 1;
        const destination = previous ? page - 1 : next ? page + 1 : index;
        const selected = !previous && !next && index === page;
        const disabled = destination < 0 || destination >= pages;
        const Chevron = previous ? ChevronLeft : ChevronRight;
        return <Pressable key={position} accessibilityRole="button" accessibilityLabel={previous ? "Previous" : next ? "Next" : `Page ${index + 1}`}
          accessibilityState={{ disabled, selected }} disabled={disabled} onPress={() => onChange(destination)}
          style={({ pressed }) => ({ minWidth: 36, minHeight: 36, alignItems: "center", justifyContent: "center", borderRadius: 9,
            opacity: disabled ? 0.35 : 1, backgroundColor: selected ? palette.primary : pressed ? palette.soft : "transparent" })}>
          {previous || next ? <Chevron size={17} color={palette.muted} /> : <Txt style={{ fontWeight: "600", fontSize: 12, color: selected ? "white" : palette.ink }}>{index + 1}</Txt>}
        </Pressable>;
      })}
    </View>
  </View>;
  return <View style={{ gap: 12, paddingTop: 16 }}>
    <Txt style={styles.muted} accessibilityLiveRegion="polite">{total ? `Showing ${page * ORDERS_PER_PAGE + 1} - ${Math.min((page + 1) * ORDERS_PER_PAGE, total)} of ${total} orders` : "0 orders"}</Txt>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <Button title="Previous" outline compact disabled={page === 0} onPress={() => onChange(page - 1)} />
      <Txt style={{ fontSize: 12 }} accessibilityLiveRegion="polite">Page {page + 1} of {pages}</Txt>
      <Button title="Next" outline compact disabled={page >= pages - 1} onPress={() => onChange(page + 1)} />
    </View>
  </View>;
}

