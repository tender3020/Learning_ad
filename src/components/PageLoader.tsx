export default function PageLoader() {
  return (
    <div className="h-full min-h-40 w-full flex items-center justify-center" role="status" aria-label="加载中">
      <div
        className="w-6 h-6 border-2 rounded-full animate-spin"
        style={{ borderColor: "var(--brand-primary)", borderTopColor: "transparent" }}
      />
    </div>
  );
}
