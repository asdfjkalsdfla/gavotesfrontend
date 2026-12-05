interface RDIndicatorProps {
  value?: number | null;
}

export function RDIndicator({ value }: RDIndicatorProps) {
  return (value ?? 0) > 0 ? <span style={{ color: "rgb(102, 134, 181)" }}> D + </span> : <span style={{ color: "#d09897" }}>R+</span>;
}
